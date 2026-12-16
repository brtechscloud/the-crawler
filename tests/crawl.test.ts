import { expect, it, vi } from 'vitest'
import { newJob } from '../src/shared/model'
import { crawl } from '../src/worker/crawl'
import { extract } from '../src/worker/extract'

const launch = vi.hoisted(() => vi.fn())
vi.mock('@cloudflare/puppeteer', () => ({ default: { launch } }))

const url = 'https://books.example.com/'
const job = {
  ...newJob('en'),
  name: 'Books',
  urls: [url],
  id: 'books',
  createdAt: 1,
  archived: false,
  nextRun: null,
}

it('uses only observed links and rejects unknown evidence IDs from the model', async () => {
  const values = { title: 'Book', price: '£25', summary: null, url: 'https://invented.example.com/' }
  const response = {
    items: [
      { source: 0, values },
      { source: 99, values },
    ],
  }
  const ai = { run: async () => ({ response }) } as unknown as Env['AI']
  const result = await extract(ai, job, [{ url, text: 'Book £25' }])
  expect(result.error).toBe('AI_INVALID')
  expect(result.items).toEqual([{ url, values: { ...values, url } }])
})

it('closes the browser even when it cannot create a page', async () => {
  const close = vi.fn().mockResolvedValue(undefined)
  launch.mockResolvedValue({ newPage: vi.fn().mockRejectedValue(new Error('timeout')), close })
  expect((await crawl(job, {} as Env)).error).toBe('BROWSER_FAILED')
  expect(close).toHaveBeenCalledOnce()
})
