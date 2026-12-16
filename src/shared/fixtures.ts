import { newJob } from './model'
import type { Candidate, CrawlResult, Field, Job, Value } from './types'

// These fictional catalogues are shared by the public demo and offline agent.
// The host and item number give each listing a stable identity across runs.
type Row = [title: string, price: number, summary: string, first: string, second: Value]
interface Catalogue {
  host: string
  name: string
  topic: string
  instructions: string
  fields: [Field, Field]
  rows: Row[]
  priceStep: number
  intervalMinutes: number
  enabled: boolean
}

function field(
  key: string,
  label: string,
  type: Field['type'] = 'text',
  format = '',
  options: string[] = [],
): Field {
  return { key, label, type, format, options, hint: '', required: false, visible: true }
}

const catalogues: Catalogue[] = [
  {
    host: 'homes.example.com',
    name: 'Bucharest apartments',
    topic: 'Apartments for rent in Bucharest',
    instructions: 'Find long-term rentals. Record the monthly rent in euros and usable area.',
    fields: [field('district', 'District'), field('surface', 'Area', 'number', 'm²')],
    priceStep: -10,
    intervalMinutes: 720,
    enabled: true,
    rows: [
      [
        'Garden flat near the Botanical Garden',
        690,
        'Ground floor, quiet courtyard and a separate kitchen. Five minutes to the metro.',
        'Cotroceni',
        58,
      ],
      [
        'Two-bedroom apartment by Tineretului Park',
        790,
        'Furnished apartment overlooking the park, with underground parking included.',
        'Tineretului',
        74,
      ],
      [
        'Sunny studio close to the university',
        420,
        'Top-floor studio with south-facing windows and a compact work area.',
        'Universitate',
        32,
      ],
      [
        'One-bedroom apartment on Bulevardul Decebal',
        575,
        'Renovated kitchen, walk-in wardrobe and a covered balcony.',
        'Decebal',
        49,
      ],
      [
        'Courtyard apartment in an interwar villa',
        860,
        'Two bedrooms, original parquet and shared access to a walled garden.',
        'Dorobanți',
        81,
      ],
      [
        'Split-level loft by the river',
        640,
        'Double-height living space with a mezzanine bedroom and bike storage.',
        'Grozăvești',
        61,
      ],
      [
        'Furnished studio near the metro',
        395,
        'Compact studio on a side street with central heating and new appliances.',
        'Dristor',
        31,
      ],
      [
        'Two rooms with a terrace near Cișmigiu',
        730,
        'West-facing terrace, oak floors and a short walk to the gardens.',
        'Cișmigiu',
        56,
      ],
      [
        'Quiet two-bedroom near the lake',
        840,
        'Partly furnished home with two bathrooms and a private parking space.',
        'Floreasca',
        76,
      ],
      [
        'Compact apartment by the market',
        510,
        'Recently renovated, with a bright kitchen and a separate sleeping area.',
        'Obor',
        45,
      ],
    ],
  },
  {
    host: 'keys.example.com',
    name: 'Mechanical keyboards',
    topic: 'Hot-swappable mechanical keyboards',
    instructions: 'Include complete boards only. Identify the installed switches and layout.',
    fields: [
      field('switch_type', 'Switches', 'enum', '', ['Linear', 'Tactile', 'Clicky']),
      field('layout', 'Layout'),
    ],
    priceStep: -3,
    intervalMinutes: 360,
    enabled: false,
    rows: [
      [
        'Pine 65 · Frost white',
        89,
        'Wired board with a flexible plate, white backlight and PBT keycaps.',
        'Linear',
        '65%',
      ],
      [
        'Harbor 87 · Carbon',
        145,
        'Aluminium case with a detachable cable and a padded carrying sleeve.',
        'Tactile',
        'TKL',
      ],
      [
        'Tide 96 · Sand',
        119,
        'Compact number pad, wireless receiver and a matching wrist rest.',
        'Linear',
        '96%',
      ],
      [
        'Birch Mini · Moss',
        74,
        'Travel board with high-profile keycaps and programmable layers.',
        'Clicky',
        '60%',
      ],
      [
        'Atlas 75 Pro · Midnight',
        159,
        'Tri-mode board with a rotary encoder, gasket mount and a brass weight.',
        'Tactile',
        '75%',
      ],
      [
        'Fjord 68 · Glacier',
        99,
        'Translucent case with silent factory-lubricated switches.',
        'Linear',
        '65%',
      ],
      [
        'Tern 84 · Slate',
        115,
        'Low-profile design with double-shot keycaps and a USB hub.',
        'Tactile',
        '75%',
      ],
    ],
  },
  {
    host: 'jobs.example.com',
    name: 'Remote engineering roles',
    topic: 'Remote engineering jobs in Europe',
    instructions: 'Find remote software roles with advertised annual compensation in euros.',
    fields: [field('company', 'Company'), field('region', 'Hiring region')],
    priceStep: 1000,
    intervalMinutes: 960,
    enabled: true,
    rows: [
      [
        'Platform Engineer',
        88000,
        'Build a developer platform with Kubernetes and Go. Flexible working hours.',
        'Driftwood Labs',
        'EU',
      ],
      [
        'Senior Frontend Engineer',
        93000,
        'Lead the design system and accessibility work for a team building analytics tools.',
        'Paper Finch',
        'EMEA',
      ],
      [
        'Backend Engineer · TypeScript',
        78000,
        'Own APIs for a distributed billing service using Workers and Postgres.',
        'Cobalt Spring',
        'EU',
      ],
      [
        'Product Engineer',
        84000,
        'Work directly with designers and customers on collaborative editing tools.',
        'Studio Linden',
        'Europe',
      ],
      [
        'Infrastructure Engineer',
        101000,
        'Improve deployment pipelines and reliability for a geospatial data platform.',
        'Northline Maps',
        'EMEA',
      ],
      [
        'Full Stack Developer · React',
        75000,
        'Develop interactive scheduling tools with React, TypeScript and SQLite.',
        'Bright Circuit',
        'EU',
      ],
      [
        'Edge Runtime Engineer',
        98000,
        'Build a testing toolkit for serverless applications and publish open-source SDKs.',
        'Relay Grove',
        'Europe',
      ],
      [
        'Developer Experience Engineer',
        86500,
        'Design a public API, write samples and maintain a command-line client.',
        'Orbit Mill',
        'EMEA',
      ],
      [
        'Senior Data Engineer',
        97000,
        'Build event ingestion and an analytics layer for high-volume product telemetry.',
        'Cloudline Studio',
        'Europe',
      ],
    ],
  },
]

export function sampleJobs(now: number): Job[] {
  return catalogues.map(({ host, name, topic, instructions, fields, intervalMinutes, enabled }) => {
    const defaults = newJob('en')
    const core = defaults.fields.map((f) =>
      f.key === 'price'
        ? { ...f, format: 'EUR', label: host.startsWith('jobs.') ? 'Annual salary' : 'Price' }
        : f,
    )
    return {
      ...defaults,
      name,
      topic,
      instructions,
      intervalMinutes,
      enabled,
      fields: [...core, ...structuredClone(fields)],
      template: [
        '### {{title}}',
        '{{price}}',
        fields.map((f) => '{{' + f.key + '}}').join(' · '),
        '{{summary}}',
        '[View listing]({{url}})',
      ].join('\n\n'),
      templateType: 'markdown',
      urls: [`https://${host}/search?q={query}`],
      filters: [
        {
          key: 'price',
          op: host.startsWith('jobs.') ? 'gte' : 'lte',
          value: host.startsWith('jobs.') ? '70000' : host.startsWith('keys.') ? '180' : '900',
        },
      ],
      id: crypto.randomUUID(),
      createdAt: now - 7 * 86400000,
      archived: false,
      nextRun: null,
    }
  })
}

function sampleValue(field: Field, index: number, url: string): Value {
  switch (field.type) {
    case 'currency':
    case 'number':
      return 10 * (index + 1)
    case 'boolean':
      return index % 2 === 0
    case 'date':
      return new Date(Date.UTC(2026, 11, index + 1)).toISOString().slice(0, 10)
    case 'url':
      return url
    case 'enum':
      return field.options[index % field.options.length] ?? null
    default:
      return `${field.label} ${index + 1}`
  }
}

export function mockCrawl(job: Job, runNumber: number): CrawlResult {
  const catalogue = catalogues.find((c) => job.urls.some((url) => url.startsWith(`https://${c.host}/`)))
  const host = catalogue?.host ?? 'catalogue.example.com'
  const available = catalogue?.rows.length ?? 12
  // Pairs of identical crawls let users inspect deduplication. Every other
  // crawl introduces a new listing and revises one existing price.
  const round = Math.floor((runNumber - 1) / 2)
  const count = Math.min(available, 3 + round)
  const items = Array.from({ length: count }, (_, index): Candidate => {
    const row = catalogue?.rows[index]
    const url = `https://${host}/listings/${1000 + index}`
    const ro = job.language === 'ro'
    const topic = job.topic || job.name
    const revision = Math.ceil((round - index) / available) % 4
    const values: Candidate['values'] = {
      url,
      title: row?.[0] ?? `${topic} · ${ro ? 'Exemplul' : 'Sample'} ${index + 1}`,
      price: (row?.[1] ?? 50 + index * 25) + revision * (catalogue?.priceStep ?? 5),
      summary:
        row?.[2] ?? (ro ? `Rezultat demonstrativ pentru „${topic}”.` : `Sample result for “${topic}”.`),
    }
    for (const field of job.fields) {
      if (Object.hasOwn(values, field.key)) continue
      const position =
        catalogue?.fields.findIndex((f) => f.key === field.key && f.type === field.type) ?? -1
      const value = row && position >= 0 ? row[position + 3] : undefined
      values[field.key] =
        value !== undefined && (field.type !== 'enum' || field.options.includes(String(value)))
          ? value
          : sampleValue(field, index, url)
    }
    return { url, values }
  })
  return { items, pages: job.urls.length || 1, error: null }
}
