import { z } from 'zod'
import type { Candidate, Field, Filter, JobInput, Locale, RunItem, Value } from './types'

const fieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,47}$/),
  label: z.string().trim().min(1).max(80),
  type: z.enum(['text', 'longtext', 'number', 'currency', 'date', 'boolean', 'url', 'enum']),
  hint: z.string().trim().max(500),
  visible: z.boolean(),
  required: z.boolean(),
  format: z.string().trim().max(32),
  options: z.array(z.string().trim().min(1).max(80)).max(50),
})

const jobSchema = z.object({
  name: z.string().trim().min(1).max(120),
  topic: z.string().trim().max(300),
  instructions: z.string().trim().max(2000),
  language: z.enum(['en', 'ro']),
  urls: z.array(z.string().trim().min(1).max(2048)).max(3),
  fields: z.array(fieldSchema).min(4).max(16),
  filters: z
    .array(
      z.object({
        key: fieldSchema.shape.key,
        op: z.enum(['contains', 'excludes', 'eq', 'gte', 'lte']),
        value: z.string().trim().min(1).max(300),
      }),
    )
    .max(32),
  template: z.string().max(4000),
  templateType: z.enum(['markdown', 'text']),
  intervalMinutes: z.number().int().min(1).max(43200),
  scheduleRuns: z.int().min(1).max(365).optional(),
  resultLimit: z.int().min(1).max(45).optional(),
  newestFirst: z.boolean().optional(),
  enabled: z.boolean(),
})

export function coreFields(lang: Locale): Field[] {
  const defaults = { hint: '', visible: true, required: false, format: '', options: [] }
  return [
    {
      ...defaults,
      key: 'title',
      label: lang === 'ro' ? 'Titlu' : 'Title',
      type: 'text',
      required: true,
    },
    { ...defaults, key: 'url', label: 'URL', type: 'url', required: true },
    { ...defaults, key: 'price', label: lang === 'ro' ? 'Preț' : 'Price', type: 'currency' },
    { ...defaults, key: 'summary', label: lang === 'ro' ? 'Rezumat' : 'Summary', type: 'longtext' },
  ]
}

export function newJob(language: Locale): JobInput {
  return {
    name: '',
    topic: '',
    instructions: '',
    language,
    urls: [],
    fields: coreFields(language),
    filters: [],
    template: '### [{{title}}]({{url}})\n\n{{price}}\n\n{{summary}}',
    templateType: 'markdown',
    intervalMinutes: 60,
    enabled: false,
  }
}

/** Validate the URL syntax before each navigation. The browser also restricts network destinations. */
export function publicUrl(raw: string): string {
  const u =
    typeof raw === 'string' &&
    raw.length <= 2048 &&
    /^https:\/\/[^/@?#\s\\]+(?:[/?#]|$)/i.test(raw) &&
    !/[\r\n\t\\]/.test(raw)
      ? URL.parse(raw)
      : null
  if (
    !u ||
    u.username ||
    u.password ||
    u.port ||
    u.hostname.length > 253 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(u.hostname) ||
    /\.(?:localhost|local|localdomain|internal|corp|lan|home|arpa|invalid|test|example|onion)$/.test(
      u.hostname,
    )
  ) {
    throw new Error('INVALID_URL')
  }
  return u.href
}

export function canonicalUrl(raw: string): string {
  const url = new URL(publicUrl(raw))
  url.hash = ''
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.*|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid)$/i.test(key))
      url.searchParams.delete(key)
  }
  url.searchParams.sort()
  return url.href
}

export function ready(job: JobInput, searchEnabled: boolean): boolean {
  if (!job.urls.length) return searchEnabled && !!job.topic.trim()
  return !!job.topic.trim() || !job.urls.some((url) => url.includes('{query}'))
}

const errors: Record<string, string> = {
  urls: 'INVALID_URL',
  fields: 'INVALID_FIELD',
  filters: 'INVALID_FILTER',
  template: 'INVALID_TEMPLATE',
  intervalMinutes: 'INVALID_INTERVAL',
  scheduleRuns: 'INVALID_INTERVAL',
  resultLimit: 'INVALID_FILTER',
}
const currencies = new Set(Intl.supportedValuesOf('currency'))
const isoDate = z.iso.date()

export function validateJob(input: JobInput, searchEnabled: boolean): JobInput {
  const result = jobSchema.safeParse(input)
  if (!result.success) throw new Error(errors[String(result.error.issues[0]?.path[0])] ?? 'INVALID_JOB')
  const job = result.data
  if (job.newestFirst && !job.fields.some((f) => f.key === 'published_at')) {
    if (job.fields.length === 16) throw new Error('INVALID_FIELD')
    job.fields.push({
      key: 'published_at',
      type: 'text',
      label: job.language === 'ro' ? 'Data publicării' : 'Published',
      hint: '',
      options: [],
      format: '',
      visible: true,
      required: false,
    })
  }
  if (!job.topic && (!job.urls.length || job.urls.some((url) => url.includes('{query}'))))
    throw new Error('INVALID_JOB')
  for (const url of job.urls) {
    const sample = url.replaceAll('{query}', 'search')
    if (/[{}]/.test(sample) || /^https:\/\/[^/?#]*\{query\}|#.*\{query\}/i.test(url))
      throw new Error('INVALID_URL')
    publicUrl(sample)
  }
  job.urls = [...new Set(job.urls)]
  if (job.enabled && !ready(job, searchEnabled)) throw new Error('SOURCE_REQUIRED')

  const fields = new Map(job.fields.map((f) => [f.key, f]))
  if (fields.size !== job.fields.length) throw new Error('INVALID_FIELD')
  for (const core of coreFields(job.language)) {
    const field = fields.get(core.key)
    if (!field || field.type !== core.type || (core.required && !field.required))
      throw new Error('INVALID_FIELD')
  }
  for (const field of job.fields) {
    if (field.type === 'currency') field.format = field.format.toUpperCase()
    if (
      field.key in Object.prototype ||
      field.key === 'prototype' ||
      (field.type === 'enum' &&
        (!field.options.length || new Set(field.options).size !== field.options.length)) ||
      (field.type === 'currency' && field.format && !currencies.has(field.format)) ||
      (field.type === 'date' && !['', 'short', 'medium', 'long'].includes(field.format))
    ) {
      throw new Error('INVALID_FIELD')
    }
  }
  for (const filter of job.filters) {
    const field = fields.get(filter.key)
    if (!field || !validFilter(filter, field)) throw new Error('INVALID_FILTER')
  }
  if (job.template.includes('{{{') || job.template.includes('}}}')) throw new Error('INVALID_TEMPLATE')
  const rest = job.template.replace(/\{\{\s*([a-z][a-z0-9_]{0,47})\s*\}\}/g, (_, key: string) => {
    if (!fields.has(key)) throw new Error('INVALID_TEMPLATE')
    return ''
  })
  if (rest.includes('{{') || rest.includes('}}')) throw new Error('INVALID_TEMPLATE')
  return job
}

function decimal(value: string): number {
  return /^-?\d+(?:[.,]\d+)?$/.test(value) ? Number(value.replace(',', '.')) : NaN
}

function validFilter({ op, value }: Filter, field: Field): boolean {
  switch (field.type) {
    case 'currency':
    case 'number':
      return ['eq', 'gte', 'lte'].includes(op) && Number.isFinite(decimal(value))
    case 'date':
      return ['eq', 'gte', 'lte'].includes(op) && isoDate.safeParse(value).success
    case 'boolean':
      return op === 'eq' && ['true', 'false'].includes(value)
    case 'enum':
      return op === 'eq' && field.options.includes(value)
    default:
      return ['eq', 'contains', 'excludes'].includes(op)
  }
}

// For unspecified currency, preserve the displayed price and compare only unambiguous amounts.
export function amount(raw: string): number {
  const value = raw.replace(/^[\p{Sc}\p{L}\s]+|[\p{Sc}\p{L}\s]+$/gu, '')
  if (/^-?\d{1,3}(?:[. ]\d{3})+(?:,\d{1,2})?$/.test(value)) return decimal(value.replace(/[. ]/g, ''))
  if (/^-?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(value)) return decimal(value.replace(/,/g, ''))
  return decimal(value)
}

export function matches(values: Record<string, Value>, filters: Filter[], fields: Field[]): boolean {
  return filters.every(({ key, op, value }) => {
    const field = fields.find((f) => f.key === key)
    const actual = values[key]
    if (!field || actual == null) return false
    if (field.type === 'number' || field.type === 'currency' || field.type === 'date') {
      const a =
        field.type === 'date'
          ? Date.parse(String(actual))
          : typeof actual === 'number'
            ? actual
            : amount(String(actual))
      const b = field.type === 'date' ? Date.parse(value) : decimal(value)
      return op === 'gte' ? a >= b : op === 'lte' ? a <= b : op === 'eq' && a === b
    }
    const a = String(actual).normalize().toLowerCase()
    const b = value.normalize().toLowerCase()
    return op === 'contains'
      ? a.includes(b)
      : op === 'excludes'
        ? !a.includes(b)
        : op === 'eq' && a === b
  })
}

function normalize(field: Field, value: Value): Value {
  if (typeof value === 'boolean' && field.type === 'boolean') return value
  if (typeof value === 'number' && ['number', 'currency'].includes(field.type) && Number.isFinite(value))
    return value
  if (typeof value !== 'string' || !value.trim()) return null
  const text = value.trim()
  switch (field.type) {
    case 'boolean':
      return text === 'true' ? true : text === 'false' ? false : null
    case 'date':
      return isoDate.safeParse(text).success ? text : null
    case 'enum':
      return field.options.includes(text) ? text : null
    case 'url':
      try {
        return publicUrl(text)
      } catch {
        return null
      }
    case 'number':
    case 'currency': {
      if (field.type === 'currency' && !field.format) return text.slice(0, 100)
      const n = decimal(text)
      return Number.isFinite(n) ? n : null
    }
    default:
      return text.slice(0, field.type === 'longtext' ? 2000 : 500)
  }
}

export function filterCandidates(job: JobInput, items: Candidate[]): Candidate[] {
  const results = new Map<string, Candidate>()
  for (const item of items) {
    let url: string
    try {
      url = canonicalUrl(item.url)
    } catch {
      continue
    }
    if (results.has(url) || !item.values) continue
    const values: Record<string, Value> = {}
    for (const field of job.fields) {
      values[field.key] = field.key === 'url' ? url : normalize(field, item.values[field.key])
    }
    if (job.fields.some((field) => field.required && values[field.key] == null)) continue
    if (matches(values, job.filters, job.fields)) results.set(url, { url, values })
  }
  const rows = [...results.values()]
  if (job.newestFirst) rows.sort((a, b) => publishedTime(b) - publishedTime(a))
  return job.resultLimit ? rows.slice(0, job.resultLimit) : rows
}

export function publishedTime(item: Candidate) {
  const date = item.values.published_at
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date) ? Date.parse(date) || 0 : 0
}

export function classify(previous: Candidate | undefined, item: Candidate): RunItem['kind'] {
  if (!previous || previous.url !== item.url) return 'new'
  const keys = new Set([...Object.keys(previous.values), ...Object.keys(item.values)])
  for (const key of keys) {
    if ((previous.values[key] ?? null) !== (item.values[key] ?? null)) return 'updated'
  }
  return 'unchanged'
}
