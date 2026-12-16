import { routeAgentRequest } from 'agents'

export { CrawlerAgent } from './agent'

export default {
  async fetch(request, env) {
    if (!import.meta.env.DEV) return new Response('Private workspace disabled', { status: 403 })
    return (
      (await routeAgentRequest(request, env, { prefix: 'live/agents' })) ?? env.ASSETS.fetch(request)
    )
  },
} satisfies ExportedHandler<Env>
