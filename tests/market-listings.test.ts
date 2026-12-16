import { expect, it } from 'vitest'
import { newJob } from '../src/shared/model'
import { marketplaceUrls } from '../src/shared/marketplaces'
import { listingCandidates } from '../src/worker/market-listings'
import type { Card } from '../src/worker/market-cards'

const card: Card = {
  title: 'Bicicletă de oraș, roți 28 inch',
  url: 'https://www.olx.ro/d/oferta/exemplu.html',
  price: '1 500 leiPrețul e negociabil',
  place: 'București, Sectorul 4',
  date: 'Azi la 07:31',
  condition: 'Utilizat',
  description: '',
}

it('keeps only matching bikes, with local dates and explicit measurements', () => {
  const job = { ...newJob('ro'), topic: 'biciclete de oraș București' }
  job.fields.find((f) => f.key === 'price')!.format = 'RON'
  const [target] = marketplaceUrls('biciclete de oras', 'București', ['olx'])
  const items = listingCandidates(
    job,
    target,
    [
      card,
      { ...card, title: 'Cadru bicicletă de oraș' },
      { ...card, place: 'Brașov' },
      { ...card, title: 'Bicicletă fitness' },
      { ...card, title: 'Bicicletă urbană cadru M', date: 'Reactualizat azi la 07:31', price: '240 €' },
    ],
    Date.parse('2026-07-07T21:15:00Z'),
  )
  expect(items).toHaveLength(2)
  expect(items[0].values).toMatchObject({
    price: 1500,
    frame_size: null,
    published_at: '2026-07-08T07:31:00+03:00',
  })
  expect(items[1].values).toMatchObject({ price: null, frame_size: 'M', published_at: null })
})

it('rejects new products, other models, computers and GPU parts from used GPU listings', () => {
  const job = { ...newJob('en'), topic: 'Used RTX 3090 graphics cards Prahova' }
  const [target] = marketplaceUrls('RTX 3090', 'Prahova', ['olx'])
  const gpu = { ...card, title: 'RTX 3090 24GB', place: 'Ploiești', date: '28 noiembrie 2026' }
  const items = listingCandidates(job, target, [
    gpu,
    { ...gpu, title: 'RTX 3090 PC' },
    { ...gpu, title: 'Set ventilatoare RTX 3090' },
    { ...gpu, title: 'RTX 3080' },
    { ...gpu, condition: 'Nou' },
  ])
  expect(items).toHaveLength(1)
  expect(items[0].values).toMatchObject({ condition: 'Used', vram: '24GB', published_at: '2026-11-28' })
})
