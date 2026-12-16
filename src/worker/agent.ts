import { Agent, callable, type Connection, type Schedule } from 'agents'
import { mockCrawl } from '../shared/fixtures'
import { matchingJob } from '../shared/job-proposal'
import { mcpClients, type McpClient } from '../shared/mcp'
import { filterCandidates, ready, validateJob } from '../shared/model'
import { previewPrompt } from '../shared/prompt'
import { afterScheduledRun, remainingRuns } from '../shared/schedule'
import type { Commands, Job, JobInput, Locale, RunDetails, Snapshot } from '../shared/types'
import { propose } from './prompt-model'
import { crawl } from './crawl'
import { CrawlerStore } from './storage'

type State = { revision: number }
const cooldownMs = 20_000

function checkId(id: string) {
  if (typeof id !== 'string' || !id || id.length > 128) throw new Error('invalidInput')
}

function summary({ id, name, enabled, intervalMinutes }: Job) {
  return { id, name, enabled, intervalMinutes }
}

export class CrawlerAgent extends Agent<Env, State> implements Commands {
  override initialState = { revision: 0 }
  private readonly store = new CrawlerStore(this.sql.bind(this))

  private get searchEnabled() {
    return this.env.SEARCH_ENABLED === 'true'
  }

  private get workspace() {
    return [this.env.MODE, this.env.LIVE_HOST, this.env.GITHUB_OWNER_ID].join(':')
  }

  @callable()
  async setMcpKey(client: McpClient, digest: string | null) {
    if (
      !mcpClients.includes(client) ||
      (digest !== null && (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest)))
    )
      throw new Error('invalidInput')
    const expiresAt = this.store.setMcpKey(client, this.workspace, digest)
    this.changed()
    return expiresAt
  }

  async acceptsMcpKey(digest: string) {
    return this.store.acceptsMcpKey(this.workspace, digest)
  }

  // Only the Worker can call these session methods. The expiry schedule doubles
  // as the revocable record, so logout survives hibernation and reconnects.
  async startSession(expires: number) {
    const schedule = await this.schedule(new Date(expires * 1000), 'expireSession')
    return schedule.id
  }

  async sessionActive(id: string) {
    const expiry = await this.getScheduleById(id)
    return expiry?.callback === 'expireSession' && expiry.time * 1000 > Date.now()
  }

  override async onConnect(connection: Connection, { request }: { request: Request }) {
    if (import.meta.env.DEV) return
    const id = request.headers.get('X-Crawler-Session')
    if (!id || !(await this.sessionActive(id))) {
      connection.close(4001, 'Session ended')
      return
    }
    connection.setState({ sessionId: id })
  }

  async revokeSession(id: string) {
    await this.cancelSchedule(id)
    this.closeSession(id)
  }

  async expireSession(_payload: unknown, schedule: Schedule) {
    this.closeSession(schedule.id)
  }

  private closeSession(id: string) {
    for (const socket of this.getConnections<{ sessionId: string }>()) {
      if (socket.state?.sessionId === id) socket.close(4001, 'Session ended')
    }
  }

  override validateStateChange(_next: State, source: Connection | 'server') {
    if (source !== 'server') throw new Error('readOnly')
  }

  // The socket only signals revisions. SQLite owns the data and immutable history.
  private changed() {
    this.setState({ revision: this.state.revision + 1 })
  }

  override async onStart() {
    this.store.initialize()
    const active = this.store.activeRuns()
    if (!active.length) return
    const pending = new Set(
      (await this.listSchedules())
        .filter((schedule) => schedule.callback === 'executeRun')
        .map((schedule) => schedule.payload),
    )
    for (const run of active) {
      // Only a queued run may start. Never silently launch another paid browser
      // after a Worker restart during an in-flight crawl.
      if (run.status === 'running') {
        this.store.fail(run.id, 'crawlInterrupted')
        this.changed()
      } else if (!pending.has(run.id)) {
        await this.schedule(0, 'executeRun', run.id, { idempotent: true })
      }
    }
  }

  @callable()
  async snapshot(): Promise<Snapshot> {
    const schedules = await this.listSchedules({ type: 'interval' })
    const times = new Map(schedules.map((s) => [s.id, s.time * 1000]))
    return {
      jobs: this.store.jobs().map(({ job, scheduleId }) => ({
        ...job,
        nextRun: scheduleId ? (times.get(scheduleId) ?? null) : null,
      })),
      listings: this.store.listings(),
      runs: this.store.runs(),
      searchEnabled: this.searchEnabled,
      mcpKeys: this.store.mcpKeys(this.workspace),
      mode: this.env.MODE === 'live' ? 'live' : 'mock',
    }
  }

  @callable()
  async runDetails(id: string): Promise<RunDetails> {
    checkId(id)
    return this.store.details(id)
  }

  private existing(id: string, allowArchived = false) {
    checkId(id)
    const row = this.store.getJob(id)
    if (!row) throw new Error('jobNotFound')
    if (!allowArchived && row.job.archived) throw new Error('jobArchived')
    return row
  }

  // Keep the short scheduler change and its SQL pointer together, apart from
  // network work. scheduleEvery preserves the due date on unrelated edits.
  private async persist(job: Job, previousId: string | null) {
    const saved = await this.ctx.blockConcurrencyWhile(async () => {
      let nextId = null
      try {
        if (job.enabled) {
          const next = await this.scheduleEvery(job.intervalMinutes * 60, 'scheduledCrawl', job.id)
          nextId = next.id
        }
        if (previousId && previousId !== nextId) await this.cancelSchedule(previousId)
      } catch {
        return false
      }
      this.store.putJob(job, nextId)
      return true
    })
    if (!saved) throw new Error('scheduleFailed')
    this.changed()
  }

  @callable()
  async saveJob(input: JobInput, id?: string): Promise<void> {
    // An explicitly undefined argument becomes null in a WebSocket JSON array.
    const current = id == null ? undefined : this.existing(id)
    const job = this.jobFrom(input, current?.job)
    await this.persist(job, current?.scheduleId ?? null)
  }

  private jobFrom(input: JobInput, current?: Job): Job {
    const validated = validateJob(input, this.searchEnabled)
    return {
      ...validated,
      scheduleRemaining: remainingRuns(validated, current),
      id: current?.id ?? crypto.randomUUID(),
      createdAt: current?.createdAt ?? Date.now(),
      archived: false,
      nextRun: null,
    }
  }

  // Worker RPC only. Never hand a workspace snapshot to an MCP client.
  async listJobSummaries() {
    return this.store
      .jobs()
      .filter(({ job }) => !job.archived)
      .map(({ job }) => summary(job))
  }

  @callable()
  async previewPrompt(text: string, language: Locale) {
    if (this.env.MODE !== 'live') return previewPrompt(text, language, this.searchEnabled)
    return previewPrompt(text, language, this.searchEnabled, {
      source: 'cloud',
      run: (text, language) => propose(this.env.AI, text, language),
    })
  }

  @callable()
  async createPausedJob(input: JobInput) {
    const job = this.jobFrom({ ...input, enabled: false })
    // Lookup and insert stay in one synchronous Durable Object turn.
    const match = matchingJob(
      this.store.jobs().map(({ job }) => job),
      job,
    )
    if (match) return { ...summary(match), created: false }
    this.store.putJob(job, null)
    this.changed()
    return { ...summary(job), created: true }
  }

  @callable()
  async archiveJob(id: string, archived: boolean): Promise<void> {
    if (typeof archived !== 'boolean') throw new Error('invalidInput')
    const { job, scheduleId } = this.existing(id, true)
    if (job.archived === archived) return
    if (this.store.activeRuns().some((run) => run.jobId === id)) throw new Error('runActive')
    await this.persist({ ...job, archived, enabled: false, scheduleRemaining: undefined }, scheduleId)
  }

  @callable()
  async setSchedule(id: string, enabled: boolean, intervalMinutes: number): Promise<void> {
    const { job } = this.existing(id)
    await this.saveJob({ ...job, enabled, intervalMinutes }, id)
  }

  @callable()
  async runNow(id: string): Promise<string> {
    const { job } = this.existing(id)
    if (!ready(job, this.searchEnabled)) throw new Error('jobNotReady')
    const runId = crypto.randomUUID()
    if (!(await this.enqueue(job, runId))) throw new Error('runActive')
    return runId
  }

  async scheduledCrawl(id: string, schedule: Schedule<string>) {
    const current = this.store.getJob(id)
    if (!current || current.scheduleId !== schedule.id || !current.job.enabled || current.job.archived) {
      await this.cancelSchedule(schedule.id)
      return
    }
    // A replay of this tick uses the original run ID. Overlapping ticks are skipped.
    await this.enqueue(current.job, `${schedule.id}:${schedule.time}`, schedule.id)
  }

  private async enqueue(job: Job, id: string, scheduleId?: string) {
    const next = scheduleId && job.scheduleRuns ? afterScheduledRun(job) : undefined
    // Reserve the tick and consume its allowance together, before yielding to the SDK.
    const accepted = this.ctx.storage.transactionSync(() => {
      if (!this.store.enqueue(id, job, scheduleId ? 'scheduled' : 'manual')) return false
      if (scheduleId && next) this.store.putJob(next, next.enabled ? scheduleId : null)
      return true
    })
    if (!accepted) return false
    this.changed()
    try {
      if (scheduleId && next && !next.enabled) await this.cancelSchedule(scheduleId)
      await this.schedule(0, 'executeRun', id)
    } catch {
      this.store.fail(id, 'scheduleFailed')
      this.changed()
      throw new Error('scheduleFailed')
    }
    return true
  }

  // Only scheduler callbacks execute crawls, serially across the whole workspace.
  async executeRun(id: string) {
    const live = this.env.MODE === 'live'
    if (live) {
      // Search may delay the browser launch, so measure from completion. Round
      // up because the SDK stores schedule times at whole-second precision.
      const after = this.store.lastFinished() + cooldownMs
      if (after > Date.now()) {
        try {
          await this.schedule(new Date(Math.ceil(after / 1000) * 1000), 'executeRun', id)
        } catch {
          this.store.fail(id, 'scheduleFailed')
          this.changed()
        }
        return
      }
    }
    const job = this.store.start(id)
    if (!job) return
    this.changed()
    try {
      if (!live) await scheduler.wait(450)
      const result = live ? await crawl(job, this.env) : mockCrawl(job, this.store.runNumber(job.id))
      const items = filterCandidates(job, result.items)
      this.ctx.storage.transactionSync(() => this.store.finish(id, job.id, { ...result, items }))
    } catch {
      this.store.fail(id, 'crawlFailed')
    }
    this.changed()
  }
}
