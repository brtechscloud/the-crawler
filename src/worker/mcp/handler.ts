import { getAgentByName } from 'agents'
import { createMcpHandler } from 'agents/mcp/server'
import { fingerprint } from '../../shared/mcp'
import { createJobServer } from './tools'

function unauthorized() {
  return new Response('MCP token required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Bearer realm="The Crawler"', 'Cache-Control': 'no-store' },
  })
}

export async function handleMcp(request: Request, env: Env, local: boolean) {
  const { origin, hostname } = new URL(request.url)
  if (!local && (origin !== 'https://' + env.LIVE_HOST || !env.GITHUB_OWNER_ID))
    return new Response('Not found', { status: 404 })
  const caller = request.headers.get('Origin')
  if (caller !== null && caller !== origin) return new Response('Forbidden', { status: 403 })

  // Dashboard cookies never authorize MCP. Check access on every request.
  const token = /^Bearer (tc_mcp_[a-f0-9]{64})$/.exec(request.headers.get('Authorization') ?? '')?.[1]
  if (!token) return unauthorized()
  const agent = await getAgentByName(env.CrawlerAgent, 'main')
  if (!(await agent.acceptsMcpKey(await fingerprint(token)))) return unauthorized()

  const handler = createMcpHandler(() => createJobServer(agent, env.SEARCH_ENABLED === 'true'), {
    corsOptions: false,
    allowedHostnames: [hostname],
    allowedOriginHostnames: [hostname],
  })
  const clean = new Request(request)
  clean.headers.delete('Authorization')
  clean.headers.delete('Cookie')
  const response = await handler.fetch(clean)
  response.headers.set('Cache-Control', 'no-store')
  return response
}
