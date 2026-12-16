import { z } from 'zod'
import { previewJob, proposalSchema, type JobProposal } from './job-proposal'
import { conflictsWithCurrency, localProposal } from './local-prompt'
import { publicUrl } from './model'
import type { Locale, PromptPreview } from './types'

// Only the user can provide source URLs. Model output is a subset of preview_job.
const modelProposal = z.strictObject({
  name: proposalSchema.shape.name,
  topic: z.string().trim().min(1).max(300),
  language: z.enum(['en', 'ro']),
  instructions: z.string().max(800),
  intervalMinutes: z.int().min(1).max(43200),
  currency: z.string().max(3),
  filters: z
    .array(
      z.strictObject({
        key: z.enum(['price', 'title']),
        op: z.enum(['gte', 'lte', 'eq', 'contains', 'excludes']),
        value: z.string().max(120),
      }),
    )
    .max(6),
  fields: z
    .array(
      z.strictObject({
        key: z.string().max(48),
        label: z.string().max(80),
        type: z.enum(['text', 'number', 'boolean', 'date']),
      }),
    )
    .max(4),
})

export function modelSchema() {
  return z.toJSONSchema(modelProposal, { target: 'draft-7' })
}

export function modelInstructions(language: Locale) {
  return [
    'Prepare arguments for preview_job from a listing search request. Return one JSON object.',
    'Use a short name and searchable topic including location, both in the original language, without prices or schedules. Keep only additional explicit criteria in instructions.',
    'Use the requested result language or default to ' +
      language +
      '. Keep the topic in its original language.',
    'Set intervalMinutes to 60 unless specified. Daily is 1440. Write an empty string for unspecified instructions or currency.',
    'Price limits belong in filters with key price, op gte/lte/eq and a plain numeric string. Use the specified ISO currency. Title filters use contains/excludes.',
    'For every requested extra field, add an entry in fields with a snake_case key, label and type. Title, url, price and summary are built in.',
    'Use empty arrays when absent. Never invent URLs, criteria or amounts.',
  ].join(' ')
}

type Model = (text: string, language: Locale) => Promise<unknown>

// Explicit controls outrank guesses. In particular a model may drop a filter
// or choose a plausible but different currency even with valid JSON.
function reconcile(
  draft: z.infer<typeof modelProposal>,
  explicit: JobProposal,
  text: string,
): JobProposal {
  if (
    explicit.currency &&
    ((draft.currency && draft.currency.toUpperCase() !== explicit.currency) ||
      conflictsWithCurrency([draft.name, draft.topic, draft.instructions].join(' '), explicit.currency))
  )
    throw new Error('conflictingCurrency')

  const filters = explicit.filters
    ? [...explicit.filters, ...draft.filters.filter((filter) => filter.key !== 'price')]
    : draft.filters
  const asksForFields =
    /\b(field|column|extract|include|record|capture|show|c[âa]mp|coloan|extrage|afi[șs]eaz|adaug)/iu.test(
      text,
    )
  return {
    ...draft,
    intervalMinutes: explicit.intervalMinutes ?? draft.intervalMinutes,
    currency: explicit.currency ?? draft.currency,
    language: explicit.language ?? draft.language,
    fields: asksForFields && draft.fields.length ? draft.fields : explicit.fields,
    filters,
  }
}

export async function previewPrompt(
  prompt: string,
  language: Locale,
  searchEnabled: boolean,
  model?: { source: 'cloud' | 'device'; run: Model },
): Promise<PromptPreview> {
  if (
    typeof prompt !== 'string' ||
    prompt.length > 1200 ||
    !prompt.trim() ||
    !['en', 'ro'].includes(language)
  )
    throw new Error('INVALID_JOB')

  const urls: string[] = []
  const text = prompt
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s<>"“”]+/gi, (match) => {
      const url = match.replace(/[.,;!?)]+$/, '')
      publicUrl(url.replaceAll('{query}', 'search'))
      urls.push(url)
      return ' '
    })
    .replace(/\s+/g, ' ')
    .trim()
  if (urls.length > 3) throw new Error('INVALID_URL')

  const explicit = localProposal(text)
  if (
    explicit.intervalMinutes !== undefined &&
    (explicit.intervalMinutes < 1 || explicit.intervalMinutes > 43200)
  )
    throw new Error('INVALID_INTERVAL')

  if (model && text) {
    try {
      const raw = await model.run(text, language)
      if (raw != null) {
        const draft = modelProposal.parse(typeof raw === 'string' ? JSON.parse(raw) : raw)
        const proposal = reconcile(draft, explicit, text)
        return { ...previewJob({ ...proposal, urls }, searchEnabled), source: model.source }
      }
    } catch {
      // A model timeout, invalid proposal or exhausted quota still allows a local draft.
    }
  }

  if (!explicit.name && urls.length) explicit.name = new URL(urls[0]).hostname.slice(0, 120)
  if (!explicit.name) throw new Error('INVALID_JOB')
  return { ...previewJob({ language, ...explicit, urls }, searchEnabled), source: 'rules' }
}
