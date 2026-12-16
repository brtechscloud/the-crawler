import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ArrowUpRight, ChevronRight } from 'lucide-react'
import type { Listing, Locale, Snapshot } from '../shared/types'
import { formatValue } from '../shared/output'
import { ListingDetails } from './Results'
import { SourceLink } from './SourceLink'
import { NextRun, PageHeader } from './Controls'
import { useTime } from './time'

interface OverviewProps {
  data: Snapshot
  open: (page: 'results' | 'history', id?: string) => void
}

export function Activity({ data, open }: OverviewProps) {
  const { t } = useTranslation()
  const { time, stamp } = useTime()
  const recent = data.runs.slice(0, 5).reverse()
  const [selected, setSelected] = useState('')
  const current = recent.find((r) => r.id === selected) ?? recent.at(-1)
  const subject = data.jobs.find((j) => j.id === current?.jobId)
  const running = recent.some((r) => r.status === 'queued' || r.status === 'running')
  return (
    <PageHeader title={t('activity')} scene={running ? 'running' : current ? 'overview' : 'empty'}>
      {current ? (
        <>
          <div className="trace" role="group" aria-label={t('history')}>
            {recent.map((run) => (
              <button
                key={run.id}
                title={stamp(run.startedAt)}
                aria-pressed={run.id === current.id}
                onClick={() => setSelected(run.id)}
              >
                <time>{time(run.startedAt)}</time>
                <i />
              </button>
            ))}
          </div>
          <button className="summary" aria-live="polite" onClick={() => open('history', current.jobId)}>
            <strong>{subject?.name}</strong>
            <span>
              {current.status === 'success'
                ? t('stat', { count: current.added }) + ' · ' + t('changes', { count: current.updated })
                : t('status.' + current.status)}
            </span>
            <ArrowUpRight size={15} />
          </button>
        </>
      ) : (
        <p className="muted">{t(data.jobs.length ? 'runs.none' : 'empty')}</p>
      )}
      <NextRun jobs={data.jobs} />
    </PageHeader>
  )
}

export function Findings({ data, open }: OverviewProps) {
  const { t, i18n } = useTranslation()
  const { stamp } = useTime()
  const [selected, setSelected] = useState<Listing>()
  const jobs = new Map(data.jobs.filter((j) => !j.archived).map((job) => [job.id, job]))
  const rows = data.listings.filter((item) => jobs.has(item.jobId)).slice(0, 4)
  const current = selected && jobs.get(selected.jobId)
  return (
    <section className="findings">
      <div className="section-title">
        <h2>{t('recent')}</h2>
        <button className="link" onClick={() => open('results')}>
          {t('allResults')}
          <ArrowRight size={15} />
        </button>
      </div>
      {!rows.length && <p className="muted">{t('noItems')}</p>}
      {rows.map((item) => {
        const job = jobs.get(item.jobId)!
        const price = job.fields.find((f) => f.key === 'price' && f.visible)
        return (
          <article key={item.id} className="finding">
            <span>
              <strong>
                <SourceLink url={data.mode === 'live' ? item.url : undefined}>
                  {item.values.title}
                </SourceLink>
              </strong>
              <small>{job.name}</small>
            </span>
            <span>{price && formatValue(price, item.values.price, i18n.language as Locale)}</span>
            <time dateTime={new Date(item.firstSeen).toISOString()}>{stamp(item.firstSeen)}</time>
            <button
              className="finding-details"
              aria-label={t('items.details', { title: item.values.title })}
              aria-haspopup="dialog"
              onClick={() => setSelected(item)}
            >
              <ChevronRight size={16} />
            </button>
          </article>
        )
      })}
      {selected && current && (
        <ListingDetails
          job={current}
          item={selected}
          demo={data.mode !== 'live'}
          onClose={() => setSelected(undefined)}
        />
      )}
    </section>
  )
}
