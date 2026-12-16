import { z } from 'zod'

const text = z.string().trim().min(1).max(2048)
const path = text.regex(/^(?!\/\/)(?![a-z][a-z0-9+.-]*:)[^\\?#]+$/i)
const count = z.int().nonnegative().nullable()
const flag = z.boolean().nullable()
const timestamp = z.iso.datetime().nullable()
const timeZone = text.refine((value) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
})

const coverage = z.object({
  revision: text.nullable(),
  assetsChecked: count,
  assetsTotal: count,
  assetsMatched: count,
  urlsTotal: count,
  indexable: count,
  compressed: count,
  compressible: count,
  sitemapOk: flag,
  robotsOk: flag,
})

const inspection = z.object({
  path,
  status: z.enum(['indexed', 'not_indexed', 'unknown', 'error']),
  reason: text.nullable(),
  canonical: text.nullable(),
})
const google = z.object({
  lastReadAt: timestamp,
  discovered: count,
  inspected: count,
  indexed: count,
  notIndexed: count,
  unknown: count,
  rootIndexed: flag,
  pages: z
    .array(inspection)
    .nullish()
    .transform((rows) => rows ?? []),
})

const metrics = {
  clicks: count,
  impressions: count,
  ctr: z.number().min(0).max(1).nullable(),
  position: z.number().nonnegative().nullable(),
}
const period = z.object({ from: z.iso.date().nullable(), to: z.iso.date().nullable(), ...metrics })
const top = z
  .array(z.object({ label: text, ...metrics }))
  .max(10)
  .nullish()
  .transform((rows) => rows ?? [])
const traffic = z.object({
  current: period.nullable(),
  previous: period.nullable(),
  queries: top,
  pages: top,
})

const issue = z.object({ code: text, path: path.nullable(), message: text })
const report = z.object({
  id: text,
  status: z.enum(['running', 'ok', 'partial', 'failed']),
  startedAt: timestamp,
  finishedAt: timestamp,
  delivery: z.enum(['pending', 'sent', 'failed', 'unknown', 'skipped']).nullable(),
  public: coverage.nullable(),
  google: google.nullable(),
  traffic: traffic.nullable(),
  issues: z.array(issue).nullable().default([]),
})

// Each object is an allowlist. Extra upstream fields are stripped at every depth.
export const seoReport = z.object({
  version: z.literal(1),
  site: text,
  timezone: timeZone,
  nextRunAt: timestamp,
  latest: report.nullable(),
  history: z
    .array(report.refine((run) => run.status !== 'running'))
    .max(7)
    .nullish()
    .transform((rows) => rows ?? []),
})

export type SeoReport = z.infer<typeof seoReport>
export type SeoRun = z.infer<typeof report>
