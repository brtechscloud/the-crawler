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
        persistState: { path: mock ? '.wrangler/state-mock' : '.wrangler/state-live' },
        config(config) {
          if (mock) {
            delete config.ai
            delete config.browser
          }
          config.vars = {
            ...config.vars,
            MODE: mock ? 'mock' : 'live',
            ACCESS_TEAM: process.env.ACCESS_TEAM ?? '',
            ACCESS_AUD: process.env.ACCESS_AUD ?? '',
            LIVE_HOST: process.env.LIVE_HOST ?? '',
            SEARCH_ENABLED: process.env.SEARCH_ENABLED === 'true' ? 'true' : 'false',
          }
        },
      }),
    ],
    server: { host: '127.0.0.1' },
  }
})
