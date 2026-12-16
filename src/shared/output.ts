import { publicUrl } from './model'
import type { Field, JobInput, Listing, Locale, Value } from './types'

const locales = { en: 'en-US', ro: 'ro-RO' }
const booleanLabels = { en: ['No', 'Yes'], ro: ['Nu', 'Da'] } as const

export function formatValue(field: Field, value: Value, lang: Locale): string {
  if (value == null || value === '') return ''
  const locale = locales[lang]
  if (field.type === 'boolean' && typeof value === 'boolean') {
    return booleanLabels[lang][value ? 1 : 0]
  }
  const published =
    field.key === 'published_at' && typeof value === 'string' && /^\d{4}-\d\d-\d\d(?:T|$)/.test(value)
  if ((field.type === 'date' || published) && typeof value === 'string') {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return value
    const dateStyle = field.format === 'short' || field.format === 'long' ? field.format : 'medium'
    // Relative listing times come from Romanian pages. Keep date-only
    // observations independent of the viewer's time zone.
    if (published && value.includes('T'))
      return new Intl.DateTimeFormat(locale, {
        dateStyle,
        timeStyle: 'short',
        timeZone: 'Europe/Bucharest',
      }).format(date)
    return new Intl.DateTimeFormat(locale, { dateStyle, timeZone: 'UTC' }).format(date)
  }
  if (typeof value === 'number') {
    if (field.type === 'currency' && /^[A-Z]{3}$/.test(field.format)) {
      return new Intl.NumberFormat(locale, { style: 'currency', currency: field.format }).format(value)
    }
    const unit = field.type === 'number' && field.format ? ' ' + field.format : ''
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 12 }).format(value) + unit
  }
  return String(value)
}

function markdownText(value: string) {
  return value
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\\`*_[\]()<>!&~|]/g, '\\$&')
    .replace(/^(\s*(?:\d{1,9})?)([.+#=-])/, '$1\\$2')
}

function markdownLink(field: Field | undefined, value: Value): string {
  if (field?.type !== 'url' || typeof value !== 'string') return ']'
  try {
    // Keep an untrusted closing parenthesis from terminating a Markdown link early.
    const url = publicUrl(value).replaceAll('(', '%28').replaceAll(')', '%29').replaceAll('&', '&amp;')
    return '](' + url + ')'
  } catch {
    return ']'
  }
}

export function renderTemplate(job: JobInput, values: Record<string, Value>, lang: Locale): string {
  const fields = new Map(job.fields.map((field) => [field.key, field]))
  const display = (key: string) => {
    const field = fields.get(key)
    return field ? formatValue(field, values[key] ?? null, lang) : ''
  }
  if (job.templateType === 'text') {
    return job.template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => display(key))
  }
  // Substitute in one pass so content containing {{placeholders}} stays literal.
  return job.template.replace(
    /\]\(\s*\{\{\s*(\w+)\s*\}\}\s*\)|\{\{\s*(\w+)\s*\}\}/g,
    (_, target, key) =>
      target ? markdownLink(fields.get(target), values[target] ?? null) : markdownText(display(key)),
  )
}

function csvCell(value: string) {
  // CSV quoting alone does not stop spreadsheets from evaluating formulas.
  const dangerous = /^[\s\p{Cc}\p{Cf}]*[=+@＝＋＠－-]|^[\t\r\n]/u.test(value)
  return '"' + (dangerous ? "'" : '') + value.replaceAll('"', '""') + '"'
}

export function exportData(job: JobInput, rows: Listing[], type: 'csv' | 'json', lang: Locale): string {
  const fields = job.fields.filter((field) => field.visible)
  if (type === 'json') {
    const records = rows.map((row) =>
      Object.fromEntries(fields.map(({ key }) => [key, row.values[key] ?? null])),
    )
    return JSON.stringify(records, null, 2)
  }
  const header = fields.map((field) => csvCell(field.label)).join(',')
  const records = rows.map((row) =>
    fields.map((field) => csvCell(formatValue(field, row.values[field.key] ?? null, lang))).join(','),
  )
  return '\uFEFF' + [header, ...records].join('\r\n') + '\r\n'
}
