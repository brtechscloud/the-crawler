import { afterEach, expect, it, vi } from 'vitest'
import { createDemo } from '../src/client/demo'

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
  const saved = snapshot().jobs[0]
  expect(saved.nextRun).toBeNull()
  await expect(commands.runNow(saved.id)).rejects.toThrow('demoOnly')
  await expect(commands.setSchedule(saved.id, true, 60)).rejects.toThrow('demoOnly')
  expect(snapshot().runs).toEqual(before.runs)
  expect(create).not.toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()
})

it('counts only accepted scheduled ticks and keeps prior observations until demo reset', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  vi.stubGlobal('fetch', vi.fn())
  const { commands, snapshot, subscribe, reset } = createDemo()
  const unmount = subscribe(vi.fn())
  const sample = snapshot().jobs[0]
  const { id } = sample
  await commands.saveJob({ ...sample, intervalMinutes: 1, scheduleRuns: 2, enabled: true }, id)
  vi.advanceTimersByTime(59_000)
  await commands.runNow(id)
  await expect(commands.runNow(id)).rejects.toThrow('runActive')
  vi.advanceTimersByTime(3_000)
  expect(snapshot().jobs[0].scheduleRemaining).toBe(2)
  expect(snapshot().runs[0]).toMatchObject({ status: 'success', added: 1, updated: 1 })
  const observed = snapshot().listings.length
  vi.advanceTimersByTime(60_000)
  expect(snapshot().runs[0]).toMatchObject({ trigger: 'scheduled', added: 0, updated: 0 })
  await commands.saveJob({ ...snapshot().jobs[0], name: 'Renamed' }, id)
  expect(snapshot().jobs[0].scheduleRemaining).toBe(1)
  vi.advanceTimersByTime(60_000)
  expect(snapshot().jobs[0]).toMatchObject({ enabled: false, nextRun: null, scheduleRemaining: 0 })
  await commands.setSchedule(id, true, 1)
  expect(snapshot().jobs[0].scheduleRemaining).toBe(2)
  await commands.archiveJob(id, true)
  expect(snapshot().jobs[0]).toMatchObject({ archived: true, enabled: false, nextRun: null })
  expect(snapshot().listings.length).toBeGreaterThanOrEqual(observed)
  await expect(commands.runNow(id)).rejects.toThrow('jobArchived')
  reset()
  expect(snapshot().runs.some((r) => r.jobId === id)).toBe(false)
  expect(fetch).not.toHaveBeenCalled()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})
