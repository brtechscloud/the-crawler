import { getAgentByName } from 'agents'
import { seoReport } from '../shared/seo'

function reply(data: unknown, status = 200) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  if (status === 405) headers.set('Allow', 'GET')
  return Response.json(data, { status, headers })
}

export async function readSeoReport(request: Request, env: Env & { SEO?: Fetcher }, sessionId?: string) {
  if (!sessionId) return reply(null, 401)
  if (request.method !== 'GET') return reply(null, 405)
  if (new URL(request.url).search || request.headers.has('Upgrade')) return reply(null, 400)
  try {
    const agent = await getAgentByName(env.CrawlerAgent, 'main')
    if (!(await agent.sessionActive(sessionId))) return reply(null, 401)
    if (!env.SEO || env.MODE !== 'live') return reply(null, 503)

    // Build a fresh request. The reporting service gets no dashboard input or cookies.
    const response = await env.SEO.fetch('https://seo.internal/v1/report', {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    })
    if (
      response.status !== 200 ||
      !/^application\/json(?:;|$)/i.test(response.headers.get('Content-Type') ?? '')
    )
      return reply(null, 502)
    const parsed = seoReport.safeParse(await response.json())
    return parsed.success ? reply(parsed.data) : reply(null, 502)
  } catch {
    // Upstream errors and validation diagnostics can contain report data.
    return reply(null, 502)
  }
}
