import type { JobProposal } from './job-proposal'
import { localProposal } from './local-prompt'
import { marketplaceIntent, plain } from './market-intent'
import { marketplaceUrls } from './marketplaces'
import type { Locale } from './types'

const address = /[^\s,;]+@[^\s,;]+/g
const number = /(?<!\d)(?:\+?4[ .-]?)?0[237](?:[ ().-]*\d){8}(?!\d)/
const phoneTask =
  /\b(?:whatsapp|num(?:ar)?\w* (?:de )?telefon|telefonul (?:de contact|vanzator\w*)|phone number|mobile number|seller(?:'s)? phone)\b/
const extraSites =
  /\b(?:alte|inca|another|other|additional)\s*(?:\d+\s*)?(?:site|surse|platform|website)s?/
const newest = /\b(?:newest|latest|most recent|recente?|cele mai noi|ultimele|nou aparute)\b/
const resultCount =
  /\b(?:newest|latest|most recent|recente|cele mai noi|ultimele|top|primele|limit(?:a)?(?: la| to)?)\s+(\d+)\b(?!\s*(?:ron|lei|eur|usd))|\b(\d+)\s+(?:newest|latest|most recent|cele mai noi|cele mai recente)\b/
const duration = /\b(?:urmatoarele|timp de|pentru|for(?: the next)?|next)\s+(\d+)\s+(?:zile|days)\b/
const runNow = /\b(?:urgent|acum|imediat|right now|immediately|run now|asap)\b/
const requestedLanguage = /\bin (?:limba )?(romana|romanian|english|engleza)\b/
const romanian =
  /\b(?:in romana|cauta|plac[ia] vide[o]?|plac[ia] grafice?|biciclet[ae](?:le)?|anunturi|pret|rezumat|ruleaza|filtreaza|gaseste)\b/

export function sensitiveRequest(value: string) {
  return phoneTask.test(plain(value)) || number.test(value) || /@|\be-?mail\b/i.test(value)
}

function controls(pattern: string, proposal: JobProposal, warnings: string[]) {
  const language = pattern.match(requestedLanguage)?.[1]
  if (language) proposal.language = language.startsWith('ro') ? 'ro' : 'en'
  else if (!proposal.language && romanian.test(pattern)) proposal.language = 'ro'

  const count =
    pattern.match(resultCount) ?? pattern.match(/\b(\d+)\s+(?:rezultate|results|anunturi|listings)\b/)
  if (count) {
    const n = Number(count[1] ?? count[2])
    if (n < 1 || n > 45) throw new Error('INVALID_FILTER')
    proposal.resultLimit = n
  }
  if (newest.test(pattern)) {
    proposal.newestFirst = true
    warnings.push('newest')
  }
  const days = pattern.match(duration)
  if (days && (!proposal.intervalMinutes || proposal.intervalMinutes === 1440)) {
    const n = Number(days[1])
    if (n < 1 || n > 365) throw new Error('INVALID_INTERVAL')
    proposal.intervalMinutes = 1440
    proposal.scheduleRuns = n
  }
  if (
    (days && !proposal.scheduleRuns) ||
    /\b(?:la (?:ora )?|at )\d{1,2}[:.]\d\d\b|\b(?:aceeasi ora|same time)\b/.test(pattern)
  )
    warnings.push('scheduleReview')
}

function searchTerms(text: string) {
  return text
    .split(
      /[,;]|\s+(?:de )?(?:pe|on|from) (?:olx|publi24)|\s+(?:[îi]n (?:limba )?(?:rom[âa]n[ăa]|english|romanian|englez[ăa]|tabel)|(?:și |si |and )?(?:ruleaz[ăa]|trimite|filtreaz[ăa]|s[ăa]-mi))\b/iu,
    )[0]
    .replace(
      /^(?:(?:cele mai noi|ultimele|cele mai recente|most recent|latest|newest|top)\s+)?(?:\d+\s+)?(?:anun[țt]uri(?:le)?|listings?)\s*(?:cu |de |pentru |for )?/iu,
      '',
    )
    .replace(
      /^(?:cele mai noi|ultimele|cele mai recente|most recent|latest|newest|top)\s+(?:\d+\s+)?/iu,
      '',
    )
    .replace(/\bplaci vide\b/iu, 'plăci video')
    .replace(/\b(olx|publi24)(?:\.ro)?\b/gi, '')
    .replace(/[.\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// Contacts are not an extraction skill. Read scheduling and marketplace names
// independently since those often come after an unsupported delivery request.
export function requestDetails(
  text: string,
  language: Locale,
  searchEnabled: boolean,
  explicitUrls: string[],
) {
  const warnings: string[] = []
  const activeText = text
    .replace(address, ' ')
    .replace(new RegExp(number, 'g'), ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const pattern = plain(activeText)
  if (/\be-?mail\b|@/i.test(text)) warnings.push('email')
  if (phoneTask.test(pattern) || number.test(text)) warnings.push('phone')
  if (extraSites.test(pattern)) warnings.push('sourceLimit')
  if (runNow.test(pattern)) warnings.push('manualRun')

  const clauses = activeText
    .split(
      /[,;]\s*(?!\d)|\s+(?=(?:[șs]i |and )?(?:trimite|send|extrage|include|afi[șs]eaz[ăa]|returneaz[ăa]|ruleaz[ăa]|filtreaz[ăa]|sorteaz[ăa]|s[ăa]-mi)\b)/iu,
    )
    .filter((c) => c.trim() && !sensitiveRequest(c))
  const explicit = localProposal(clauses.join(', '))
  controls(pattern, explicit, warnings)

  const intent = marketplaceIntent(activeText)
  const auto = !explicitUrls.length && searchEnabled && intent.markets.length > 0
  const product = intent.category !== 'other'
  const ro = (explicit.language ?? language) === 'ro'
  const extra: JobProposal['fields'] = []
  const field = (key: string, label: string) => extra.push({ key, label, type: 'text' })
  if (auto) {
    field('location', ro ? 'Localitate' : 'Location')
    field('condition', ro ? 'Stare' : 'Condition')
  }
  if (auto || explicit.newestFirst) field('published_at', ro ? 'Data publicării' : 'Published')
  if (auto && intent.category === 'gpu') field('vram', ro ? 'Memorie video' : 'Video memory')
  if (
    intent.category === 'bikes' &&
    /\b(?:frame size|marime[a]? cadrului|dimensiunea cadrului)\b/.test(pattern)
  )
    field('frame_size', ro ? 'Mărimea cadrului' : 'Frame size')

  let topic = explicit.topic ?? ''
  if (product || auto || warnings.length) {
    topic = searchTerms(topic)
    if (intent.category === 'gpu' && /\d/.test(intent.query)) {
      topic = [
        ro ? 'Plăci video' : 'Graphics cards',
        intent.query.toUpperCase(),
        intent.used ? 'second hand' : '',
      ]
        .filter(Boolean)
        .join(' ')
    }
    if (!topic && product) topic = intent.query
    if ((product || auto) && intent.location && marketplaceIntent(topic).location !== intent.location)
      topic += ' ' + intent.location
    explicit.instructions = clauses
      .slice(1)
      .filter((part) => {
        const criterion = plain(part.trim())
        if (newest.test(criterion) || /^(?:fara accesorii|without accessories)$/.test(criterion))
          return false
        return /^(?:only |without |exclude|avoid |doar |numai |fara |evita )/.test(criterion)
      })
      .join('. ')
  }
  if (sensitiveRequest(topic)) throw new Error('INVALID_JOB')
  if (topic.length > 120) warnings.push('reviewTopic')
  if (topic.length > 300) explicit.instructions = topic
  explicit.topic = topic.slice(0, 300)
  explicit.name = (topic.charAt(0).toUpperCase() + topic.slice(1)).slice(0, 120)
  const query = product ? intent.query : marketplaceIntent(topic).query
  const urls = auto ? marketplaceUrls(query, intent.location, intent.markets) : explicitUrls
  if (auto && !urls.length) throw new Error('INVALID_URL')
  if (explicit.fields)
    explicit.fields = explicit.fields.map((f) =>
      f.key === 'marimea_cadrului' ? { ...f, key: 'frame_size' } : f,
    )
  // The model only needs the search and unresolved constraints. Do not make
  // it reinterpret scheduling, delivery or counting as title/price filters.
  const safeText = clauses
    .filter((clause, index) => {
      if (!index) return true
      const part = plain(clause.trim())
      if (runNow.test(part) || duration.test(part) || /^(si|and)$/.test(part)) return false
      if (
        newest.test(part) &&
        resultCount.test(part) &&
        !/\b(?:sub|under|pana|lei|ron|eur|fara|without|include)\b/.test(part)
      )
        return false
      return true
    })
    .join(', ')
  return { explicit, extra, warnings, urls, safeText, product }
}
