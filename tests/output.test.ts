import { expect, it } from 'vitest'
import { newJob } from '../src/shared/model'
import { exportData, renderTemplate } from '../src/shared/output'

it('escapes extracted markup and drops unsafe Markdown destinations', () => {
  const job = { ...newJob('en'), template: '{{title}} [Open]({{url}})' }
  const values = { title: '*{{price}}*', url: 'javascript:alert(1)' }
  expect(renderTemplate(job, values, 'en')).toBe('\\*{{price}}\\* [Open]')
})

it('keeps JSON types and neutralizes CSV formulas without leaking hidden fields', () => {
  const job = newJob('ro')
  for (const field of job.fields) field.visible = ['title', 'price'].includes(field.key)
  const url = 'https://example.com/'
  const values = { title: '=1+1', price: 1250.5, url }
  const rows = [{ id: 'a', jobId: 'b', firstSeen: 1, lastSeen: 2, url, values }]
  expect(JSON.parse(exportData(job, rows, 'json', 'ro'))).toEqual([{ title: '=1+1', price: 1250.5 }])
  const csv = exportData(job, rows, 'csv', 'ro')
  expect(csv).toContain('"\'=1+1","1.250,5"')
  expect(csv).not.toContain(url)
})
