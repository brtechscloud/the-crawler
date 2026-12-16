import { expect, it } from 'vitest'
import { previewPrompt } from '../src/shared/prompt'
import { filterCandidates } from '../src/shared/model'

it('keeps the model number and explicit place when a proposal invents another city', async () => {
  const result = await previewPrompt('placi vide 3090 second hand prahova', 'en', true, {
    source: 'cloud',
    run: async () => ({
      name: 'Iași',
      topic: 'Plăci video',
      language: 'en',
      currency: '',
      instructions: '',
      fields: [],
      filters: [],
      intervalMinutes: 60,
    }),
  })
  expect(result).toMatchObject({
    source: 'rules',
    warnings: ['modelInvalid'],
    job: {
      name: 'Plăci video RTX 3090 second hand Prahova',
      language: 'ro',
      filters: [],
      urls: [
        'https://www.olx.ro/prahova-judet/q-rtx-3090/',
        'https://www.publi24.ro/anunturi/prahova/?q=rtx+3090',
      ],
    },
  })
  const budget = await previewPrompt('Plăci video sub 1500 lei în Prahova', 'ro', true)
  expect(budget.job.urls[0]).toBe('https://www.olx.ro/prahova-judet/q-placa-video/')
  expect(budget.job.filters[0].value).toBe('1500')
})

it('keeps controls after unsupported contact requests without passing them to inference or a job', async () => {
  const input =
    'Cele mai noi anunțuri cu plăci video 3090, filtrează cele mai recente 5 anunțuri în rezultat, să-mi întorci și numărul de telefon al vânzătorilor, rulează jobul urgent, apoi pentru următoarele 3 zile la aceeași oră, și trimite-mi informațiile pe email test@example.org să cauți pe OLX și pe Publi24 și alte 3 site-uri la alegere în română în tabel'
  let sent
  const result = await previewPrompt(input, 'en', true, {
    source: 'cloud',
    run: async (text) => {
      sent = text
      return null
    },
  })
  expect(sent).toBe('Cele mai noi anunțuri cu plăci video 3090')
  expect(JSON.stringify([sent, result.job])).not.toMatch(/telefon|example\.org|email/i)
  expect(result.warnings).toEqual(
    expect.arrayContaining([
      'sourceLimit',
      'phone',
      'email',
      'manualRun',
      'scheduleReview',
      'modelUnavailable',
    ]),
  )
  expect(result.job).toMatchObject({
    name: 'Plăci video RTX 3090',
    language: 'ro',
    intervalMinutes: 1440,
    scheduleRuns: 3,
    enabled: false,
    resultLimit: 5,
    newestFirst: true,
  })
  expect(result.job.urls).toHaveLength(2)
  await expect(previewPrompt('Biciclete '.repeat(130), 'ro', true)).rejects.toThrow('INVALID_JOB')
})

it('keeps a supplied URL and limits the most recent matching unique listings across pages', async () => {
  const { job } = await previewPrompt(
    'The latest 2 bikes in Bucharest under 1000 RON https://example.org/bikes',
    'en',
    true,
  )
  expect(job.urls).toEqual(['https://example.org/bikes'])
  const row = (id: number, day: string | null, price = 800) => ({
    url: 'https://example.org/' + id,
    values: { title: 'Bike ' + id, price, published_at: day },
  })
  const items = [
    row(1, null),
    row(2, '2026-01-03'),
    row(3, '2026-01-05', 1200),
    row(4, '2026-01-02'),
    row(2, '2026-01-03'),
  ]
  expect(filterCandidates(job, items).map((i) => i.url)).toEqual([items[1].url, items[3].url])
})
