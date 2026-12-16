import { expect, test, type Page } from '@playwright/test'

declare global {
  interface Window {
    voiceTest: {
      checks: unknown[]
      starts: string[]
      aborts: number
      installs: number
      words: string
      deny: boolean
      installed?: string
    }
  }
}

async function mockSpeech(page: Page, support = 'available') {
  await page.addInitScript((status) => {
    const calls: Window['voiceTest'] = {
      checks: [],
      starts: [],
      aborts: 0,
      installs: 0,
      words: '',
      deny: false,
    }
    window.voiceTest = calls
    class Recognition {
      static async available(options: { langs: string[] }) {
        calls.checks.push(options)
        if (status === 'blocked') throw new Error('Blocked')
        if (calls.installed === options.langs[0]) return 'available'
        return status
      }
      static install() {
        calls.installs++
      }
      lang = ''
      processLocally = false
      onerror!: (event: { error: string }) => void
      onresult!: (event: unknown) => void
      onend!: () => void
      start() {
        calls.starts.push(this.processLocally ? this.lang : 'remote')
        if (calls.deny) this.onerror({ error: 'not-allowed' })
      }
      stop() {
        const final = { isFinal: true, 0: { transcript: calls.words } }
        this.onresult({ results: [final, { isFinal: false, 0: { transcript: 'interim' } }] })
        this.onend()
      }
      abort() {
        calls.aborts++
        // A late browser event must not overwrite edits or the next field.
        this.stop()
      }
    }
    Object.defineProperties(window, {
      SpeechRecognition: {
        value: status === 'legacy' || status === 'downloadable' ? class {} : Recognition,
      },
      webkitSpeechRecognition: { value: status === 'downloadable' ? Recognition : undefined },
    })
  }, support)
}

async function dictate(page: Page, label: string, text: string) {
  const field = page.locator('.text-entry').filter({ has: page.getByLabel(label, { exact: true }) })
  await field.getByRole('button', { name: 'Dictate on this device' }).click()
  await page.evaluate((words) => {
    window.voiceTest.words = words
  }, text)
  await field.getByRole('button', { name: 'Stop dictation' }).click()
}

test('local dictation edits a selection without submitting, then invalidates stale previews', async ({
  page,
}) => {
  await mockSpeech(page)
  await page.goto('/live')
  const prompt = page.getByRole('textbox', { name: 'What do you want to track?' })
  const start = page.getByRole('button', { name: 'Dictate on this device' })
  await expect(start).toBeVisible()
  expect(await page.evaluate(() => window.voiceTest)).toMatchObject({
    checks: [{ langs: ['en-US'], processLocally: true }],
    starts: [],
    installs: 0,
  })
  await prompt.fill('Used bicycles under $500')
  await prompt.evaluate((element: HTMLInputElement) => element.setSelectionRange(5, 13))
  await dictate(page, 'What do you want to track?', 'cameras')
  await expect(prompt).toHaveValue('Used cameras under $500')
  await expect(page.locator('.prompt-preview')).toHaveCount(0)
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(page.locator('.prompt-preview')).toBeVisible()
  await prompt.press('End')
  await dictate(page, 'What do you want to track?', 'every 2 hours')
  await expect(prompt).toHaveValue('Used cameras under $500 every 2 hours')
  await expect(page.locator('.prompt-preview')).toHaveCount(0)
  expect(await page.evaluate(() => window.voiceTest.starts)).toEqual(['en-US', 'en-US'])
})

test('editor and search use dictation only for human-readable text', async ({ page }) => {
  await mockSpeech(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Jobs', exact: true }).click()
  await dictate(page, 'Search jobs', 'testing')
  await expect(page.getByRole('searchbox')).toHaveValue('testing')
  await page.getByRole('button', { name: 'New job' }).click()
  await dictate(page, 'Job name', 'My search')
  await dictate(page, 'Search topic', 'Books')
  await dictate(page, 'Extraction instructions', 'Only paperbacks')
  await expect(page.getByLabel('Job name')).toHaveValue('My search')
  await expect(page.getByLabel('Extraction instructions')).toHaveValue('Only paperbacks')
  const mics = page.getByRole('button', { name: 'Dictate on this device' })
  await page.getByRole('button', { name: 'Sources & filters' }).click()
  await expect(mics).toHaveCount(0)
  await page.getByRole('button', { name: 'Add filter' }).click()
  await dictate(page, 'Value', 'fiction')
  await expect(page.getByLabel('Value')).toHaveValue('fiction')
  for (const key of ['price', 'url']) {
    await page.getByLabel('Filter field').selectOption(key)
    await expect(mics).toHaveCount(0)
  }
  await page.getByRole('button', { name: 'Fields & templates' }).click()
  await page.getByRole('button', { name: 'Add field' }).click()
  await expect(mics).toHaveCount(3)
  await dictate(page, 'Field label', 'First edition')
  await expect(page.getByLabel('Template key')).toHaveValue('first_edition')
  await dictate(page, 'Extraction hint', 'Check the cover')
  await page.getByLabel('Result template').fill('')
  await dictate(page, 'Result template', 'Available')
  await expect(page.locator('.je-preview')).toContainText('Available')
  await page.getByRole('button', { name: 'Schedule', exact: false }).first().click()
  await expect(mics).toHaveCount(0)
  await page.getByRole('button', { name: 'Results', exact: true }).click()
  await dictate(page, 'Search results', 'bicycles')
  await expect(page.getByRole('searchbox')).toHaveValue('bicycles')
})

test('mobile Romanian controls recover from permission denial and discard cancelled speech', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await mockSpeech(page)
  await page.goto('/')
  await page.getByLabel('Interface language').selectOption('ro')
  const prompt = page.getByRole('textbox', { name: 'Ce vrei să urmărești?' })
  const start = page.getByRole('button', { name: 'Dictează pe acest dispozitiv' })
  await page.evaluate(() => {
    window.voiceTest.deny = true
  })
  await start.click()
  await expect(page.getByRole('alert')).toContainText('Accesul la microfon a fost refuzat')
  await page.getByText('Opțiuni de dictare').click()
  await expect(page.getByRole('button', { name: 'Verifică din nou' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await prompt.fill('Chirii')
  await page.evaluate(() => {
    window.voiceTest.deny = false
    window.voiceTest.words = 'în Iași'
  })
  await start.click()
  await expect(page.getByText('Ascult pe acest dispozitiv…')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(prompt).toHaveValue('Chirii')
  await start.click()
  await page.getByRole('button', { name: 'Oprește dictarea' }).click()
  await expect(prompt).toHaveValue('Chirii în Iași')
  await start.click()
  await prompt.fill('Scris de mână')
  await expect(start).toBeVisible()
  await expect(prompt).toHaveValue('Scris de mână')
  expect(await page.evaluate(() => window.voiceTest)).toMatchObject({
    starts: ['ro-RO', 'ro-RO', 'ro-RO', 'ro-RO'],
    installs: 0,
    aborts: 3,
  })
})

for (const status of ['legacy', 'downloadable', 'blocked']) {
  test('typing stays available without local support (' + status + ')', async ({ page }) => {
    await mockSpeech(page, status)
    await page.goto('/')
    await page.getByRole('textbox', { name: 'What do you want to track?' }).fill('Bikes')
    await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Dictate on this device' })).toHaveCount(0)
    await page.getByText('Dictation options').click()
    await expect(page.locator('.dictation-help')).toContainText('audio')
    if (status === 'downloadable') {
      await expect(page.locator('.dictation-help')).toContainText('English speech pack')
      await page.evaluate(() => {
        window.voiceTest.installed = 'en-GB'
      })
      await page.getByRole('button', { name: 'Check again' }).click()
      await expect(page.getByRole('button', { name: 'Dictate on this device' })).toBeVisible()
      await expect(page.getByRole('textbox', { name: 'What do you want to track?' })).toHaveValue(
        'Bikes',
      )
    }
    expect(await page.evaluate(() => window.voiceTest)).toMatchObject({ starts: [], installs: 0 })
  })
}
