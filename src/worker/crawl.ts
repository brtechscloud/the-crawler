import puppeteer, { type Browser, type Page } from '@cloudflare/puppeteer'
import { resolveSources } from './sources'
import { canonicalUrl, publicUrl } from '../shared/model'
import type { CrawlResult, Job } from '../shared/types'
import { extract, type Evidence } from './extract'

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
  const sources = await resolveSources(job, env.SEARCH_ENABLED === 'true')
  if ('error' in sources) return { ...result, error: sources.error }
  const targets = sources.urls

  let browser: Browser
  let launching: Promise<Browser> | undefined
  try {
    const allowedDomains = [...new Set(targets.map((target) => new URL(target).hostname))]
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
