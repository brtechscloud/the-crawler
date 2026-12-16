import type { Agent } from 'agents'
import { isMarketplaceSearch } from '../shared/marketplaces'
import { classify } from '../shared/model'
import type { McpClient, McpKeys } from '../shared/mcp'
import type {
  Candidate,
  CrawlResult,
  Job,
  Listing,
  Run,
  RunDetails,
  RunItem,
  SourceSummary,
} from '../shared/types'

type JobRow = { config: string; scheduleId: string | null }
type ItemRow = { url: string; attributes: string }

function candidate({ url, attributes }: ItemRow): Candidate {
  return { url, values: JSON.parse(attributes) }
}

// Keep the job definition and item values that were used at the time of each
// run. Later edits to the schema or the latest listing must not rewrite history.
export class CrawlerStore {
  constructor(private readonly sql: Agent['sql']) {}

  initialize() {
    void this.sql`CREATE TABLE IF NOT EXISTS crawler_mcp_keys (
      client TEXT PRIMARY KEY, workspace TEXT NOT NULL, digest TEXT NOT NULL, expiresAt INTEGER NOT NULL
    )`
    void this.sql`CREATE TABLE IF NOT EXISTS crawler_jobs (
      id TEXT PRIMARY KEY, config TEXT NOT NULL, scheduleId TEXT
    )`
    void this.sql`CREATE TABLE IF NOT EXISTS crawler_runs (
      id TEXT PRIMARY KEY, jobId TEXT NOT NULL REFERENCES crawler_jobs(id),
      config TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL,
      startedAt INTEGER NOT NULL, finishedAt INTEGER, error TEXT,
      found INTEGER NOT NULL DEFAULT 0, added INTEGER NOT NULL DEFAULT 0,
      updated INTEGER NOT NULL DEFAULT 0, pages INTEGER NOT NULL DEFAULT 0
    )`
    void this.sql`CREATE UNIQUE INDEX IF NOT EXISTS one_active_run_per_job
      ON crawler_runs(jobId) WHERE status IN ('queued', 'running')`
    void this.sql`CREATE TABLE IF NOT EXISTS crawler_listings (
      id TEXT PRIMARY KEY, jobId TEXT NOT NULL REFERENCES crawler_jobs(id),
      url TEXT NOT NULL, attributes TEXT NOT NULL, firstSeen INTEGER NOT NULL,
      lastSeen INTEGER NOT NULL, UNIQUE(jobId, url)
    )`
    void this.sql`CREATE TABLE IF NOT EXISTS crawler_run_items (
      runId TEXT NOT NULL REFERENCES crawler_runs(id), url TEXT NOT NULL,
      kind TEXT NOT NULL, attributes TEXT NOT NULL, PRIMARY KEY(runId, url)
    )`
    void this.sql`CREATE TABLE IF NOT EXISTS crawler_run_sources (
      runId TEXT PRIMARY KEY REFERENCES crawler_runs(id), summary TEXT NOT NULL
    )`
  }

  mcpKeys(workspace: string): McpKeys {
    const keys = this.sql<{ client: McpClient; expiresAt: number }>`SELECT client, expiresAt
      FROM crawler_mcp_keys WHERE workspace = ${workspace} AND expiresAt > ${Date.now()}`
    return Object.fromEntries(keys.map(({ client, expiresAt }) => [client, expiresAt]))
  }

  setMcpKey(client: McpClient, workspace: string, digest: string | null) {
    if (digest === null) {
      void this.sql`DELETE FROM crawler_mcp_keys WHERE client = ${client} AND workspace = ${workspace}`
      return null
    }
    const expiresAt = Date.now() + 30 * 86400_000
    void this.sql`INSERT OR REPLACE INTO crawler_mcp_keys (client, workspace, digest, expiresAt)
      VALUES (${client}, ${workspace}, ${digest}, ${expiresAt})`
    return expiresAt
  }

  acceptsMcpKey(workspace: string, digest: string) {
    return (
      this.sql`SELECT 1 FROM crawler_mcp_keys WHERE workspace = ${workspace}
      AND digest = ${digest} AND expiresAt > ${Date.now()}`.length === 1
    )
  }

  jobs() {
    return this.sql<JobRow>`SELECT config, scheduleId FROM crawler_jobs ORDER BY rowid DESC`.map(
      (row) => ({ job: JSON.parse(row.config) as Job, scheduleId: row.scheduleId }),
    )
  }

  getJob(id: string) {
    const [row] = this.sql<JobRow>`SELECT config, scheduleId FROM crawler_jobs WHERE id = ${id}`
    if (!row) return undefined
    return { job: JSON.parse(row.config) as Job, scheduleId: row.scheduleId }
  }

  putJob(job: Job, scheduleId: string | null) {
    void this.sql`INSERT INTO crawler_jobs (id, config, scheduleId)
      VALUES (${job.id}, ${JSON.stringify(job)}, ${scheduleId})
      ON CONFLICT(id) DO UPDATE SET config = excluded.config, scheduleId = excluded.scheduleId`
  }

  listings(): Listing[] {
    type Row = Omit<Listing, 'values'> & ItemRow
    return this.sql<Row>`SELECT * FROM crawler_listings ORDER BY firstSeen DESC, rowid DESC`.map(
      ({ id, jobId, firstSeen, lastSeen, ...row }) => ({
        id,
        jobId,
        firstSeen,
        lastSeen,
        ...candidate(row),
      }),
    )
  }

  runs(): Run[] {
    return this.sql<Run>`SELECT id, jobId, source AS "trigger", status, startedAt, finishedAt,
      found, added, updated, pages, error FROM crawler_runs ORDER BY startedAt DESC, rowid DESC`
  }

  details(id: string): RunDetails {
    const [run] = this.sql<{ config: string; summary: string | null }>`
      SELECT config, summary FROM crawler_runs
      LEFT JOIN crawler_run_sources ON id = runId WHERE id = ${id}`
    if (!run) throw new Error('runNotFound')
    const { fields, urls = [] }: Job = JSON.parse(run.config)
    const sources: SourceSummary[] = run.summary ? JSON.parse(run.summary) : []
    const items = this.sql<ItemRow & Pick<RunItem, 'kind'>>`
      SELECT url, attributes, kind FROM crawler_run_items WHERE runId = ${id} ORDER BY rowid`
    return {
      fields,
      sources: sources.map(({ origin, count, error }) => {
        // The summary records only the origin. Never guess which same-site page ran.
        const matches = urls.filter((url) => URL.parse(url)?.origin === origin)
        const source = { origin, count, error }
        return matches.length === 1 && isMarketplaceSearch(matches[0])
          ? { ...source, url: matches[0] }
          : source
      }),
      items: items.map((row) => ({ ...candidate(row), kind: row.kind })),
    }
  }

  activeRuns() {
    return this.sql<Pick<Run, 'id' | 'jobId' | 'status'>>`
      SELECT id, jobId, status FROM crawler_runs WHERE status IN ('queued', 'running')`
  }

  enqueue(id: string, job: Job, trigger: Run['trigger']) {
    return (
      this.sql`INSERT INTO crawler_runs (id, jobId, config, source, status, startedAt)
      VALUES (${id}, ${job.id}, ${JSON.stringify(job)}, ${trigger}, 'queued', ${Date.now()})
      ON CONFLICT DO NOTHING RETURNING id`.length !== 0
    )
  }

  lastFinished() {
    return this.sql<{ at: number | null }>`SELECT MAX(finishedAt) AS at FROM crawler_runs`[0].at ?? 0
  }

  start(id: string): Job | undefined {
    const [run] = this.sql<{ config: string }>`UPDATE crawler_runs SET status = 'running',
      startedAt = ${Date.now()} WHERE id = ${id} AND status = 'queued' RETURNING config`
    return run && JSON.parse(run.config)
  }

  runNumber(jobId: string) {
    return this.sql<{
      count: number
    }>`SELECT COUNT(*) AS count FROM crawler_runs WHERE jobId = ${jobId}`[0].count
  }

  fail(id: string, code: string) {
    void this.sql`UPDATE crawler_runs SET status = 'failed', error = ${code}, finishedAt = ${Date.now()}
      WHERE id = ${id} AND status IN ('queued', 'running')`
  }

  // Called in a single transaction, so the latest values, item history and
  // counts either all change together or none of them do.
  finish(id: string, jobId: string, { items, pages, error, sources }: CrawlResult) {
    const now = Date.now()
    let added = 0
    let updated = 0
    for (const item of items) {
      const { url } = item
      const [previous] = this.sql<ItemRow>`SELECT url, attributes FROM crawler_listings
        WHERE jobId = ${jobId} AND url = ${url}`
      const kind = classify(previous && candidate(previous), item)
      if (kind === 'new') added++
      if (kind === 'updated') updated++
      const attributes = JSON.stringify(item.values)
      void this.sql`INSERT INTO crawler_listings (id, jobId, url, attributes, firstSeen, lastSeen)
        VALUES (${crypto.randomUUID()}, ${jobId}, ${url}, ${attributes}, ${now}, ${now})
        ON CONFLICT(jobId, url) DO UPDATE SET attributes = excluded.attributes, lastSeen = excluded.lastSeen`
      void this.sql`INSERT INTO crawler_run_items (runId, url, attributes, kind)
        VALUES (${id}, ${url}, ${attributes}, ${kind})`
    }
    if (sources?.length) {
      void this.sql`INSERT INTO crawler_run_sources (runId, summary)
        VALUES (${id}, ${JSON.stringify(sources)})`
    }
    const anySuccess = items.length > 0 || sources?.some((source) => !source.error)
    const status = error ? (anySuccess ? 'partial' : 'failed') : 'success'
    void this.sql`UPDATE crawler_runs SET status = ${status}, finishedAt = ${now}, error = ${error},
      found = ${items.length}, added = ${added}, updated = ${updated}, pages = ${pages} WHERE id = ${id}`
  }
}
