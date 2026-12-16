import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Archive,
  ArchiveRestore,
  BriefcaseBusiness,
  Building2,
  CircleAlert,
  CircleCheck,
  Ellipsis,
  Globe2,
  History,
  Keyboard,
  List,
  LoaderCircle,
  Pencil,
  Play,
} from 'lucide-react'
import type { Commands, Job, Snapshot } from '../shared/types'
import { ready } from '../shared/model'
import { Button } from './Button'
import { TextEntry } from './TextEntry'
import { DiscoveryNotice } from './DiscoveryNotice'
import { useTime } from './time'

interface Props {
  data: Snapshot
  commands: Commands
  view: 'overview' | 'jobs' | 'archive'
  open: (page: 'results' | 'history' | 'edit', id: string) => void
  notify: (message: string) => void
}
function JobRow({
  job,
  data,
  commands,
  open,
  notify,
  noticeId,
}: Omit<Props, 'view'> & { job: Job; noticeId?: string }) {
  const { t } = useTranslation()
  const { stamp } = useTime()
  const [waiting, setWaiting] = useState(false)
  const run = data.runs.find((r) => r.jobId === job.id)
  const active = run?.status === 'running' || run?.status === 'queued'
  const draftOnly = data.mode === 'demo' && !job.demoSample
  const available = !draftOnly && ready(job, data.searchEnabled)
  const host = job.urls.length ? new URL(job.urls[0]).hostname : ''
  const Icon =
    host === 'homes.example.com'
      ? Building2
      : host === 'keys.example.com'
        ? Keyboard
        : host === 'jobs.example.com'
          ? BriefcaseBusiness
          : Globe2
  const state = run?.error ? CircleAlert : CircleCheck
  const StatusIcon = active ? LoaderCircle : state
  const mins = job.intervalMinutes
  const interval =
    mins % 1440 === 0
      ? t('days', { count: mins / 1440 })
      : mins % 60 === 0
        ? t('hours', { count: mins / 60 })
        : t('minutes', { count: mins })
  const schedule = available ? (job.enabled ? interval : t('paused')) : t('draft')
  const action = async (task: () => Promise<unknown>, message?: string) => {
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
  const archive = () => {
    if (job.archived || confirm(t('archiveConfirm')))
      void action(
        () => commands.archiveJob(job.id, !job.archived),
        t(job.archived ? 'restoreNote' : 'archived'),
      )
  }
  return (
    <li className="job-row">
      <button className="job-name" onClick={() => open('results', job.id)} title={t('open')}>
        <span className="job-icon">
          <Icon size={20} />
        </span>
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
        {!job.archived && (
          <button
            className="switch"
            type="button"
            role="switch"
            aria-checked={job.enabled}
            aria-describedby={noticeId}
            disabled={!available || waiting}
            aria-label={t(job.enabled ? 'pause' : 'resume') + ' · ' + job.name}
            title={
              available
                ? t(job.enabled ? 'pause' : 'resume')
                : t(draftOnly ? 'errors.demoOnly' : 'errors.jobNotReady')
            }
            onClick={() => action(() => commands.setSchedule(job.id, !job.enabled, job.intervalMinutes))}
          >
            <span />
          </button>
        )}
        <div>
          {job.archived ? t('runs.archived') : schedule}
          {job.nextRun && <small>{stamp(job.nextRun)}</small>}
          {job.enabled && job.scheduleRemaining != null && (
            <small>{t('remainingAttempts', { count: job.scheduleRemaining })}</small>
          )}
        </div>
      </div>
      <button
        className="job-status"
        onClick={() => open('history', job.id)}
        title={run?.error ? t('errors.' + run.error) : t('check')}
      >
        {run ? (
          <>
            <StatusIcon className={active ? 'spin' : run.error ? 'warning' : 'success'} size={16} />
            <span>
              {t('status.' + run.status)}
              <small>{stamp(run.startedAt)}</small>
            </span>
          </>
        ) : (
          <span className="muted">{t('never')}</span>
        )}
      </button>
      <div className="row-actions">
        {job.archived ? (
          <Button disabled={waiting} onClick={archive}>
            <ArchiveRestore size={15} />
            {t('restore')}
          </Button>
        ) : (
          <Button
            disabled={active || !available || waiting}
            aria-describedby={noticeId}
            title={!available ? t(draftOnly ? 'errors.demoOnly' : 'errors.jobNotReady') : ''}
            onClick={() => action(() => commands.runNow(job.id))}
          >
            {active ? <LoaderCircle className="spin" size={15} /> : <Play size={14} />}{' '}
            {t(active ? 'status.' + run.status : 'run')}
          </Button>
        )}
        <details
          className="more"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.open = false
          }}
        >
          <summary aria-label={t('action') + ' · ' + job.name}>
            <Ellipsis size={20} />
          </summary>
          <div
            onClick={(e) => {
              e.currentTarget.closest('details')!.open = false
            }}
          >
            {!job.archived && (
              <button onClick={() => open('edit', job.id)}>
                <Pencil size={15} />
                {t('edit')}
              </button>
            )}
            <button onClick={() => open('results', job.id)}>
              <List size={15} />
              {t('results')}
            </button>
            <button onClick={() => open('history', job.id)}>
              <History size={15} />
              {t('history')}
            </button>
            {!job.archived && (
              <button disabled={active || waiting} onClick={archive}>
                <Archive size={15} />
                {t('archive')}
              </button>
            )}
          </div>
        </details>
      </div>
    </li>
  )
}

export function Jobs({ view, ...props }: Props) {
  const { t } = useTranslation()
  const noticeId = useId()
  const [search, setSearch] = useState('')
  const all = props.data.jobs.filter((j) => j.archived === (view === 'archive'))
  const filtered = all.filter((job) =>
    [job.name, job.topic, ...job.urls].join(' ').toLowerCase().includes(search.toLowerCase()),
  )
  const rows = view === 'overview' ? filtered.slice(0, 5) : filtered
  const discovery =
    view !== 'archive' && props.data.searchEnabled && rows.some((job) => !job.urls.length)
  return (
    <>
      {view !== 'overview' && all.length > 0 && (
        <div className="mb-5">
          <TextEntry
            label={t('searchJobs')}
            hideLabel
            placeholder={t('searchJobs')}
            value={search}
            type="search"
            onChange={setSearch}
          />
        </div>
      )}
      {discovery && (
        <div className="mb-3">
          <DiscoveryNotice id={noticeId} mode={props.data.mode} />
        </div>
      )}
      {rows.length ? (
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
      ) : (
        <p className="empty muted">
          {t(search ? 'noJobs' : view === 'archive' ? 'emptyArchive' : 'empty')}
        </p>
      )}
    </>
  )
}
