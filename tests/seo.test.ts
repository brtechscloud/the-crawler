import { expect, it, vi } from 'vitest'
import worker from '../src/worker'
import { readSeoReport } from '../src/worker/seo'

const sessionActive = vi.hoisted(() => vi.fn().mockResolvedValue(true))
vi.mock('agents', () => ({ getAgentByName: async () => ({ sessionActive }) }))
vi.mock('../src/worker/agent', () => ({ CrawlerAgent: class {} }))
vi.mock('../src/worker/mcp/handler', () => ({ handleMcp: vi.fn() }))

const endpoint = 'https://dashboard.example.test/live/seo'
const request = new Request(endpoint) as Parameters<typeof worker.fetch>[0]
const report = {
  version: 1,
  site: 'example.test',
  timezone: 'UTC',
  nextRunAt: null,
  latest: {
    id: 'check-1',
    status: 'partial',
    startedAt: '2025-01-02T10:00:00Z',
    finishedAt: null,
    delivery: 'skipped',
    public: null,
    google: null,
    traffic: { current: null, previous: null },
  },
}

function setup(data: unknown = report) {
  const fetch = vi.fn().mockResolvedValue(Response.json(data))
  const env = {
    MODE: 'live',
    LIVE_HOST: 'dashboard.example.test',
    GITHUB_CLIENT_ID: 'test',
    GITHUB_CLIENT_SECRET: crypto.randomUUID(),
    GITHUB_OWNER_ID: 'owner',
    SEO: { fetch },
  } as unknown as Env & { SEO: Fetcher }
  return { env, fetch }
}

it('denies missing and revoked owner sessions before contacting the service', async () => {
  const { env, fetch } = setup()
  const anonymous = await worker.fetch(request, env)
  expect(anonymous.status).toBe(401)
  expect(anonymous.headers.get('Cache-Control')).toContain('no-store')
  expect((await readSeoReport(request, env)).status).toBe(401)
  sessionActive.mockResolvedValueOnce(false)
  expect((await readSeoReport(request, env, 'revoked')).status).toBe(401)
  expect(fetch).not.toHaveBeenCalled()
})

it('only accepts a plain GET and never forwards dashboard request data', async () => {
  const { env, fetch } = setup({ ...report, extra: true, latest: { ...report.latest, internal: true } })
  expect((await readSeoReport(new Request(endpoint, { method: 'POST' }), env, 'ok')).status).toBe(405)
  expect((await readSeoReport(new Request(endpoint + '?url=test'), env, 'ok')).status).toBe(400)
  const response = await readSeoReport(
    new Request(endpoint, { headers: { Cookie: 'sample=1' } }),
    env,
    'ok',
  )
  expect(fetch).toHaveBeenCalledOnce()
  expect(fetch).toHaveBeenCalledWith('https://seo.internal/v1/report', {
    method: 'GET',
    redirect: 'manual',
    signal: expect.any(AbortSignal),
  })
  expect(response.headers.get('Cache-Control')).toContain('no-store')
  expect(await response.json()).toEqual({
    ...report,
    history: [],
    latest: {
      ...report.latest,
      issues: [],
      traffic: { ...report.latest.traffic, pages: [], queries: [] },
    },
  })
})

it('handles missing bindings, unsupported versions and malformed report values privately', async () => {
  const { env } = setup()
  expect((await readSeoReport(request, { ...env, SEO: undefined }, 'ok')).status).toBe(503)
  for (const invalid of [
    { version: 2 },
    { history: Array(8).fill(report.latest) },
    {
      latest: {
        ...report.latest,
        traffic: {
          ...report.latest.traffic,
          queries: [{ label: 'example', clicks: 4, impressions: 10, ctr: 40, position: 1 }],
        },
      },
    },
  ]) {
    const response = await readSeoReport(request, setup({ ...report, ...invalid }).env, 'ok')
    expect(response.status).toBe(502)
    expect(await response.json()).toBeNull()
  }
})
