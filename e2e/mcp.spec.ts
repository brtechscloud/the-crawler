import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { expect, test } from '@playwright/test'

test('a scoped MCP key can create a paused job exactly once, then be revoked', async ({
  page,
  request,
  baseURL,
}) => {
  const url = new URL('/mcp', baseURL)
  expect((await request.post(url.href)).status()).toBe(401)
  await page.goto('/live')
  await page.getByRole('button', { name: 'Settings' }).click()
  const access = page.getByRole('group', { name: 'Codex' })
  await access.getByText('Set up Codex in three steps').click()
  await expect(access.locator('code')).toHaveText(
    `codex mcp add crawler --url ${url.href} --bearer-token-env-var CRAWLER_CODEX_TOKEN`,
  )
  await expect(access.locator('blockquote')).toContainText('Biciclete București')
  await access.getByRole('button', { name: 'Create key' }).click()
  const token = await access.getByLabel('Access key for Codex').inputValue()
  await access.getByRole('button', { name: 'Done' }).click()
  const headers = { Authorization: 'Bearer ' + token }
  const client = new Client({ name: 'local-check', version: '1' })
  try {
    await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers } }))
    const tools = await client.listTools()
    expect(tools.tools.map((tool) => tool.name).sort()).toEqual([
      'create_job',
      'list_jobs',
      'preview_job',
    ])
    const args = { name: 'Biciclete', topic: 'biciclete de oraș', language: 'ro', intervalMinutes: 360 }
    const call = (name: string) => client.callTool({ name, arguments: args })
    expect((await call('preview_job')).structuredContent).toMatchObject({
      ready: true,
      job: { enabled: false },
    })
    const summary = { id: expect.any(String), name: args.name, intervalMinutes: 360 }
    expect((await call('create_job')).structuredContent).toEqual({
      ...summary,
      created: true,
      enabled: false,
    })
    await page.getByRole('button', { name: 'Jobs', exact: true }).click()
    const schedule = page.getByRole('switch', { name: args.name })
    await expect(schedule).not.toBeChecked()
    await schedule.click()
    await expect(schedule).toBeChecked()
    expect((await call('create_job')).structuredContent).toEqual({
      ...summary,
      created: false,
      enabled: true,
    })
    const list = await client.callTool({ name: 'list_jobs', arguments: {} })
    expect(list.structuredContent).toEqual({
      jobs: expect.arrayContaining([{ ...summary, enabled: true }]),
    })
    await page.getByRole('button', { name: 'Settings' }).click()
    page.once('dialog', (dialog) => dialog.accept())
    await access.getByRole('button', { name: 'Revoke' }).click()
    await expect(access.getByText('Create key')).toBeVisible()
    expect((await request.post(url.href, { headers })).status()).toBe(401)
  } finally {
    await client.close()
  }
})
