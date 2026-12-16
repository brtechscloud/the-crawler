import type { JobProposal } from './job-proposal'

const request = new RegExp(
  '^(?:(?:please|te rog)[, ]+)?(?:' +
    '(?:create|make|add|set up|creeaz[ăa]|adaug[ăa]|configureaz[ăa]) (?:a |un )?job(?: for| to monitor| pentru)?' +
    '|find|track|monitor|search for|caut[ăa]|urm[ăa]re[șs]te|monitorizeaz[ăa])(?:[ :]+|$)',
  'iu',
)

const lead = String.raw`(?<!\p{L})(?:(?:and|[șs]i|cu|with) )?`
const summaries = new RegExp(
  lead +
    String.raw`(?:summar(?:y|ies|ize)|results?|rezumat(?:e|ul)?|rezultate) [îi]n (?:limba )?(english|romanian|englez[ăa]|rom[âa]n[ăa])(?!\p{L})`,
  'iu',
)

const every = '(?:every|each|(?:o dat[ăa] )?la(?: fiecare)?)'
const unit = 'minutes?|mins?|minut|hours?|hrs?|or[ăae]|days?|zi(?:le)?|weeks?|s[ăa]pt[ăa]m[âa]n[ăai]|h|m'
const recurring = 'hourly|daily|weekly|orar|zilnic|s[ăa]pt[ăa]m[âa]nal'
const schedule = new RegExp(
  lead +
    '(?:(?:check(?:ing)?|verific(?:are|[ăa])|ruleaz[ăa]) )?' +
    String.raw`(?:${every} (?:(\d+) ?)?(${unit})|(${recurring}))(?!\p{L})`,
  'iu',
)

function minutes(unit: string) {
  if (/^m/i.test(unit)) return 1
  if (/^(h|or)/i.test(unit)) return 60
  if (/^(w|s)/i.test(unit)) return 10080
  return 1440
}

const money = '(lei|leu|ron|euros?|eur|usd|dollars?|gbp|[$€£])'
const amount = String.raw`((?:\d{1,3}(?:[., ]\d{3})+|\d+)(?:[.,]\d{1,2})?)`
const upper =
  'under|below|up to|at most|less than|sub|p[âa]n[ăa] la|cel mult|max(?:im(?:um)?[ăa]?)?|<=?|≤'
const lower = 'over|above|at least|more than|peste|cel pu[țt]in|min(?:im(?:um)?[ăa]?)?|>=?|≥'
const priceNoun = /price|budget|salary|pre[țt](?:ul)?|buget|salariu/i
const price = new RegExp(
  lead +
    `(?:(?:${priceNoun.source}) )?(${upper}|${lower})(?: (?:${priceNoun.source}))?(?: (?:of|de))?[: ]*` +
    String.raw`(?:${money} ?)?${amount}(?: ?${money})?(?![\p{L}\d]|[.,]\d)`,
  'giu',
)
const minimum = new RegExp('^(?:' + lower + ')$', 'iu')

function currencyCode(unit: string) {
  if (/^(lei|leu|ron)$/i.test(unit)) return 'RON'
  if (/^(€|eur)/i.test(unit)) return 'EUR'
  if (/^(£|gbp)$/i.test(unit)) return 'GBP'
  return 'USD'
}

const mentionedCurrency = new RegExp(String.raw`(?<!\p{L})${money}(?!\p{L})`, 'giu')

export function conflictsWithCurrency(text: string, currency: string) {
  return Array.from(text.matchAll(mentionedCurrency)).some(
    (match) => currencyCode(match[0]) !== currency,
  )
}

const extraField =
  /(?:include|add|adaug[ăa]) (?:a |un )?(?:field for|c[âa]mp pentru) ([\p{L}\d -]{1,60}?)(?=[.,;:!?]| (?:and|[șs]i|with|cu) |$)/giu

/** Strip only recognized controls. Keep the remaining criteria as free text for the editor. */
export function localProposal(text: string): JobProposal {
  const proposal: JobProposal = { name: '', topic: '' }
  const topic = text
    .normalize()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(request, '')
    .replace(summaries, (_, lang: string) => {
      proposal.language = /^ro/i.test(lang) ? 'ro' : 'en'
      return ''
    })
    .replace(schedule, (_, count: string, period: string, frequency: string) => {
      proposal.intervalMinutes = Number(count ?? 1) * minutes(period ?? frequency)
      return ''
    })
    .replace(price, (phrase: string, op: string, prefix: string, raw: string, suffix: string) => {
      // Avoid interpreting criteria like "minimum 2 rooms" as a price.
      if (!prefix && !suffix && !priceNoun.test(phrase)) return phrase
      const unit = prefix || suffix
      if (unit) {
        const code = currencyCode(unit)
        if (proposal.currency && code !== proposal.currency) return phrase
        proposal.currency = code
      }
      const value = Number(raw.replace(/[., ](?=\d{3}(?!\d))/g, '').replace(',', '.'))
      proposal.filters ??= []
      proposal.filters.push({ key: 'price', op: minimum.test(op) ? 'gte' : 'lte', value })
      return ''
    })
    .replace(extraField, (phrase: string, raw: string) => {
      const label = raw.trim()
      const key = label
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .slice(0, 48)
      if (!/^[a-z]/.test(key) || key in Object.prototype || key === 'prototype') return phrase
      if (['title', 'price', 'url', 'summary', 'titlu', 'pret', 'rezumat'].includes(key)) return ''
      proposal.fields ??= []
      if (!proposal.fields.some((f) => f.key === key))
        proposal.fields.push({ key, label: label.charAt(0).toUpperCase() + label.slice(1) })
      return ''
    })
    .replace(/\s+/g, ' ')
    .replace(/ +([,;])/g, '$1')
    .replace(/[,;]+/g, ',')
    .replace(/^[ ,;:]+|[ ,;:.!?]+$/g, '')
    .replace(/(?:^| )(?:and|[șs]i|from|on|de pe|pe|din|at)$/iu, '')
    .trim()

  proposal.name = (topic.charAt(0).toUpperCase() + topic.slice(1)).slice(0, 120)
  proposal.topic = topic.slice(0, 300)
  if (topic.length > 300) proposal.instructions = topic.slice(0, 2000)
  return proposal
}
