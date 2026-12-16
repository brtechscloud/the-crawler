import { expect, it } from 'vitest'
import { filterCandidates, newJob, ready, validateJob } from '../src/shared/model'
import { previewPrompt } from '../src/shared/prompt'

const job = { ...newJob('ro'), name: 'Cameras', topic: 'film' }

it('limits the model to a proposal and preserves only user-supplied sources', async () => {
  const url = 'https://example.com/offers'
  const input = 'Used cameras under $500 every 2 hours on ' + url + '. Include a field for lens type.'
  const args = {
    name: 'Cameras',
    topic: 'Used cameras',
    language: 'en',
    intervalMinutes: 60,
    instructions: '',
    filters: [],
    currency: '',
    fields: [],
  }
  const result = await previewPrompt(input, 'en', true, {
    source: 'cloud',
    run: async (text) => {
      expect(text).not.toContain(url)
      return JSON.stringify(args)
    },
  })
  expect(result).toMatchObject({
    source: 'cloud',
    job: {
      name: 'Cameras',
      urls: [url],
      enabled: false,
      intervalMinutes: 120,
      filters: [{ key: 'price', op: 'lte', value: '500' }],
    },
  })
  expect(result.job.fields.find((field) => field.key === 'price')?.format).toBe('USD')
  expect(result.job.fields.at(-1)?.label).toBe('Lens type')
  const inconsistent = await previewPrompt(input, 'en', true, {
    source: 'device',
    run: async () => ({ ...args, currency: 'USD', instructions: 'Under 500 RON' }),
  })
  expect(inconsistent).toMatchObject({
    source: 'rules',
    job: { instructions: '', intervalMinutes: 120 },
  })
  const fallback = await previewPrompt(input, 'en', true, {
    source: 'cloud',
    run: async () => ({ ...args, urls: ['https://other.example.com'], enabled: true }),
  })
  expect(fallback).toMatchObject({
    source: 'rules',
    job: { topic: 'Used cameras', intervalMinutes: 120, urls: [url], enabled: false },
  })
  await expect(previewPrompt('Track http://localhost', 'en', true)).rejects.toThrow('INVALID_URL')
})

it('blocks dangerous targets and host interpolation', () => {
  for (const url of [
    'http://example.com',
    'https://localhost/',
    'https://0x7f000001/',
    'https://[::1]/',
    'https://user:pass@example.com/',
    'https://{query}.example.com/',
  ]) {
    expect(() => validateJob({ ...job, urls: [url] }, false)).toThrow('INVALID_URL')
  }
})

it('keeps topic-only jobs as drafts while web search is disabled', () => {
  expect(ready(validateJob(job, false), false)).toBe(false)
  expect(() => validateJob({ ...job, enabled: true }, false)).toThrow('SOURCE_REQUIRED')
  expect(ready(job, true)).toBe(true)
})

it('applies typed filters and deduplicates tracking variants', () => {
  const input = newJob('ro')
  input.filters = [
    { key: 'price', op: 'lte', value: '1250' },
    { key: 'title', op: 'contains', value: 'FILM' },
  ]
  const url = 'https://store.example.com/item?i=42'
  const values = { title: 'Film camera', price: '1.250,00 lei' }
  const results = filterCandidates(input, [
    { url: url + '&utm_source=ads', values },
    { url, values },
    { url: url + '1', values: { ...values, price: '1.251,00 lei' } },
    { url: url + '2', values: { ...values, title: 'Digital' } },
  ])
  expect(results.map((item) => item.url)).toEqual([url])
})
