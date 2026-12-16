import { afterEach, expect, it, vi } from 'vitest'
import { createDemo } from '../src/client/demo'
import { newJob } from '../src/shared/model'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('deduplicates repeated runs, records changes and preserves history until demo reset', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  vi.stubGlobal('fetch', vi.fn())
  const { commands, snapshot, subscribe, reset } = createDemo()
  const unmount = subscribe(vi.fn())
  await commands.saveJob({ ...newJob('en'), name: 'Demo', topic: 'Bikes', enabled: true })
  const { id } = snapshot().jobs[0]
  for (const [added, updated] of [
    [3, 0],
    [0, 0],
    [1, 1],
  ]) {
    await commands.runNow(id)
    await expect(commands.runNow(id)).rejects.toThrow('runActive')
    vi.advanceTimersByTime(2000)
    expect(snapshot().runs[0]).toMatchObject({ status: 'success', added, updated })
  }
  await commands.archiveJob(id, true)
  expect(snapshot().jobs[0]).toMatchObject({ archived: true, enabled: false, nextRun: null })
  expect(snapshot().listings.filter((l) => l.jobId === id)).toHaveLength(4)
  await expect(commands.runNow(id)).rejects.toThrow('jobArchived')
  reset()
  expect(snapshot().runs.some((r) => r.jobId === id)).toBe(false)
  expect(fetch).not.toHaveBeenCalled()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})
