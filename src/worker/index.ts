import { routeAgentRequest } from 'agents'
import { authorize } from './auth'
import { handleMcp } from './mcp/handler'
import { readSeoReport } from './seo'

export { CrawlerAgent } from './agent'

export default {
  async fetch(request, env) {
    const { pathname, hostname, origin } = new URL(request.url)
    const local = import.meta.env.DEV && ['127.0.0.1', 'localhost'].includes(hostname)
    const missing = () => new Response('Not found', { status: 404 })
    if (pathname === '/mcp') return handleMcp(request, env, local)
    if (pathname.startsWith('/mcp/')) return missing()
    if (pathname === '/agents' || pathname.startsWith('/agents/')) return missing()
    if (pathname !== '/live' && !pathname.startsWith('/live/')) return env.ASSETS.fetch(request)

    const auth = local ? null : await authorize(request, env)
    if (auth instanceof Response) return auth
    if (pathname === '/live/seo') return readSeoReport(request, env, auth?.sessionId)
    if (pathname === '/live' || pathname === '/live/') {
      const page = await env.ASSETS.fetch(request)
      const headers = new Headers(page.headers)
      headers.set('Cache-Control', 'private, no-store')
      // Preserve Origin for the sign-out form. External navigation gets no referrer.
      headers.set('Referrer-Policy', 'same-origin')
      return new Response(page.body, { status: page.status, headers })
    }
    if (pathname !== '/live/agents/crawler-agent/main') return missing()
    if (request.headers.get('Origin') !== origin) return new Response('Forbidden', { status: 403 })
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return missing()
    const upgrade = new Request(request)
    upgrade.headers.delete('Cookie')
    upgrade.headers.delete('X-Crawler-Session')
    if (auth) upgrade.headers.set('X-Crawler-Session', auth.sessionId)
    return (await routeAgentRequest(upgrade, env, { prefix: 'live/agents' })) ?? missing()
  },
} satisfies ExportedHandler<Env>
