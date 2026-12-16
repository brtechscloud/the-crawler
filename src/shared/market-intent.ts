import { marketplaceUrls, type Marketplace } from './marketplaces'

export function plain(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

// Only known place names are usable as location filters. Other prepositional
// phrases such as "în rezultat" or "in stock" aren't evidence of a location.
const places = [
  'București',
  'Prahova',
  'Ploiești',
  'Iași',
  'Cluj-Napoca',
  'Timișoara',
  'Brașov',
  'Sibiu',
  'Constanța',
  'Craiova',
  'Oradea',
  'Galați',
  'Arad',
  'Pitești',
  'Bacău',
  'Suceava',
  'Târgu Mureș',
  'Piatra Neamț',
  'Ilfov',
]
const aliases = new Map(places.map((place) => [plain(place), place]))
aliases.set('bucharest', 'București')
aliases.set('cluj napoca', 'Cluj-Napoca')
aliases.set('cluj', 'Cluj-Napoca')

const locationPattern = new RegExp('\\b(' + [...aliases.keys()].join('|') + ')\\b')
const marketplaces: Marketplace[] = ['olx', 'publi24']

// Navigation is derived from the user's words and an allowlist, never a URL from AI.
export function marketplaceIntent(text: string) {
  const normalized = plain(text)
  const location = aliases.get(normalized.match(locationPattern)?.[0] ?? '') ?? ''
  const used = /\b(?:second[ -]?hand|sh|used|folosit[ae]?|utilizat[ae]?)\b/.test(normalized)
  const cityBike = /\b(?:de oras|urban[ae]?|city (?:bike|bicycle)s?)\b/.test(normalized)
  const accessory =
    /\b(?:piese|parts|accesorii|accessories|cadru pentru|roti pentru|scaun pentru|casca|helmet)\b/.test(
      normalized.replace(/\b(?:fara|exclude|without|no)\s+(?:piese|parts|accesorii|accessories)\b/g, ''),
    )
  const bikes = !accessory && /\b(?:biciclet[ae](?:le)?|bicycles?|bikes?)\b/.test(normalized)
  const gpu =
    /\b(?:plac[ia] (?:vide[o]?|grafi\w+)|graphics? cards?|gpu|(?:rtx|gtx|rx)\s?\d{3,4})\b/.test(
      normalized,
    )
  const category = bikes ? 'bikes' : gpu ? 'gpu' : 'other'
  const requested = marketplaces.filter((site) => new RegExp('\\b' + site + '\\b').test(normalized))
  const localShopping =
    (bikes || gpu) && (location || /\b(?:biciclet[ae](?:le)?|plac[ia]|lei|ron)\b/.test(normalized))
  const markets = requested.length ? requested : localShopping ? marketplaces : []

  let query = normalized
    .split(
      /[,;!?]|\b(?:filtreaza|sorteaza|only show|include|adauga|cu pret|ruleaza|trimite|la fiecare|every)\b/,
    )[0]
    .replace(/\b(?:olx|publi24)(?:\.ro)?\b/g, ' ')
    .replace(locationPattern, ' ')
    .replace(
      /\b(?:cauta|find|search for|track|pe|si|and|on|in|din|judetul|anunturi|cele mai noi|listings|latest|cu|pentru)\b/g,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim()
  if (gpu) {
    const model =
      normalized.match(/\b(rtx|gtx|rx)\s*([1-9]\d{2,3})(?:\s*(ti|xtx?|super))?\b/) ??
      normalized.match(
        /\b(?!\d{4}\s*(?:ron|lei|eur|usd|[$€]))(rtx|gtx|rx)?([2345]0[56789]0)(?:\s*(ti|xtx?|super))?\b/,
      )
    if (model) {
      query = [model[1] ?? 'rtx', model[2], model[3]].filter(Boolean).join(' ')
    } else query = 'placa video'
  } else if (bikes) {
    const modifier = normalized.match(
      /\b(?:electrice?|electric|mtb|mountain|pliabile?|folding|gravel|trekking|copii)\b/,
    )?.[0]
    query = cityBike ? 'biciclete de oras' : 'biciclete'
    if (modifier) query += ' ' + (/^electr/.test(modifier) ? 'electrice' : modifier)
    const brand = normalized.match(
      /\b(?:trek|giant|rockrider|btwin|elops|cube|pegas|merida|specialized|cannondale|scott|canyon)\b/,
    )?.[0]
    if (brand) query += ' ' + brand
  }
  return { category, location, query, used, cityBike, markets }
}

export function suggestMarketplaceUrls(topic: string) {
  const { query, location, markets } = marketplaceIntent(topic)
  return marketplaceUrls(query, location, markets)
}

export function updateMarketplaceUrls(oldTopic: string, urls: string[], newTopic: string) {
  const previous = marketplaceIntent(oldTopic)
  const next = marketplaceIntent(newTopic)
  if (!next.query) return urls
  return urls.map((url) => {
    const site = marketplaces.find(
      (m) => marketplaceUrls(previous.query, previous.location, [m])[0] === url,
    )
    return site ? (marketplaceUrls(next.query, next.location, [site])[0] ?? url) : url
  })
}
