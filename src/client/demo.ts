import { mockCrawl, sampleJobs } from '../shared/fixtures'
import { matchingJob } from '../shared/job-proposal'
import { classify, filterCandidates, ready, validateJob } from '../shared/model'
import { previewPrompt } from '../shared/prompt'
import { afterScheduledRun, remainingRuns } from '../shared/schedule'
import type { Commands, Job, JobInput, Run, RunDetails, Snapshot } from '../shared/types'
import { browserModel } from './browser-model'

const storageKey = 'the-crawler:demo:v1'
const minute = 60_000
const historyLimit = 150
const queuedMs = 220
const elapsedMs = 1600

interface Data {
  view: Snapshot
  details: Record<string, RunDetails>
  counts: Record<string, number>
}

function makeRun(job: Job, trigger: Run['trigger'], startedAt: number): Run {
  return {
    id: crypto.randomUUID(),
    jobId: job.id,
    trigger,
    status: 'queued',
    startedAt,
    finishedAt: null,
    added: 0,
    updated: 0,
    found: 0,
    pages: 0,
    error: null,
  }
}

function finish(data: Data, job: Job, run: Run, finishedAt: number) {
  const { listings, runs } = data.view
  const sequence = (data.counts[job.id] ?? 0) + 1
  const result = mockCrawl(job, sequence)
  const previous = new Map(listings.filter((l) => l.jobId === job.id).map((l) => [l.url, l]))
  const items = filterCandidates(job, result.items).map((item) => {
    const old = previous.get(item.url)
    const kind = classify(old, item)
    previous.set(item.url, {
      ...item,
      jobId: job.id,
      id: old?.id ?? crypto.randomUUID(),
      firstSeen: old?.firstSeen ?? finishedAt,
      lastSeen: finishedAt,
    })
    return { ...item, kind }
  })
  const completed: Run = {
    ...run,
    finishedAt,
    status: 'success',
    found: items.length,
    pages: result.pages,
    added: items.filter((i) => i.kind === 'new').length,
    updated: items.filter((i) => i.kind === 'updated').length,
  }
  data.counts[job.id] = sequence
  data.details[run.id] = { fields: job.fields, items }
  data.view = {
    ...data.view,
    listings: [...listings.filter((l) => l.jobId !== job.id), ...previous.values()].sort(
      (a, b) => b.firstSeen - a.firstSeen,
    ),
    runs: runs.map((r) => (r.id === run.id ? completed : r)),
  }
}

function seed(now: number): Data {
  const jobs = sampleJobs(now).map((job) => ({ ...job, demoSample: true }))
  const data: Data = {
    view: { jobs, listings: [], runs: [], searchEnabled: true, mode: 'demo' },
    details: {},
    counts: {},
  }
  // Build real run snapshots through the same fixture pipeline as Run now.
  const history = jobs.flatMap((job, index) => {
    const last = now - [9, 39, 130][index] * minute
    const spacing = (job.enabled ? job.intervalMinutes : 1440) * minute
    if (job.enabled) job.nextRun = last + spacing
    return Array.from({ length: [12, 7, 10][index] }, (_, i) =>
      makeRun(job, job.enabled && i % 5 !== 3 ? 'scheduled' : 'manual', last - i * spacing),
    )
  })
  for (const [i, run] of history.sort((a, b) => a.startedAt - b.startedAt).entries()) {
    const job = jobs.find((j) => j.id === run.jobId)!
    data.view.runs.unshift(run)
    finish(data, job, run, run.startedAt + 3100 + ((i * 1309) % 7000))
  }
  return data
}

function sameCatalogue(input: JobInput, sample: Job) {
  return input.topic === sample.topic && input.urls.length === 1 && input.urls[0] === sample.urls[0]
}

function load(now: number): Data {
  try {
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      const data: Data = JSON.parse(stored)
      if (
        data.view.mode !== 'demo' ||
        !Array.isArray(data.view.listings) ||
        !data.details ||
        !data.counts
      ) {
        return seed(now)
      }
      // Old demo snapshots predate the sample flag. New jobs always precede the seeded ones.
      const samples = sampleJobs(now)
      const seeded = data.view.jobs.slice(-samples.length)
      for (const job of data.view.jobs) {
        validateJob(job, true)
        const original = samples[seeded.indexOf(job)]
        job.demoSample = job.demoSample !== false && !!original && sameCatalogue(job, original)
        if (!job.demoSample) job.enabled = false
        // Simulated schedules do not accumulate a backlog while the page is closed.
        if (!job.enabled || job.archived) job.nextRun = null
        else if (!job.nextRun || job.nextRun < now) job.nextRun = now + job.intervalMinutes * minute
      }
      for (const run of data.view.runs) {
        if (run.finishedAt === null) {
          Object.assign(run, { status: 'failed', finishedAt: now, error: 'crawlInterrupted' })
        }
      }
      return data
    }
  } catch {
    // Missing storage permissions or corrupt data should not block the public demo.
  }
  return seed(now)
}

/** A local simulation. There is deliberately no network transport in this adapter. */
export function createDemo() {
  let data = load(Date.now())
  const listeners = new Set<() => void>()
  // A run keeps its original configuration, even if the user edits its job.
  const pending = new Map<string, Job>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let firstMount = true

  function scheduleWakeup() {
    clearTimeout(timer)
    if (!listeners.size) return
    let next = Infinity
    for (const job of data.view.jobs) if (job.nextRun) next = Math.min(next, job.nextRun)
    for (const run of data.view.runs) {
      if (pending.has(run.id))
        next = Math.min(next, run.startedAt + (run.status === 'queued' ? queuedMs : elapsedMs))
    }
    if (Number.isFinite(next)) {
      timer = setTimeout(tick, Math.min(2_147_483_647, Math.max(0, next - Date.now())))
    }
  }

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data))
    } catch {
      // Quota exhausted or storage disabled. Keep the current session usable.
    }
  }

  function publish() {
    // Bound the public demo's local storage. All listing identities survive trimming.
    let completed = 0
    if (data.view.runs.length > historyLimit) {
      data.view = {
        ...data.view,
        runs: data.view.runs.filter((run) => {
          if (run.finishedAt === null || ++completed <= historyLimit) return true
          delete data.details[run.id]
          return false
        }),
      }
    }
    persist()
    scheduleWakeup()
    listeners.forEach((fn) => fn())
  }

  function getJob(id: string) {
    const job = data.view.jobs.find((job) => job.id === id)
    if (!job) throw new Error('jobNotFound')
    return job
  }

  function busy(id: string) {
    return [...pending.values()].some((job) => job.id === id)
  }

  function replaceJob(job: Job) {
    data.view = { ...data.view, jobs: data.view.jobs.map((j) => (j.id === job.id ? job : j)) }
  }

  function queue(job: Job, trigger: Run['trigger'], now: number) {
    if (job.archived) throw new Error('jobArchived')
    if (!job.demoSample) throw new Error('demoOnly')
    if (!ready(job, true)) throw new Error('jobNotReady')
    if (busy(job.id)) throw new Error('runActive')
    const run = makeRun(job, trigger, now)
    pending.set(run.id, job)
    data.details[run.id] = { fields: job.fields, items: [] }
    data.view = { ...data.view, runs: [run, ...data.view.runs] }
    return run.id
  }

  function tick() {
    const now = Date.now()
    for (const run of data.view.runs) {
      const original = pending.get(run.id)
      if (!original) continue
      if (now - run.startedAt >= elapsedMs) {
        finish(data, original, run, now)
        pending.delete(run.id)
      } else if (run.status === 'queued' && now - run.startedAt >= queuedMs) {
        data.view = {
          ...data.view,
          runs: data.view.runs.map((r) => (r.id === run.id ? { ...r, status: 'running' } : r)),
        }
      }
    }
    for (const job of data.view.jobs) {
      if (!job.enabled || job.archived || !job.nextRun || job.nextRun > now) continue
      const next = { ...job, nextRun: now + job.intervalMinutes * minute }
      if (busy(job.id)) replaceJob(next)
      else {
        queue(job, 'scheduled', now)
        replaceJob(afterScheduledRun(next))
      }
    }
    publish()
  }

  function save(input: JobInput, id?: string) {
    const existing = id ? getJob(id) : undefined
    if (existing?.archived) throw new Error('jobArchived')
    const validated = validateJob(input, true)
    const demoSample = !!existing?.demoSample && sameCatalogue(validated, existing)
    if (!demoSample) validated.enabled = false
    const now = Date.now()
    const job: Job = {
      ...validated,
      demoSample,
      scheduleRemaining: remainingRuns(validated, existing),
      id: existing?.id ?? crypto.randomUUID(),
      createdAt: existing?.createdAt ?? now,
      archived: false,
      nextRun: null,
    }
    if (job.enabled) {
      job.nextRun =
        existing?.nextRun && existing.intervalMinutes === job.intervalMinutes
          ? existing.nextRun
          : now + job.intervalMinutes * minute
    }
    if (existing) replaceJob(job)
    else data.view = { ...data.view, jobs: [job, ...data.view.jobs] }
    publish()
  }

  const commands: Commands = {
    async previewPrompt(text, language) {
      return previewPrompt(text, language, true, { source: 'device', run: browserModel })
    },
    async createPausedJob(input) {
      const match = matchingJob(data.view.jobs, input)
      if (!match) save({ ...input, enabled: false })
      return { created: !match }
    },
    async saveJob(input, id) {
      save(input, id)
    },
    async archiveJob(id, archived) {
      const job = getJob(id)
      if (busy(id)) throw new Error('runActive')
      if (job.archived === archived) return
      replaceJob({ ...job, archived, enabled: false, nextRun: null, scheduleRemaining: undefined })
      publish()
    },
    async setSchedule(id, enabled, intervalMinutes) {
      const job = getJob(id)
      if (enabled && !job.demoSample) throw new Error('demoOnly')
      save({ ...job, enabled, intervalMinutes }, id)
    },
    async runNow(id) {
      const runId = queue(getJob(id), 'manual', Date.now())
      publish()
      return runId
    },
    async runDetails(id) {
      if (!Object.hasOwn(data.details, id)) throw new Error('runNotFound')
      return structuredClone(data.details[id])
    },
  }

  return {
    snapshot: () => data.view,
    subscribe(fn: () => void) {
      if (firstMount) {
        // Keep initial fixture IDs and timestamps stable across page reloads.
        firstMount = false
        persist()
      }
      listeners.add(fn)
      scheduleWakeup()
      return () => {
        listeners.delete(fn)
        if (!listeners.size) clearTimeout(timer)
      }
    },
    commands,
    reset() {
      pending.clear()
      data = seed(Date.now())
      publish()
    },
  }
}
