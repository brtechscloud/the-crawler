import { marketplaceIntent, plain } from '../shared/market-intent'
import { amount, publishedTime } from '../shared/model'
import type { Candidate, Job, JobInput } from '../shared/types'
import { extract } from './extract'
import type { Card } from './market-cards'

const months =
  'ianuarie februarie martie aprilie mai iunie iulie august septembrie octombrie noiembrie decembrie'.split(
    ' ',
  )
const zone = 'Europe/Bucharest'
const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone: zone })
const offset = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'longOffset' })

function listingDate(raw: string, today: string) {
  const date = plain(raw)
  // A bumped ad is not a new posting. Keep unknown publication dates empty.
  if (date.includes('reactualizat')) return null
  const relative = date.match(/^(azi|ieri) (?:la )?([01]\d|2[0-3]):([0-5]\d)$/)
  if (relative) {
    const day = Date.parse(today) - (relative[1] === 'ieri' ? 86_400_000 : 0)
    const time = day + (Number(relative[2]) * 60 + Number(relative[3])) * 60_000
    const suffix = offset
      .formatToParts(time - 2 * 3_600_000)
      .find((t) => t.type === 'timeZoneName')
      ?.value.slice(3)
    return suffix
      ? new Date(day).toISOString().slice(0, 10) + 'T' + relative[2] + ':' + relative[3] + ':00' + suffix
      : null
  }
  const exact = date.match(/^(\d{1,2}) ([a-z]+)(?: (\d{4}))?$/)
  if (!exact) return null
  const month = months.indexOf(exact[2])
  const day = Number(exact[1])
  if (month < 0 || !day) return null
  const d = new Date(Date.UTC(Number(exact[3] ?? today.slice(0, 4)), month, day))
  if (!exact[3] && d.getTime() > Date.parse(today)) d.setUTCFullYear(d.getUTCFullYear() - 1)
  return d.getUTCMonth() === month ? d.toISOString().slice(0, 10) : null
}

function price(raw: string, currency: string) {
  const match = raw.match(/(\d[\d\s.,]*)\s*(lei|ron|eur|€|usd|\$)/i)
  if (!match) return null
  if (!currency) return match[0]
  const unit = match[2].toUpperCase().replace('LEI', 'RON').replace('€', 'EUR').replace('$', 'USD')
  const value = amount(match[1].trim())
  return currency === unit && Number.isFinite(value) ? value : null
}

const bike =
  /\b(?:biciclet[ae]|bicla|bicl[eu]|bicilet[ae]|bikes?|mtb|bmx|cursiera|gravel|elops|rockrider)\b/
const rentalOrGym = /\b(?:inchiri\w+|fitness|magnetic[ae]?|eliptic[ae]?|stationar[ae]?|cumpar)\b/
const bikePart =
  /\b(?:anvelop[ae]|pedale|jante?|suport|piese|accesorii|casca|cauciuc\w*|scaun)\b|^(?:vand )?(?:cadru|roti|roata|furca)\b/
const city = /\b(?:oras|urban[ae]?|city|elops|olandez[ae]?)\b/
const computer =
  /\b(?:pc|calculator|laptop|sistem|desktop|workstation|thinkstation|threadripper|ryzen|i[3579])\b/
const gpuPart =
  /\b(?:cablu|stencil|carcasa|(?:set)?ventilato\w*|radiator|cooler|water\s?block|reparatii|cumpar)\b|^(?:vand )?cutie\b/

function relevant(intent: ReturnType<typeof marketplaceIntent>, card: Card, target: string) {
  const location = plain(intent.location)
  const place = plain(card.place)
  // OLX displays the town instead of the county. Use its primary county grid only.
  const countyGrid = location === 'prahova' && target.startsWith('https://www.olx.ro/prahova-judet/')
  if (location && !countyGrid && !place.replaceAll('-', ' ').includes(location.replaceAll('-', ' ')))
    return false

  const title = plain(card.title)
  if (intent.category === 'bikes') {
    if (!bike.test(title) || rentalOrGym.test(title) || bikePart.test(title)) return false
    if (intent.cityBike && !target.includes('?type=city+bike') && !city.test(title)) return false
  } else if (intent.category === 'gpu') {
    // Product numbers belong to a recognized model, never to the price filter.
    const requested = intent.query.match(/^(?:(?:rtx|gtx|rx)\s*)?(\d{4})(?:\s*(?:ti|xtx?|super))?$/)?.[1]
    if (requested && !title.match(/\d+/g)?.includes(requested)) return false
    if (!/plac[ai] video|rtx|gtx|radeon|geforce|\bgpu\b|\brx\s?\d/.test(title)) return false
    if (computer.test(title) || gpuPart.test(title)) return false
  }
  return true
}

export function listingCandidates(job: JobInput, target: string, cards: Card[], now = Date.now()) {
  const intent = marketplaceIntent(job.topic)
  const today = localDay.format(now)
  const currency = job.fields.find((f) => f.key === 'price')?.format ?? ''
  const ro = job.language === 'ro'
  const labels = ro
    ? { used: 'Utilizat', new: 'Nou', frame: 'Cadru' }
    : { used: 'Used', new: 'New', frame: 'Frame' }
  const items: Candidate[] = []
  for (const card of cards) {
    if (!relevant(intent, card, target)) continue
    const body = plain(card.title + ' ' + card.description)
    const used = card.condition
      ? card.condition === 'Utilizat'
      : /\b(?:second[ -]?hand|utilizat[ae]?|folosit[ae]?|sh)\b/.test(body)
    if (intent.used && !used) continue
    const condition = used ? labels.used : card.condition === 'Nou' ? labels.new : null
    const frame = body.match(
      /\b(?:cadru(?:lui)?|frame)\s*(?:marime[ai]?|size|de)?\s*[:=-]?\s*(xxl|xl|xs|s|m|l|\d\d\s*(?:cm|inch))\b/i,
    )?.[1]
    const gpu = body.match(/\b(?:rtx|gtx|rx)\s?\d{4}(?:\s?(?:ti|xtx?|super))?\b/i)?.[0]
    const vram = body.match(/\b\d{1,2}\s?gb\b/i)?.[0]
    const summary = [
      card.place,
      condition,
      frame && labels.frame + ' ' + frame.toUpperCase(),
      vram?.toUpperCase(),
    ]
      .filter(Boolean)
      .join(' · ')
    items.push({
      url: card.url,
      values: {
        title: card.title,
        url: card.url,
        price: price(card.price, currency),
        summary: summary || null,
        location: card.place || null,
        condition,
        published_at: listingDate(card.date, today),
        frame_size: frame?.toUpperCase() ?? null,
        model: gpu?.toUpperCase() ?? null,
        vram: vram?.toUpperCase() ?? null,
      },
    })
  }
  if (job.newestFirst) items.sort((a, b) => publishedTime(b) - publishedTime(a))
  return items
}

// Standard fields come straight from the cards. Custom constraints get at most one
// inference per page, with numbered, sanitized evidence and no seller metadata.
export async function marketListings(job: Job, target: string, cards: Card[], ai: Env['AI']) {
  const items = listingCandidates(job, target, cards)
  if (!items.length) return { items, error: null }
  const custom =
    job.instructions || job.fields.some((f) => f.hint || !Object.hasOwn(items[0].values, f.key))
  if (!custom && marketplaceIntent(job.topic).category !== 'other') return { items, error: null }

  const evidence = [{ url: target, text: 'Search results. Only the numbered listings qualify.' }]
  const candidates = new Map(items.map((item) => [item.url, item]))
  const descriptions = new Map(cards.map((c) => [c.url, c.description]))
  for (const { url, values } of items.slice(0, 15)) {
    evidence.push({
      url,
      text: [values.title, values.price, values.summary, values.published_at, descriptions.get(url)]
        .filter(Boolean)
        .join(' · ')
        .slice(0, 480),
    })
  }
  try {
    const batch = await extract(ai, job, evidence)
    const enriched: Candidate[] = []
    for (const item of batch.items) {
      const observed = candidates.get(item.url)
      if (!observed) continue
      enriched.push({ url: item.url, values: { ...item.values, ...observed.values } })
    }
    return { items: enriched, error: batch.error }
  } catch {
    return { items: [], error: 'AI_FAILED' }
  }
}
