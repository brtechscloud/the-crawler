import { useEffect, useState } from 'react'
import {
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Clock3,
  TriangleAlert,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { formatValue } from '../shared/output'
import type { Commands, RunDetails, Snapshot } from '../shared/types'
import { ListingField, SourceLink } from './SourceLink'
import './history.css'

const icons = {
  queued: Clock3,
  running: CircleDashed,
  success: CircleCheck,
  partial: TriangleAlert,
  failed: CircleAlert,
}
const metrics = ['pages', 'found', 'added', 'updated'] as const
const columns = ['job', 'started', 'duration', ...metrics, 'status']

function SavedItems({ id, commands, live }: { id: string; commands: Commands; live: boolean }) {
  const { t, i18n } = useTranslation()
  const [details, setDetails] = useState<RunDetails | 'failed'>()
  useEffect(() => {
    let active = true
    commands.runDetails(id).then(
      (data) => {
        if (active) setDetails(data)
      },
      () => {
        if (active) setDetails('failed')
      },
    )
    return () => {
      active = false
    }
  }, [commands, id])
  if (!details) return <p role="status">{t('runs.loading')}</p>
  if (details === 'failed') return <p role="alert">{t('runs.loadFailed')}</p>
  const locale = i18n.language.startsWith('ro') ? 'ro' : 'en'
  return (
    <>
      {!!details.sources?.length && (
        <dl className="run-sources" aria-label={t('sources')}>
          {details.sources.map(({ origin, count, error, url }, index) => (
            <div key={index}>
              <dt>
                <SourceLink url={live ? url : undefined}>{origin}</SourceLink>
              </dt>
              {(!error || count > 0) && <dd>{t('runs.beforeFilters', { count })}</dd>}
              {error && (
                <dd className="run-error">
                  {t('errors.' + error, { defaultValue: t('runs.unknownError') })}
                </dd>
              )}
            </div>
          ))}
        </dl>
      )}
      {!details.items.length && <p>{t('runs.noResults')}</p>}
      {details.items.map((item) => (
        <div key={item.url} className="run-item">
          <div>
            <span className={'run-kind ' + item.kind}>{t('runs.kind.' + item.kind)}</span>
            <strong>
              <SourceLink url={live ? item.url : undefined}>{item.values.title || item.url}</SourceLink>
            </strong>
          </div>
          <dl>
            {details.fields
              .filter((f) => f.key !== 'title')
              .map((field) => (
                <div key={field.key}>
                  <dt>{field.label}</dt>
                  <dd>
                    <ListingField
                      field={field}
                      text={formatValue(field, item.values[field.key], locale)}
                      source={live ? item.url : undefined}
                    />
                  </dd>
                </div>
              ))}
          </dl>
        </div>
      ))}
    </>
  )
}

export function History({
  data,
  commands,
  jobId,
  onJob,
}: {
  data: Snapshot
  commands: Commands
  jobId: string
  onJob: (id: string) => void
}) {
  const { t, i18n } = useTranslation()
  const [status, setStatus] = useState('')
  const [expanded, setExpanded] = useState('')
  const [limit, setLimit] = useState(30)
  const jobs = new Map(data.jobs.map((job) => [job.id, job]))
  const rows = data.runs.filter(
    (run) => (!jobId || jobId === run.jobId) && (!status || status === run.status),
  )
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' })
  const clock = new Intl.DateTimeFormat(i18n.language, { timeStyle: 'medium', hour12: false })
  const duration = new Intl.NumberFormat(i18n.language, {
    style: 'unit',
    unit: 'second',
    maximumFractionDigits: 2,
  })
  function filter(job: string, state: string) {
    onJob(job)
    setStatus(state)
    setLimit(30)
    setExpanded('')
  }
  return (
    <div className="run-history">
      <div className="run-filters">
        <select
          aria-label={t('runs.job')}
          value={jobId}
          onChange={(e) => filter(e.target.value, status)}
        >
          <option value="">{t('runs.allJobs')}</option>
          {data.jobs.map((job) => (
            <option key={job.id} value={job.id}>
              {job.name}
              {job.archived ? ' · ' + t('runs.archived') : ''}
            </option>
          ))}
        </select>
        <select
          aria-label={t('runs.status')}
          value={status}
          onChange={(e) => filter(jobId, e.target.value)}
        >
          <option value="">{t('runs.allStatuses')}</option>
          {Object.keys(icons).map((key) => (
            <option key={key} value={key}>
              {t('status.' + key)}
            </option>
          ))}
        </select>
        <span role="status">{t('runs.count', { count: rows.length })}</span>
      </div>
      {!rows.length ? (
        <div className="run-empty">
          <p>{t(jobId || status ? 'runs.noMatches' : 'runs.none')}</p>
          {(jobId || status) && (
            <button className="btn" onClick={() => filter('', '')}>
              {t('runs.clear')}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="run-grid run-labels" aria-hidden>
            {columns.map((column) => (
              <span key={column}>{t('runs.' + column)}</span>
            ))}
          </div>
          <ul>
            {rows.slice(0, limit).map((run) => {
              const job = jobs.get(run.jobId)
              const open = expanded === run.id
              const Icon = icons[run.status]
              const pending = run.finishedAt === null
              return (
                <li key={run.id}>
                  <button
                    type="button"
                    className="run-grid run-toggle"
                    aria-expanded={open}
                    onClick={() => setExpanded(open ? '' : run.id)}
                  >
                    <span className="run-job">
                      <strong>{job?.name}</strong>
                      <small>
                        {t('runs.' + run.trigger)}
                        {job?.archived ? ' · ' + t('runs.archived') : ''}
                      </small>
                    </span>
                    <time dateTime={new Date(run.startedAt).toISOString()}>
                      {date.format(run.startedAt)} <small>{clock.format(run.startedAt)}</small>
                    </time>
                    <span className="run-duration">
                      {run.finishedAt === null
                        ? '—'
                        : duration.format((run.finishedAt - run.startedAt) / 1000)}
                    </span>
                    {metrics.map((metric) => (
                      <span key={metric} className={'run-stat run-' + metric}>
                        <small>{t('runs.' + metric)}</small>
                        {pending ? '—' : run[metric]}
                      </span>
                    ))}
                    <span className={'run-state ' + run.status}>
                      <Icon size={15} />
                      {t('status.' + run.status)}
                    </span>
                    <ChevronRight className="run-chevron" size={16} />
                    {run.error && (
                      <span className="run-error">
                        <CircleAlert size={15} />
                        {t('errors.' + run.error, { defaultValue: t('runs.unknownError') })}
                      </span>
                    )}
                  </button>
                  {open && (
                    <div className="run-snapshot">
                      {pending ? (
                        <p>{t('runs.pending')}</p>
                      ) : (
                        <SavedItems id={run.id} commands={commands} live={data.mode === 'live'} />
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          {rows.length > limit && (
            <button className="btn run-more" onClick={() => setLimit(limit + 30)}>
              {t('runs.more')}
            </button>
          )}
        </>
      )}
    </div>
  )
}
