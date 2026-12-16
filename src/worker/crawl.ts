import puppeteer, { type Browser, type Page } from '@cloudflare/puppeteer'
import { z } from 'zod'
import { canonicalUrl, publicUrl } from '../shared/model'
import type { CrawlResult, Job } from '../shared/types'
import { extract, type Evidence } from './extract'

const pageLimit = 3

async function bounded<T>(action: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Timeout')), ms)
  })
  try {
    return await Promise.race([action, timeout])
  } finally {
    clearTimeout(timer)
  }
}

async function discover(ai: Env['AI'], query: string) {
  const response = await ai.websearch({
    gatewayId: 'default',
    provider: 'ceramic',
    query,
    limit: pageLimit,
  })
  if (!response.ok) throw new Error('SEARCH_FAILED')
  const search = z.object({ items: z.array(z.object({ url: z.string() })) }).parse(await response.json())
  return search.items.map((item) => item.url)
}

function sourceUrl(raw: string, topic: string) {
  if (/^https:\/\/[^/?#]*\{query\}|#.*\{query\}/i.test(raw)) throw new Error('INVALID_URL')
  return publicUrl(raw.replaceAll('{query}', encodeURIComponent(topic)))
}

async function render(page: Page, target: string): Promise<Evidence[]> {
  const origin = new URL(target).origin
  await page.setBypassServiceWorker(true)
  await page.setRequestInterception(true)
  let requests = 0
  page.on('request', async (request) => {
    let allowed = false
    try {
      const url = new URL(request.url())
      allowed =
        ++requests <= 80 &&
        url.origin === origin &&
        url.protocol === 'https:' &&
        !url.username &&
        !url.password &&
        ['GET', 'HEAD'].includes(request.method()) &&
        !['image', 'media', 'font'].includes(request.resourceType()) &&
        (!request.isNavigationRequest() || request.frame() === page.mainFrame())
    } catch {
      /* Deny invalid subrequests. */
    }
    // Closing a page can race a late intercepted request.
    await (allowed ? request.continue() : request.abort()).catch(() => undefined)
  })

  const response = await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 10_000 })
  if (!response?.ok() || response.headers()['cf-mitigated']) throw new Error('PAGE_BLOCKED')
  // Dynamic results can appear just after DOMContentLoaded. A polling page may never go idle.
  await page.waitForNetworkIdle({ idleTime: 350, timeout: 1500 }).catch(() => undefined)
  const captured = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('main') ?? document.body
    const body = root.innerText.trim().slice(0, 2200)
    const links: { url: string; text: string }[] = []
    for (const link of root.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      if (links.length >= 80) break
      if (link.closest('body > header,nav,footer,aside') || !link.getClientRects().length) continue
      const visible = link.innerText.trim()
      // Cards often truncate a title visually but keep the full text on the link.
      const label =
        visible && !/(…|\.\.\.)$/.test(visible)
          ? visible
          : link.title || link.getAttribute('aria-label') || visible
      if (!label?.trim() || link.href.length > 2048) continue
      const card = link.closest<HTMLElement>(
        'article,li,tr,[role="listitem"],[itemprop="itemListElement"],.card,.listing,.product',
      )
      const context = (card ?? link.parentElement)?.innerText.slice(0, 420) ?? ''
      links.push({
        url: link.href,
        text: (context.includes(label) ? context : label + ' ' + context)
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 420),
      })
    }
    return { body, links }
  })

  const current = publicUrl(page.url())
  if (new URL(current).origin !== origin || !captured.body) throw new Error('PAGE_BLOCKED')
  const evidence = [{ url: current, text: captured.body }]
  const seen = new Set([canonicalUrl(current)])
  let budget = 14_000
  for (const link of captured.links) {
    if (evidence.length >= 31) break
    try {
      const url = publicUrl(link.url)
      const key = canonicalUrl(url)
      if (seen.has(key) || url.length + link.text.length > budget) continue
      seen.add(key)
      budget -= url.length + link.text.length
      evidence.push({ url, text: link.text })
    } catch {
      /* Ignore anchors that are not public HTTPS listings. */
    }
  }
  return evidence
}

export async function crawl(job: Job, env: Env): Promise<CrawlResult> {
  const result: CrawlResult = { items: [], pages: 0, error: null }
  let sources = job.urls
  if (!sources.length) {
    if (env.SEARCH_ENABLED !== 'true') return { ...result, error: 'SOURCE_REQUIRED' }
    try {
      sources = await bounded(discover(env.AI, job.topic), 10_000)
    } catch {
      return { ...result, error: 'SEARCH_FAILED' }
    }
  }
  const targets = new Set<string>()
  for (const raw of sources.slice(0, pageLimit)) {
    try {
      targets.add(job.urls.length ? sourceUrl(raw, job.topic) : publicUrl(raw))
    } catch {
      result.error = 'INVALID_URL'
    }
  }
  if (!targets.size) return result

  let browser: Browser
  let launching: Promise<Browser> | undefined
  try {
    const allowedDomains = [...new Set([...targets].map((target) => new URL(target).hostname))]
    launching = puppeteer.launch(env.BROWSER, { guardrails: { allowedDomains } })
    browser = await bounded(launching, 10_000)
  } catch (error) {
    // The binding has no launch abort signal. Release any session that arrives late.
    void launching?.then((session) => session.close()).catch(() => undefined)
    return { ...result, error: /\b429\b/.test(String(error)) ? 'BROWSER_LIMIT' : 'BROWSER_FAILED' }
  }

  const pages: Evidence[][] = []
  try {
    for (const target of targets) {
      let page: Page | undefined
      try {
        page = await bounded(browser.newPage(), 5_000)
        result.pages++
        pages.push(await bounded(render(page, target), 14_000))
      } catch {
        result.error ??= page ? 'PAGE_BLOCKED' : 'BROWSER_FAILED'
      } finally {
        if (page) await bounded(page.close(), 2_000).catch(() => undefined)
      }
    }
  } finally {
    // Release the browser before spending any time on inference.
    await bounded(browser.close(), 3_000).catch(() => {
      result.error ??= 'BROWSER_FAILED'
    })
  }
  for (const evidence of pages) {
    try {
      const batch = await extract(env.AI, job, evidence)
      result.items.push(...batch.items)
      result.error ??= batch.error
    } catch {
      result.error ??= 'AI_FAILED'
    }
  }
  return result
}
