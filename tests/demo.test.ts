import { afterEach, expect, it, vi } from 'vitest'
import { createDemo } from '../src/client/demo'
import { newJob } from '../src/shared/model'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('previews a Romanian request offline and saves only on confirmation', async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  vi.stubGlobal('fetch', vi.fn())
  const create = vi.fn()
  vi.stubGlobal('LanguageModel', { availability: async () => 'downloadable', create })
  const { commands, snapshot } = createDemo()
  const before = snapshot()
  const preview = await commands.previewPrompt(
    'Creează un job pentru biciclete de oraș din București, cu preț maxim de 1.500 lei, la fiecare 6 ore. Adaugă un câmp pentru mărimea cadrului și rezumate în română.',
    'en',
  )
  expect(preview).toMatchObject({
    source: 'rules',
    ready: true,
    job: {
      topic: 'biciclete de oraș din București',
      intervalMinutes: 360,
      enabled: false,
      filters: [{ key: 'price', op: 'lte', value: '1500' }],
    },
  })
  expect(preview.job.fields.find((f) => f.key === 'price')?.format).toBe('RON')
  expect(preview.job.language).toBe('ro')
  expect(preview.job.fields.at(-1)?.label).toBe('Mărimea cadrului')
  expect(snapshot()).toBe(before)
  await commands.createPausedJob(preview.job)
  await commands.createPausedJob(preview.job)
  expect(snapshot().jobs).toHaveLength(before.jobs.length + 1)
  expect(snapshot().jobs[0].nextRun).toBeNull()
  expect(create).not.toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()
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
