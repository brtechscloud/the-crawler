import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 40_000,
  use: {
    baseURL: 'http://127.0.0.1:5183',
    locale: 'en-GB',
    // Use the full browser for Web Speech capability checks, including on Linux CI.
    channel: process.platform === 'win32' ? 'chrome' : 'chromium',
  },
  webServer: {
    command: 'npm run dev -- --mode e2e --port 5183 --strictPort',
    url: 'http://127.0.0.1:5183',
    reuseExistingServer: false,
  },
})
