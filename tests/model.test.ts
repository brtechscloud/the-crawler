import { expect, it } from 'vitest'
import { filterCandidates, newJob, ready, validateJob } from '../src/shared/model'

const job = { ...newJob('ro'), name: 'Cameras', topic: 'film' }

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

it('keeps topic-only jobs as drafts while paid search is disabled', () => {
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
