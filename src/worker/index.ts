import { routeAgentRequest } from 'agents'
import { authorize } from './auth'

export { CrawlerAgent } from './agent'

export default {
  async fetch(request, env) {
    const { pathname, hostname, origin } = new URL(request.url)
    const local = import.meta.env.DEV && ['127.0.0.1', 'localhost'].includes(hostname)
    const missing = () => new Response('Not found', { status: 404 })
    if (pathname === '/agents' || pathname.startsWith('/agents/')) return missing()
    if (pathname !== '/live' && !pathname.startsWith('/live/')) return env.ASSETS.fetch(request)

    if (!local) {
      const denied = await authorize(request, env)
      if (denied) return denied
    }
    if (pathname === '/live' || pathname === '/live/') {
      const page = await env.ASSETS.fetch(request)
      const headers = new Headers(page.headers)
      headers.set('Cache-Control', 'private, no-store')
      return new Response(page.body, { status: page.status, headers })
    }
    if (pathname !== '/live/agents/crawler-agent/main') return missing()
    if (request.headers.get('Origin') !== origin) return new Response('Forbidden', { status: 403 })
    return (await routeAgentRequest(request, env, { prefix: 'live/agents' })) ?? missing()
  },
} satisfies ExportedHandler<Env>
