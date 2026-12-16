import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 40_000,
  use: {
    baseURL: 'http://127.0.0.1:5183',
    locale: 'en-GB',
    channel: process.platform === 'win32' ? 'chrome' : undefined,
  },
  webServer: {
    command: 'npm run dev -- --port 5183 --strictPort',
    url: 'http://127.0.0.1:5183',
    reuseExistingServer: !process.env.CI,
  },
})
