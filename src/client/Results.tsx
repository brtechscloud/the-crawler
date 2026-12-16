import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TemplateMarkdown, safeLink } from './TemplateMarkdown'
import { ArrowDown, ArrowUp, ChevronRight, Download, ExternalLink, List, Table2, X } from 'lucide-react'
import { ListingField, SourceLink } from './SourceLink'
import { matches, publishedTime } from '../shared/model'
import { exportData, formatValue, renderTemplate } from '../shared/output'
import type { Candidate, Filter, Job, Listing, Locale, Snapshot } from '../shared/types'
import { Modal, SearchInput } from './Controls'
import { useTime } from './time'
import { FilterEditor } from './FilterEditor'
import './results.css'

interface DetailsProps {
  job: Job
  item: Candidate
  demo: boolean
  onClose: () => void
}

export function ListingDetails({ job, item, demo, onClose }: DetailsProps) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language.startsWith('ro') ? 'ro' : 'en'
  const heading = useId()
  const template = renderTemplate(job, item.values, lang)
  const source = !demo && safeLink(item.url)

  return (
    <Modal className="listing-dialog" aria-labelledby={heading} onCancel={onClose}>
      <header>
        <h2 id={heading}>{job.name}</h2>
        <button
          className="btn icon"
          onClick={onClose}
          title={t('items.close')}
          aria-label={t('items.close')}
        >
          <X size={17} />
        </button>
      </header>
      {template && (
        <div className="listing-content">
          {job.templateType === 'text' ? (
            <p>{template}</p>
          ) : (
            <TemplateMarkdown links={!demo}>{template}</TemplateMarkdown>
          )}
        </div>
      )}
      <details open={!template}>
        <summary>{t('items.fields')}</summary>
        <dl>
          {job.fields.map((field) => (
            <div key={field.key}>
              <dt>{field.label}</dt>
              <dd>
                <ListingField
                  field={field}
                  text={formatValue(field, item.values[field.key], lang)}
                  source={demo ? undefined : item.url}
                />
              </dd>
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
    </Modal>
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

function ResultRow({
  job,
  row,
  lang,
  demo,
  onOpen,
}: {
  job: Job
  row: Listing
  lang: Locale
  demo: boolean
  onOpen: () => void
}) {
  const { t } = useTranslation()
  const { stamp } = useTime()
  const value = (key: string) => {
    const field = job.fields.find((f) => f.key === key && f.visible)
    return field ? formatValue(field, row.values[key], lang) : ''
  }
  const title = value('title') || job.name
  const summary = value('summary')
  const published = value('published_at')
  const host = URL.parse(value('url'))?.hostname
  const source = demo ? undefined : safeLink(row.url)
  const date = new Date(row.firstSeen)
  const today = date.toDateString() === new Date().toDateString()
  return (
    <li className="result-row">
      <div className="result-open">
        <span>
          <strong>
            <SourceLink url={source}>{title}</SourceLink>
          </strong>
          {summary && <span className="result-summary">{summary}</span>}
          {(host || published) && (
            <small>
              {host && <SourceLink url={source}>{host}</SourceLink>}
              {host && published && ' · '}
              {published && t('items.published', { date: published })}
            </small>
          )}
        </span>
        <span className="result-price">{value('price')}</span>
        <time dateTime={date.toISOString()} title={date.toLocaleString(lang)}>
          {today && <span>{t('items.today')}</span>}
          {stamp(row.firstSeen)}
        </time>
        <button aria-haspopup="dialog" aria-label={t('items.details', { title })} onClick={onOpen}>
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>
      {source && host && (
        <a
          className="btn icon"
          href={source}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('items.source') + ' · ' + title}
          title={t('items.source')}
        >
          <ExternalLink size={17} />
        </a>
      )}
    </li>
  )
}

function Group({ job, rows, demo }: { job: Job; rows: Listing[]; demo: boolean }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language.startsWith('ro') ? 'ro' : 'en'
  const fields = job.fields.filter((field) => field.visible)
  const dateKey = job.newestFirst && fields.some((f) => f.key === 'published_at') ? 'published_at' : ''
  const [sort, setSort] = useState({ key: dateKey, desc: true })
  const [limit, setLimit] = useState(20)
  const [selected, setSelected] = useState<Listing>()
  const [table, setTable] = useState(false)
  const canRead = fields.some((f) => f.key === 'title')
  const reading = canRead && !table
  const showPrice = fields.some((f) => f.key === 'price')
  const viewLabel = t(reading ? 'items.table' : 'items.list', { name: job.name })
  const columns = [...fields, { key: '', label: t('items.found') }]
  const collator = new Intl.Collator(lang, { numeric: true, sensitivity: 'base' })
  const timestamp = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' })
  const sorted = rows.toSorted((a, b) => {
    if (sort.key === 'published_at') {
      const diff = publishedTime(a) - publishedTime(b)
      return sort.desc ? -diff : diff
    }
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
            {reading && (
              <select
                aria-label={t('items.sort', { name: job.name })}
                value={sort.key === 'price' ? (sort.desc ? 'high' : 'low') : sort.desc ? 'new' : 'old'}
                onChange={(event) => {
                  const option = event.target.value
                  setSort({
                    key: option === 'low' || option === 'high' ? 'price' : dateKey,
                    desc: option === 'new' || option === 'high',
                  })
                }}
              >
                <option value="new">{t('items.newest')}</option>
                <option value="old">{t('items.oldest')}</option>
                {showPrice && (
                  <>
                    <option value="low">{t('items.lowPrice')}</option>
                    <option value="high">{t('items.highPrice')}</option>
                  </>
                )}
              </select>
            )}
            {canRead && (
              <button
                className="btn icon"
                title={viewLabel}
                aria-label={viewLabel}
                onClick={() => {
                  if (table && sort.key !== dateKey && sort.key !== 'price')
                    setSort({ key: dateKey, desc: true })
                  setTable(!table)
                }}
              >
                {reading ? <Table2 size={18} /> : <List size={18} />}
              </button>
            )}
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
      {reading ? (
        <ul className="reading-list">
          {sorted.slice(0, limit).map((row) => (
            <ResultRow
              key={row.id}
              job={job}
              row={row}
              lang={lang}
              demo={demo}
              onOpen={() => setSelected(row)}
            />
          ))}
        </ul>
      ) : (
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
                          <ListingField
                            field={field}
                            text={text}
                            source={demo ? undefined : row.url}
                            compact
                          />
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
      )}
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
  const [day, setDay] = useState('')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filter[]>([])
  const selected = data.jobs.find((job) => job.id === jobId)
  const active = data.jobs.filter((job) => !job.archived)
  const archived = data.jobs.filter((job) => job.archived)
  const term = searchable(query.trim())
  // Match a local calendar day, including 23- and 25-hour days.
  const date = new Date(day + 'T00:00:00')
  const start = date.getTime()
  const end = date.setDate(date.getDate() + 1)
  const rules = filters.filter((filter) => filter.value.trim())
  const groups = (selected ? [selected] : active)
    .map((job) => ({
      job,
      rows: data.listings.filter(
        (row) =>
          row.jobId === job.id &&
          (!day || (row.firstSeen >= start && row.firstSeen < end)) &&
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
        <SearchInput label={t('items.search')} value={query} onChange={setQuery} />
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
        <label className="result-date">
          {t('items.found')}
          <input type="date" value={day} onChange={(event) => setDay(event.target.value)} />
        </label>
        {(query || day || filters.length > 0) && (
          <button
            className="btn"
            onClick={() => {
              setFilters([])
              setQuery('')
              setDay('')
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
        <p className="empty muted" role="status">
          {t(day || term || rules.length ? 'items.noMatches' : 'items.empty')}
        </p>
      )}
    </div>
  )
}
