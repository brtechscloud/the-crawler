import { test, expect } from '@playwright/test'

test('mobile demo stays offline and switches language without losing results', async ({ page }) => {
  const privateRequests: string[] = []
  page.on('websocket', (ws) => {
    if (ws.url().includes('/agents/')) privateRequests.push(ws.url())
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Run now' }).first().click()
  await expect(page.locator('.job-status').first()).toContainText('Running')
  await expect(page.locator('.summary')).toContainText('1 new')
  await page.getByRole('combobox', { name: 'Interface language' }).selectOption('ro')
  await page.reload()
  await page.getByRole('button', { name: 'Rezultate', exact: true }).click()
  await expect(page.locator('.results-group')).toHaveCount(3)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  expect(privateRequests).toEqual([])
})

test('the local SQLite agent broadcasts a manual crawl and keeps its history', async ({
  page,
  context,
}) => {
  const another = await context.newPage()
  const name = 'Scheduled example ' + Date.now()
  await Promise.all([page.goto('/live'), another.goto('/live')])
  await page.getByRole('button', { name: 'New job' }).click()
  await page.getByLabel('Job name').fill(name)
  await page.getByLabel('Search topic').fill('Learning resources')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText('Search is simulated.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Save job' }).click()
  const job = page.locator('.job-row').filter({ hasText: name })
  const other = another.locator('.job-row').filter({ hasText: name })
  await expect(other).toBeVisible()
  await job.getByRole('button', { name: 'Run now' }).click()
  await expect(other).toContainText('Completed')
  await another.reload()
  await other.locator('.job-status').click()
  await expect(another.locator('.run-toggle').first()).toContainText(name)
  await another.locator('.run-toggle').first().click()
  await expect(another.locator('.run-item')).toHaveCount(3)
  await job.locator('summary').click()
  page.once('dialog', (dialog) => dialog.accept())
  await job.getByRole('button', { name: 'Archive', exact: true }).click()
  await expect(job).toHaveCount(0)
})
