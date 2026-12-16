import { expect, it } from 'vitest'
import { isMarketplaceSearch, marketplace, marketplaceUrls } from '../src/shared/marketplaces'

const markets = ['olx', 'publi24'] as const
const bikeCategory =
  'https://www.publi24.ro/anunturi/timp-liber-sport/biciclete-accesorii/biciclete/bucuresti/'

it('uses local search paths and plain product keywords for each marketplace', () => {
  const bikes = marketplaceUrls('Biciclete de oraș', 'București', markets)
  expect(bikes).toEqual([
    'https://www.olx.ro/bucuresti/q-biciclete-city/',
    bikeCategory + '?type=city+bike',
  ])
  expect(marketplaceUrls('biciclete de oras', 'Bucharest', markets)).toEqual(bikes)
  const cards = marketplaceUrls('RTX 3090', 'Județul Prahova', ['publi24', 'olx', 'publi24'])
  expect(cards).toEqual([
    'https://www.publi24.ro/anunturi/prahova/?q=rtx+3090',
    'https://www.olx.ro/prahova-judet/q-rtx-3090/',
  ])
  expect([...bikes, ...cards].every(isMarketplaceSearch)).toBe(true)
})

it('uses only the two exact Bucharest bike categories, keeping other product searches intact', () => {
  expect(marketplaceUrls('biciclete', 'București', ['publi24'])).toEqual([bikeCategory])
  expect(marketplaceUrls('biciclete pliabile', 'București', ['publi24'])).toEqual([
    'https://www.publi24.ro/anunturi/bucuresti/?q=biciclete+pliabile',
  ])
  expect(marketplaceUrls('biciclete', 'Prahova', ['publi24'])).toEqual([
    'https://www.publi24.ro/anunturi/prahova/?q=biciclete',
  ])
  expect(isMarketplaceSearch(bikeCategory)).toBe(true)
  expect(isMarketplaceSearch('https://www.publi24.ro/anunturi/bucuresti/?q=biciclete')).toBe(true)
  expect(isMarketplaceSearch(bikeCategory + '?type=city+bike&redirect=other')).toBe(false)
  expect(isMarketplaceSearch(bikeCategory + '?type=other')).toBe(false)
  expect(isMarketplaceSearch(bikeCategory + '?q=other')).toBe(false)
})

it('keeps unknown places in the keywords and accepts only canonical search pages', () => {
  const [url] = marketplaceUrls('RTX 3090', 'Târgu Jiu', ['olx'])
  expect(url).toBe('https://www.olx.ro/q-rtx-3090-targu-jiu/')
  expect(isMarketplaceSearch(url)).toBe(true)
  expect(marketplaceUrls('  ', 'București', markets)).toEqual([])
  expect(marketplaceUrls('bike', 'https://example.com/', markets)).toEqual([])
  expect(marketplaceUrls('bike person@example.org', '', markets)).toEqual([])
  expect(marketplace('https://www.olx.ro.example.com/q-bikes/')).toBeUndefined()
  expect(marketplace('https://name@www.publi24.ro/anunturi/?q=bikes')).toBeUndefined()
  expect(marketplace('https://www.olx.ro/d/oferta/bike.html')).toBe('olx')
  for (const other of [
    'https://www.olx.ro/d/oferta/bike.html',
    'https://www.olx.ro/unknown/q-bikes/',
    'https://www.olx.ro/q-bikes/#details',
    'https://www.publi24.ro/anunturi/?q=bikes&redirect=other',
    'https://www.publi24.ro/anunturi/?q=..%2Fother',
  ])
    expect(isMarketplaceSearch(other)).toBe(false)
})
