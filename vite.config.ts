import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import agents from 'agents/vite'
import tailwindcss from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'

export default defineConfig(({ command, mode, isPreview }) => {
  const dev = command === 'serve' && !isPreview
  const mock = dev && mode !== 'live'
  return {
    plugins: [
      agents(),
      react(),
      tailwindcss(),
      cloudflare({
        remoteBindings: dev && !mock,
        persistState:
          mode === 'e2e' ? false : { path: mock ? '.wrangler/state-mock' : '.wrangler/state-live' },
        config(config) {
          if (mock) {
            delete config.ai
            delete config.browser
          }
          const service = process.env.SEO_SERVICE?.trim()
          if (command === 'build' && mode === 'production' && service) {
            config.services = [...(config.services ?? []), { binding: 'SEO', service }]
          }
          config.vars = {
            ...config.vars,
            MODE: mock ? 'mock' : 'live',
            GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID ?? '',
            GITHUB_OWNER_ID: process.env.GITHUB_OWNER_ID ?? '',
            LIVE_HOST: process.env.LIVE_HOST ?? '',
            SEARCH_ENABLED: mock || process.env.SEARCH_ENABLED === 'true' ? 'true' : 'false',
          }
        },
      }),
    ],
    server: { host: '127.0.0.1' },
  }
})
