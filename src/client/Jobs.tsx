import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  Pencil,
  Play,
} from 'lucide-react'
import type { Commands, Job, Snapshot } from '../shared/types'
import { ready } from '../shared/model'
import { Button } from './Button'
import { CategoryIllustration } from './Artwork'
import { ConfirmationDialog, NextRun, PageHeader, SearchInput, Toggle } from './Controls'
import { DiscoveryNotice } from './DiscoveryNotice'
import { useTime, useIntervalLabel } from './time'
import './jobs.css'

interface Props {
  data: Snapshot
  commands: Commands
  view: 'overview' | 'jobs' | 'archive'
  open: (page: 'results' | 'history' | 'edit', id?: string) => void
  notify: (message: string) => void
  create: ReactNode
}

function JobRow({
  job,
  data,
  commands,
  open,
  notify,
  noticeId,
}: Omit<Props, 'view' | 'create'> & { job: Job; noticeId?: string }) {
  const { t } = useTranslation()
  const { stamp } = useTime()
  const interval = useIntervalLabel(job.intervalMinutes)
  const [waiting, setWaiting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const run = data.runs.find((r) => r.jobId === job.id)
  const active = run?.status === 'running' || run?.status === 'queued'
  const draftOnly = data.mode === 'demo' && !job.demoSample
  const available = !draftOnly && ready(job, data.searchEnabled)
  const host = job.urls.length ? new URL(job.urls[0]).hostname : ''
  const StatusIcon = active
    ? LoaderCircle
    : run?.status === 'partial' || run?.status === 'failed'
      ? CircleAlert
      : CircleCheck
  const unavailableReason = available
    ? undefined
    : t(draftOnly ? 'errors.demoOnly' : 'errors.jobNotReady')
  async function action(task: () => Promise<unknown>, message?: string) {
    setWaiting(true)
    try {
      await task()
      if (message) notify(message)
    } catch (error) {
      notify(
        t('errors.' + (error instanceof Error ? error.message : 'unknown'), {
          defaultValue: t('errors.unknown'),
        }),
      )
    } finally {
      setWaiting(false)
    }
  }
  function changeArchive(archived: boolean) {
    setConfirming(false)
    void action(() => commands.archiveJob(job.id, archived), t(archived ? 'archived' : 'restoreNote'))
  }
  return (
    <li className="job-row">
      <button className="job-name" onClick={() => open('results', job.id)} title={t('open')}>
        <CategoryIllustration job={job} />
        <span>
          <strong>{job.name}</strong>
          <small>
            {noticeId && data.mode === 'live' && 'Mwmbl · '}
            {host || job.topic}
            {job.urls.length > 1 ? ' +' + (job.urls.length - 1) : ''}
          </small>
        </span>
      </button>
      <div className="cadence">
        <span className="row-label">{t('schedule')}</span>
        {available ? interval : t('draft')}
      </div>
      <button
        className="job-status"
        onClick={() => open('history', job.id)}
        title={
          run?.error ? t('errors.' + run.error, { defaultValue: t('runs.unknownError') }) : t('check')
        }
      >
        <span className="row-label">{t('last')}</span>
        {run ? (
          <>
            <time dateTime={new Date(run.startedAt).toISOString()}>{stamp(run.startedAt)}</time>
            <small className={'row-state ' + run.status} aria-live="polite">
              <StatusIcon size={17} className={active ? 'spin' : ''} />
              {t('status.' + run.status)}
            </small>
          </>
        ) : (
          <span className="muted">{t('never')}</span>
        )}
      </button>
      {!job.archived && (
        <>
          <div className="next-run">
            <span className="row-label">{t('next')}</span>
            {job.enabled && job.nextRun ? (
              <time dateTime={new Date(job.nextRun).toISOString()}>{stamp(job.nextRun)}</time>
            ) : (
              t(!available ? 'draft' : job.enabled ? 'pendingTime' : 'paused')
            )}
            {job.enabled && job.scheduleRemaining != null && (
              <small>{t('remainingAttempts', { count: job.scheduleRemaining })}</small>
            )}
          </div>
          <Toggle
            checked={job.enabled}
            aria-describedby={noticeId}
            disabled={waiting || (!job.enabled && !available)}
            label={t('schedule') + ' · ' + job.name}
            title={job.enabled ? t('pause') : (unavailableReason ?? t('resume'))}
            onClick={() => action(() => commands.setSchedule(job.id, !job.enabled, job.intervalMinutes))}
          />
        </>
      )}
      <div className="row-actions">
        {job.archived ? (
          <Button
            disabled={waiting}
            aria-label={t('restore') + ' · ' + job.name}
            onClick={() => changeArchive(false)}
          >
            <ArchiveRestore size={18} />
            {t('restore')}
          </Button>
        ) : (
          <>
            <Button
              className="run-job-now"
              aria-label={t(active ? 'status.' + run.status : 'run') + ' · ' + job.name}
              variant="quiet"
              disabled={active || !available || waiting}
              aria-describedby={noticeId}
              title={unavailableReason}
              onClick={() => action(() => commands.runNow(job.id))}
            >
              {active ? <LoaderCircle className="spin" size={17} /> : <Play size={20} />}
              {t(active ? 'status.' + run.status : 'run')}
            </Button>
            <Button
              variant="icon"
              title={t('edit')}
              aria-label={t('edit') + ' · ' + job.name}
              onClick={() => open('edit', job.id)}
            >
              <Pencil size={20} />
            </Button>
            <Button
              variant="icon"
              title={t('archive')}
              aria-label={t('archive') + ' · ' + job.name}
              aria-haspopup="dialog"
              disabled={active || waiting}
              onClick={() => setConfirming(true)}
            >
              <Archive size={20} />
            </Button>
          </>
        )}
      </div>
      {confirming && !job.archived && (
        <ConfirmationDialog
          title={job.name}
          message={t('archiveConfirm')}
          action={t('archive')}
          onConfirm={() => changeArchive(true)}
          onCancel={() => setConfirming(false)}
        />
      )}
    </li>
  )
}

const modes = ['allJobs', 'active', 'paused'] as const
export function Jobs({ view, create, ...props }: Props) {
  const { t } = useTranslation()
  const noticeId = useId()
  const [search, setSearch] = useState('')
  const [contents, setContents] = useState('')
  const [mode, setMode] = useState<(typeof modes)[number]>('allJobs')
  const archive = view === 'archive'
  const overview = view === 'overview'
  const all = props.data.jobs.filter((j) => j.archived === archive)
  const active = all.filter((j) => j.enabled).length
  const counts = { allJobs: all.length, active, paused: all.length - active }
  const term = search.trim().toLowerCase()
  const jobsWithResults = archive ? new Set(props.data.listings.map((row) => row.jobId)) : undefined
  const rows = overview
    ? all.slice(0, 5)
    : all.filter(
        (j) =>
          (!contents || jobsWithResults?.has(j.id) === (contents === 'with')) &&
          (mode === 'allJobs' || j.enabled === (mode === 'active')) &&
          [j.name, j.topic, ...j.urls].join(' ').toLowerCase().includes(term),
      )
  const discovery = !archive && props.data.searchEnabled && rows.some((job) => !job.urls.length)
  return (
    <>
      {view === 'jobs' && (
        <PageHeader title={t('monitored')} scene={all.length ? 'jobs' : 'empty'}>
          <p className="job-counts">{t('jobCounts', { count: active, paused: counts.paused })}</p>
          <NextRun jobs={all} />
        </PageHeader>
      )}
      {archive && (
        <PageHeader title={t('archive')} scene="archive" compact>
          <p>{t('archiveHint')}</p>
        </PageHeader>
      )}
      {!overview && (
        <div className={'jobs-tools' + (archive ? ' archive-tools' : '')}>
          {archive && all.length > 0 && (
            <select
              aria-label={t('byResults')}
              value={contents}
              onChange={(event) => setContents(event.target.value)}
            >
              <option value="">{t('items.archived')}</option>
              <option value="with">{t('withResults')}</option>
              <option value="without">{t('withoutResults')}</option>
            </select>
          )}
          {!archive && (
            <div className="job-tabs" role="group" aria-label={t('schedule')}>
              {modes.map((key) => (
                <button key={key} aria-pressed={mode === key} onClick={() => setMode(key)}>
                  {t(key)} <span>({counts[key]})</span>
                </button>
              ))}
            </div>
          )}
          {all.length > 0 && <SearchInput label={t('searchJobs')} value={search} onChange={setSearch} />}
          {!archive && create}
        </div>
      )}
      {discovery && (
        <div className="mb-3">
          <DiscoveryNotice id={noticeId} mode={props.data.mode} />
        </div>
      )}
      {rows.length ? (
        <div className={'job-table' + (archive ? ' is-archive' : '')}>
          <div className="job-headings" aria-hidden="true">
            <span>{t('runs.job')}</span>
            <span>{t('schedule')}</span>
            <span>{t('last')}</span>
            {!archive && (
              <>
                <span>{t('next')}</span>
                <span>{t('activeLabel')}</span>
              </>
            )}
            <span>{t('actions')}</span>
          </div>
          <ul className="job-list">
            {rows.map((job) => (
              <JobRow
                key={job.id}
                {...props}
                job={job}
                noticeId={discovery && !job.urls.length ? noticeId : undefined}
              />
            ))}
          </ul>
        </div>
      ) : (
        <div className="empty muted" role="status">
          <p>{t(all.length ? 'noJobs' : archive ? 'emptyArchive' : 'empty')}</p>
          {!!all.length && (
            <button
              className="link"
              onClick={() => {
                setSearch('')
                setMode('allJobs')
                setContents('')
              }}
            >
              {t('items.clear')}
            </button>
          )}
        </div>
      )}
      {!overview && props.data.runs.length > 0 && (
        <button className="link job-history" onClick={() => props.open('history')}>
          {t('viewHistory')}
          <ArrowRight size={18} />
        </button>
      )}
    </>
  )
}
