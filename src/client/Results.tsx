import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown from 'react-markdown'
import { ArrowDown, ArrowUp, ChevronRight, Download, ExternalLink, Search, X } from 'lucide-react'
import { matches, publicUrl } from '../shared/model'
import { exportData, formatValue, renderTemplate } from '../shared/output'
import type { Candidate, Filter, Job, Listing, Locale, Snapshot } from '../shared/types'
import { FilterEditor } from './JobEditor'
import './results.css'

function safeLink(href?: string) {
  try {
    return href && publicUrl(href)
  } catch {
    return undefined
  }
}

interface DetailsProps {
  job: Job
  item: Candidate
  demo: boolean
  onClose: () => void
}

export function ListingDetails({ job, item, demo, onClose }: DetailsProps) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language.startsWith('ro') ? 'ro' : 'en'
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const template = renderTemplate(job, item.values, lang)
  const source = !demo && safeLink(item.url)
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])

  return (
    <dialog ref={dialog} className="listing-dialog" aria-labelledby={heading} onCancel={onClose}>
      <header>
        <h2 id={heading}>{job.name}</h2>
        <button className="btn icon" onClick={onClose} aria-label={t('items.close')}>
          <X size={17} />
        </button>
      </header>
      {template && (
        <div className="listing-content">
          {job.templateType === 'text' ? (
            <p>{template}</p>
          ) : (
            <Markdown
              skipHtml
              disallowedElements={['img']}
              components={{
                a: ({ href, children }) => {
                  const dest = !demo && safeLink(href)
                  return dest ? (
                    <a href={dest} target="_blank" rel="noopener noreferrer">
                      {children}
                    </a>
                  ) : (
                    <span>{children}</span>
                  )
                },
              }}
            >
              {template}
            </Markdown>
          )}
        </div>
      )}
      <details open={!template}>
        <summary>{t('items.fields')}</summary>
        <dl>
          {job.fields.map((field) => (
            <div key={field.key}>
              <dt>{field.label}</dt>
              <dd>{formatValue(field, item.values[field.key], lang) || '—'}</dd>
            </div>
          ))}
        </dl>
      </details>
      {demo && <p className="muted">{t('items.sample')}</p>}
      {source && (
        <a className="btn primary" href={source} target="_blank" rel="noopener noreferrer">
          {t('items.source')} <ExternalLink size={15} />
        </a>
      )}
    </dialog>
  )
}

function download(job: Job, rows: Listing[], type: 'csv' | 'json', lang: Locale) {
  const mime = type === 'csv' ? 'text/csv' : 'application/json'
  const file = new Blob([exportData(job, rows, type, lang)], { type: mime + ';charset=utf-8' })
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(file)
  anchor.download = job.name.replace(/[^\p{L}\p{N}_-]+/gu, '-') + '.' + type
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000)
}

function Group({ job, rows, demo }: { job: Job; rows: Listing[]; demo: boolean }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language.startsWith('ro') ? 'ro' : 'en'
  const [sort, setSort] = useState({ key: '', desc: true })
  const [limit, setLimit] = useState(20)
  const [selected, setSelected] = useState<Listing>()
  const fields = job.fields.filter((field) => field.visible)
  const columns = [...fields, { key: '', label: t('items.found') }]
  const collator = new Intl.Collator(lang, { numeric: true, sensitivity: 'base' })
  const timestamp = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' })
  const sorted = rows.toSorted((a, b) => {
    const left = sort.key ? a.values[sort.key] : a.firstSeen
    const right = sort.key ? b.values[sort.key] : b.firstSeen
    if (left == null || right == null) return Number(left == null) - Number(right == null)
    const diff =
      typeof left === 'number' && typeof right === 'number'
        ? left - right
        : collator.compare(String(left), String(right))
    return sort.desc ? -diff : diff
  })

  return (
    <section className="results-group">
      <header>
        <h2>
          {job.name} <span className="muted">{rows.length}</span>
        </h2>
        {fields.length > 0 && (
          <div>
            {(['csv', 'json'] as const).map((type) => (
              <button
                key={type}
                className="btn"
                title={t('items.download', { name: job.name, format: type.toUpperCase() })}
                onClick={() => download(job, sorted, type, lang)}
              >
                <Download size={14} />
                {type.toUpperCase()}
              </button>
            ))}
          </div>
        )}
      </header>
      <div className="results-scroll">
        <table aria-label={job.name}>
          <thead>
            <tr>
              {columns.map(({ key, label }) => (
                <th
                  key={key}
                  scope="col"
                  aria-sort={sort.key !== key ? undefined : sort.desc ? 'descending' : 'ascending'}
                >
                  <button onClick={() => setSort({ key, desc: sort.key === key ? !sort.desc : !key })}>
                    {label}
                    {sort.key === key && (sort.desc ? <ArrowDown size={14} /> : <ArrowUp size={14} />)}
                  </button>
                </th>
              ))}
              <th aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, limit).map((row) => (
              <tr key={row.id} onClick={() => setSelected(row)}>
                {fields.map((field) => {
                  const text = formatValue(field, row.values[field.key], lang)
                  return (
                    <td
                      key={field.key}
                      data-key={field.key}
                      data-type={field.type}
                      data-label={field.label}
                      title={text}
                    >
                      <span>
                        {field.type === 'url' ? URL.parse(text)?.hostname || '—' : text || '—'}
                      </span>
                    </td>
                  )
                })}
                <td
                  className="muted"
                  data-label={t('items.found')}
                  title={new Date(row.firstSeen).toLocaleString(lang)}
                >
                  {timestamp.format(row.firstSeen)}
                </td>
                <td>
                  <button
                    aria-label={t('items.details', { title: row.values.title })}
                    aria-haspopup="dialog"
                  >
                    <ChevronRight size={17} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sorted.length > limit && (
        <button className="btn" onClick={() => setLimit(limit + 20)}>
          {t('items.more')}
        </button>
      )}
      {selected && (
        <ListingDetails job={job} item={selected} demo={demo} onClose={() => setSelected(undefined)} />
      )}
    </section>
  )
}

function searchable(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}

export function Results({
  data,
  jobId,
  onJob,
}: {
  data: Snapshot
  jobId: string
  onJob: (id: string) => void
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filter[]>([])
  const selected = data.jobs.find((job) => job.id === jobId)
  const active = data.jobs.filter((job) => !job.archived)
  const archived = data.jobs.filter((job) => job.archived)
  const term = searchable(query.trim())
  const rules = filters.filter((filter) => filter.value.trim())
  const groups = (selected ? [selected] : active)
    .map((job) => ({
      job,
      rows: data.listings.filter(
        (row) =>
          row.jobId === job.id &&
          (!term || searchable(Object.values(row.values).join(' ')).includes(term)) &&
          (!selected || matches(row.values, rules, job.fields)),
      ),
    }))
    .filter((group) => group.rows.length)
  const option = (job: Job) => (
    <option key={job.id} value={job.id}>
      {job.name}
    </option>
  )

  return (
    <div className="results-view">
      <div className="results-tools">
        <label>
          <Search size={16} />
          <input
            type="search"
            aria-label={t('items.search')}
            placeholder={t('items.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label={t('items.job')}
          value={selected?.id ?? ''}
          onChange={(e) => {
            setFilters([])
            onJob(e.target.value)
          }}
        >
          <option value="">{t('items.active')}</option>
          {active.map(option)}
          {archived.length > 0 && (
            <optgroup label={t('items.archived')}>{archived.map(option)}</optgroup>
          )}
        </select>
        {(query || filters.length > 0) && (
          <button
            className="btn"
            onClick={() => {
              setFilters([])
              setQuery('')
            }}
          >
            {t('items.clear')}
          </button>
        )}
      </div>
      {selected && <FilterEditor fields={selected.fields} filters={filters} onChange={setFilters} />}
      {groups.map(({ job, rows }) => (
        <Group key={job.id} job={job} rows={rows} demo={data.mode !== 'live'} />
      ))}
      {!groups.length && (
        <p className="muted" role="status">
          {t(term || rules.length ? 'items.noMatches' : 'items.empty')}
        </p>
      )}
    </div>
  )
}
