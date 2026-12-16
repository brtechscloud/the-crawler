import { publicUrl } from './model'

export type Marketplace = 'olx' | 'publi24'

const bucharestBikes =
  'https://www.publi24.ro/anunturi/timp-liber-sport/biciclete-accesorii/biciclete/bucuresti/'
const bucharestCityBikes = bucharestBikes + '?type=city+bike'

// The two sites use different location paths, including a numeric city ID for Iași.
const locations = new Map<string, Record<Marketplace, string>>([
  ['bucuresti', { olx: 'bucuresti/', publi24: 'bucuresti/' }],
  ['prahova', { olx: 'prahova-judet/', publi24: 'prahova/' }],
  ['ploiesti', { olx: 'ploiesti/', publi24: 'prahova/ploiesti/' }],
  ['iasi', { olx: 'iasi_39939/', publi24: 'iasi/iasi/' }],
  ['cluj napoca', { olx: 'cluj-napoca/', publi24: 'cluj/cluj-napoca/' }],
  ['timisoara', { olx: 'timisoara/', publi24: 'timis/timisoara/' }],
])

function words(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function keywordUrl(market: Marketplace, place: string, terms: string) {
  const path = locations.get(place)?.[market] ?? ''
  return market === 'olx'
    ? 'https://www.olx.ro/' + path + 'q-' + terms.replaceAll(' ', '-') + '/'
    : 'https://www.publi24.ro/anunturi/' + path + '?q=' + terms.replaceAll(' ', '+')
}

export function marketplaceUrls(
  query: string,
  location: string,
  markets: readonly Marketplace[],
): string[] {
  if (/@|:\/\/|www\./i.test(query + ' ' + location)) return []
  const product = words(query)
  if (!product) return []
  const place = words(location)
    .replace(/^(?:judetul|judet|municipiul|jud) /, '')
    .replace(/ (?:county|romania)$/, '')
    .replace(/^bucharest$/, 'bucuresti')
  // An unknown location is still a search criterion. Never interpolate it as a route.
  const terms = !locations.has(place) && place ? product + ' ' + place : product
  if (terms.length > 300) return []
  const urls: string[] = []
  for (const market of new Set(markets)) {
    if (market !== 'olx' && market !== 'publi24') continue
    // Exact category matches avoid unrelated bike accessories while preserving more specific keywords.
    if (place === 'bucuresti' && product === 'biciclete de oras') {
      // On OLX, "biciclete de oras" also returns broad bicycle results.
      urls.push(market === 'olx' ? keywordUrl(market, place, 'biciclete city') : bucharestCityBikes)
    } else if (place === 'bucuresti' && market === 'publi24' && product === 'biciclete')
      urls.push(bucharestBikes)
    else urls.push(keywordUrl(market, place, terms))
  }
  return urls
}

export function marketplace(url: string): Marketplace | undefined {
  try {
    const host = new URL(publicUrl(url)).hostname
    if (host === 'www.olx.ro' || host === 'olx.ro') return 'olx'
    if (host === 'www.publi24.ro' || host === 'publi24.ro') return 'publi24'
  } catch {
    return undefined
  }
}

// A host match alone must never opt an arbitrary URL into marketplace-specific fetching.
export function isMarketplaceSearch(url: string): boolean {
  if (url === bucharestBikes || url === bucharestCityBikes) return true
  const market = marketplace(url)
  if (!market) return false
  const terms =
    market === 'olx' ? url.match(/\/q-([a-z0-9-]+)\/$/)?.[1] : url.match(/\?q=([a-z0-9+]+)$/)?.[1]
  if (!terms || terms.length > 300) return false
  const query = words(terms)
  return !!query && ['', ...locations.keys()].some((place) => keywordUrl(market, place, query) === url)
}
