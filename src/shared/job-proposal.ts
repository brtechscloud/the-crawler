import { z } from 'zod/v4'
import { newJob, ready, validateJob } from './model'
import type { Job, JobInput } from './types'

const key = z.string().regex(/^[a-z][a-z0-9_]{0,47}$/)
export const field = z.strictObject({
  key,
  label: z.string().trim().min(1).max(80).optional(),
  type: z
    .enum(['text', 'longtext', 'number', 'currency', 'date', 'boolean', 'url', 'enum'])
    .default('text'),
  hint: z.string().max(500).default(''),
  format: z
    .string()
    .max(32)
    .default('')
    .describe('Number unit, ISO currency code or date style (short, medium, long).'),
  options: z.array(z.string().max(80)).max(50).default([]).describe('Distinct choices for an enum.'),
  required: z.boolean().default(false),
  visible: z.boolean().default(true),
})
export const filter = z.strictObject({
  key,
  op: z.enum(['contains', 'excludes', 'eq', 'gte', 'lte']),
  value: z.union([z.string().max(300), z.number(), z.boolean()]),
})
export const proposalSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  topic: z.string().max(300).default('').describe('Required without URLs or when using {query}.'),
  urls: z
    .array(z.string().max(2048))
    .max(3)
    .default([])
    .describe('Public HTTPS pages. Use {query} in the path or query string to insert the topic.'),
  language: z
    .enum(['en', 'ro'])
    .default('en')
    .describe('Language for built-in field labels and generated summaries.'),
  currency: z
    .string()
    .max(3)
    .optional()
    .describe('ISO currency code for the price field, e.g. RON or EUR.'),
  instructions: z.string().max(2000).default(''),
  resultLimit: z
    .int()
    .min(1)
    .max(45)
    .optional()
    .describe('Maximum matches per run, after filters and deduplication.'),
  newestFirst: z.boolean().optional().describe('Prefer known publication dates, newest first.'),
  scheduleRuns: z
    .int()
    .min(1)
    .max(365)
    .optional()
    .describe('Number of scheduled attempts per activation. Manual runs do not count.'),
  intervalMinutes: z
    .int()
    .min(1)
    .max(43200)
    .default(60)
    .describe('Saved preference only. The schedule remains off.'),
  fields: z
    .array(field)
    .max(12)
    .default([])
    .describe('Extra fields only. The job already includes title, url, price and summary.'),
  filters: z
    .array(filter)
    .max(32)
    .default([])
    .describe(
      'All rules must match. Use eq for any field, contains/excludes for text or URLs, gte/lte for numbers, prices or dates (YYYY-MM-DD).',
    ),
})

export type JobProposal = z.input<typeof proposalSchema>

// The preview_job tool and the homepage share this boundary. A proposal
// cannot supply an ID, a template or an active schedule.
export function previewJob(proposal: JobProposal, searchEnabled: boolean) {
  const { fields, filters, currency, ...input } = proposalSchema.parse(proposal)
  const defaults = newJob(input.language)
  if (currency) defaults.fields.find((f) => f.key === 'price')!.format = currency
  const job = validateJob(
    {
      ...defaults,
      ...input,
      fields: [...defaults.fields, ...fields.map((f) => ({ ...f, label: f.label ?? f.key }))],
      filters: filters.map((rule) => ({ ...rule, value: String(rule.value) })),
      enabled: false,
    },
    searchEnabled,
  )
  return { job, ready: ready(job, searchEnabled) }
}

// Compare canonical inputs only. A retry must preserve any change to the
// schedule switch and must never overwrite a different configuration.
export function matchingJob(jobs: Job[], proposed: JobInput) {
  const name = proposed.name.normalize().toLowerCase()
  const saved = jobs.find((job) => !job.archived && job.name.normalize().toLowerCase() === name)
  if (!saved) return
  const comparable = (input: JobInput) =>
    JSON.stringify(validateJob({ ...input, enabled: false }, false))
  if (comparable(saved) !== comparable(proposed)) throw new Error('jobNameConflict')
  return saved
}
