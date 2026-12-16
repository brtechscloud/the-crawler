import { isMarketplaceSearch, marketplace, type Marketplace } from '../shared/marketplaces'
import { publicUrl } from '../shared/model'

export interface Card {
  url: string
  title: string
  price: string
  place: string
  date: string
  condition: string
  description: string
}

function clean(raw: string) {
  return raw
    .replace(/&#(x[0-9a-f]{1,6}|\d{1,7});/gi, (_, value: string) => {
      const code = value[0].toLowerCase() === 'x' ? parseInt(value.slice(1), 16) : Number(value)
      return code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : ' '
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/\S+@\S+|(?:\+?4[\s.-]?)?0(?:[\s.()-]*\d){9}\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function listingUrl(href: string, origin: string, site: Marketplace) {
  const url = URL.parse(href, origin)
  const detail =
    site === 'olx' ? /^\/d\/oferta\/[^/]+\.html$/ : /^\/anunturi\/.+\/anunt\/[^/]+\/[^/]+\.html$/
  if (
    !url ||
    url.href.length > 2048 ||
    url.origin !== origin ||
    !detail.test(url.pathname) ||
    url.username ||
    url.password
  )
    return
  // Listing identity lives in the path. Do not retain referral tokens or query parameters.
  return publicUrl(origin + url.pathname)
}

// Only the fixed public search routes use a plain GET. Never follow a redirect,
// retry a challenge with a different client, or retain an HTML response.
export async function readCards(target: string): Promise<Card[]> {
  const site = marketplace(target)
  if (!site || !isMarketplaceSearch(target)) throw new Error('INVALID_URL')
  const response = await fetch(target, {
    headers: { Accept: 'text/html' },
    signal: AbortSignal.timeout(12_000),
    redirect: 'manual',
  })
  if (
    !response.ok ||
    response.headers.has('cf-mitigated') ||
    !response.headers.get('content-type')?.toLowerCase().startsWith('text/html')
  ) {
    await response.body?.cancel()
    throw new Error('PAGE_BLOCKED')
  }

  const origin = new URL(target).origin
  const olx = site === 'olx'
  const root = olx ? '[data-testid="l-card"]' : '.article-list .article-item'
  const cards = new Map<string, Card>()
  let current: Card | undefined
  let hidden = false
  let grids = 0
  let emptyMessage = ''
  let pageTitle = ''
  const reader = new HTMLRewriter()
    .on('title', {
      text(chunk) {
        if (pageTitle.length < 200) pageTitle += chunk.text
      },
    })
    .on(olx ? '[data-testid="qa-header-message"] p' : '.noresults-message', {
      text(chunk) {
        if (emptyMessage.length < 500) emptyMessage += chunk.text
      },
    })
    // OLX follows sparse local results with a second grid of nationwide suggestions.
    .on(olx ? '[data-testid="listing-grid"]' : '.article-list', {
      element() {
        grids++
      },
    })
    .on(root + ' style, ' + root + ' script', {
      element(element) {
        hidden = true
        element.onEndTag(() => {
          hidden = false
        })
      },
    })
    .on(root, {
      element(element) {
        if (grids > 1 || cards.size >= 64) return
        const card: Card = {
          url: '',
          title: '',
          price: '',
          place: '',
          date: '',
          condition: '',
          description: '',
        }
        current = card
        element.onEndTag(() => {
          current = undefined
          if (!card.url || !card.title.trim() || cards.has(card.url)) return
          if (olx) [card.place, card.date = ''] = card.place.split(/\s+-\s+/)
          for (const key of ['title', 'price', 'place', 'date', 'description'] as const) {
            card[key] = clean(card[key])
          }
          if (card.title) cards.set(card.url, card)
        })
      },
      text({ text }) {
        if (current && !hidden && olx && /^(Nou|Utilizat)$/.test(text.trim()))
          current.condition = text.trim()
      },
    })

  function field(key: Exclude<keyof Card, 'url'>, selector: string) {
    reader.on(root + ' ' + selector, {
      element(element) {
        if (current && key === 'title') {
          current.url =
            listingUrl(element.getAttribute('href') ?? '', origin, olx ? 'olx' : 'publi24') ?? ''
        }
      },
      text({ text }) {
        if (current && !hidden && current[key].length < 500)
          current[key] += text.slice(0, 500 - current[key].length)
      },
    })
  }
  if (olx) {
    field('title', '[data-testid="card-title-link"]')
    field('price', '[data-testid="ad-price"]')
    field('place', '[data-testid="location-date"]')
  } else {
    field('title', '.article-title a')
    field('price', '.article-price')
    field('place', '.article-location')
    field('date', '.article-date')
    field('description', '.article-description')
  }

  let bytes = 0
  await reader.transform(response).body?.pipeTo(
    new WritableStream({
      write(chunk) {
        bytes += chunk.byteLength
        if (bytes > 8 * 1024 * 1024) throw new Error('PAGE_LAYOUT')
      },
    }),
  )
  if (/just a moment|captcha|access denied|attention required/i.test(pageTitle))
    throw new Error('PAGE_BLOCKED')
  if (/nu am g[ăa]sit|niciun rezultat/i.test(emptyMessage)) return []
  if (!cards.size) throw new Error('PAGE_LAYOUT')
  return [...cards.values()]
}
