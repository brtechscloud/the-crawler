import type { Job, JobInput } from './types'

// Only an activation or a new run limit starts a fresh allowance.
export function remainingRuns(input: JobInput, current?: Job) {
  if (!input.enabled || input.scheduleRuns === undefined) return undefined
  if (current?.enabled && current.scheduleRuns === input.scheduleRuns)
    return current.scheduleRemaining ?? input.scheduleRuns
  return input.scheduleRuns
}

/** Call once per accepted scheduled run, never for a manual run or a skipped tick. */
export function afterScheduledRun(job: Job): Job {
  if (job.scheduleRuns === undefined) return job
  const scheduleRemaining = (job.scheduleRemaining ?? job.scheduleRuns) - 1
  return scheduleRemaining > 0
    ? { ...job, scheduleRemaining }
    : { ...job, scheduleRemaining: 0, enabled: false, nextRun: null }
}
