import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ArrowUpRight, Check, LogOut, Plus, RotateCcw, X } from 'lucide-react'
import type { Commands, Snapshot } from '../shared/types'
import { AppHeader, Language, type Page } from './Header'
import { ConfirmationDialog, PageHeader } from './Controls'
import { Button } from './Button'
import { Activity, Findings } from './Overview'
import { Jobs } from './Jobs'
import { Results } from './Results'
import { History } from './History'
import { McpAccess, McpGuide } from './McpAccess'
import { JobPrompt } from './JobPrompt'

const JobEditor = lazy(async () => ({ default: (await import('./JobEditor')).JobEditor }))

interface Props {
  data: Snapshot
  commands: Commands
  reset?: () => void
  monitor?: ReactNode
}

function Settings({ data, reset, commands }: Props) {
  const { t } = useTranslation()
  const [resetting, setResetting] = useState(false)
  return (
    <section className="preferences">
      <div>
        <h2>{t('workspace')}</h2>
        <p>{t(data.mode + 'Hint')}</p>
      </div>
      <div>
        {t('language')}
        <Language />
      </div>
      <div>
        {t('timeZone')}
        <span>{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
      </div>
      <div>
        {t('web')}
        <span>
          {t(!data.searchEnabled ? 'disabled' : data.mode === 'live' ? 'enabled' : 'simulated')}
        </span>
      </div>
      {data.mcpKeys && commands.setMcpKey && <McpAccess keys={data.mcpKeys} save={commands.setMcpKey} />}
      {reset && (
        <div>
          <Button aria-haspopup="dialog" onClick={() => setResetting(true)}>
            <RotateCcw size={15} />
            {t('reset')}
          </Button>
        </div>
      )}
      {reset && resetting && (
        <ConfirmationDialog
          title={t('reset')}
          message={t('resetConfirm')}
          action={t('reset')}
          onConfirm={reset}
          onCancel={() => setResetting(false)}
        />
      )}
      {data.mode === 'live' && !import.meta.env.DEV && (
        <form method="post" action="/live/logout">
          <Button>
            <LogOut size={15} />
            {t('signOut')}
          </Button>
        </form>
      )}
    </section>
  )
}

export function App({ data, commands, reset, monitor }: Props) {
  const { t } = useTranslation()
  const [page, setPage] = useState<Page>('overview')
  const [jobId, setJobId] = useState('')
  const [notice, notify] = useState('')
  const job = data.jobs.find((j) => j.id === jobId)
  const all = data.jobs.filter((j) => !j.archived)
  function open(target: Page, id = '') {
    setJobId(id)
    setPage(target)
    window.scrollTo(0, 0)
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>('main.workspace')?.focus({ preventScroll: true }),
    )
  }
  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => notify(''), 4500)
    return () => clearTimeout(timeout)
  }, [notice])
  const create = (
    <Button variant="primary" onClick={() => open('edit')}>
      <Plus size={17} />
      {t('newJob')}
    </Button>
  )
  const overview = page === 'overview'
  function finishProposal(created: boolean) {
    open('jobs')
    notify(t(created ? 'saved' : 'prompt.duplicate'))
  }
  return (
    <>
      <AppHeader page={page} open={open} mode={data.mode} showMonitor={!!monitor} />
      <main className="wrap workspace" tabIndex={-1}>
        {overview && <Activity data={data} open={open} />}
        {overview && (
          <JobPrompt
            mode={data.mode}
            commands={commands}
            searchEnabled={data.searchEnabled}
            onSaved={finishProposal}
          />
        )}
        {(page === 'history' || page === 'results') && (
          <PageHeader title={t(page)} scene={page} compact>
            <p>{t(page + 'Intro')}</p>
          </PageHeader>
        )}
        {page === 'settings' && <PageHeader title={t(page)} compact />}
        {overview && (
          <div className="section-title">
            <h2>
              {t('monitored')} <span className="muted">{all.length}</span>
            </h2>
            {create}
          </div>
        )}
        {(page === 'overview' || page === 'jobs' || page === 'archive') && (
          <Jobs
            key={page}
            view={page}
            data={data}
            commands={commands}
            open={open}
            notify={notify}
            create={create}
          />
        )}
        {overview && all.length > 5 && (
          <button className="link mt-4" onClick={() => open('jobs')}>
            {t('allJobs')}
            <ArrowRight size={14} />
          </button>
        )}
        {overview && all.length > 0 && <Findings data={data} open={open} />}
        {overview && data.mode === 'demo' && <McpGuide demo />}
        {page === 'edit' && (
          <Suspense fallback={<p role="status">{t(job ? 'editor.edit' : 'editor.new')}</p>}>
            <JobEditor
              key={jobId}
              job={job}
              mode={data.mode}
              searchEnabled={data.searchEnabled}
              onCancel={() => open('jobs')}
              onSave={async (input) => {
                if (job) await commands.saveJob(input, job.id)
                else await commands.saveJob(input)
                open('jobs')
                notify(t('saved'))
              }}
            />
          </Suspense>
        )}
        {page === 'results' && <Results data={data} jobId={jobId} onJob={setJobId} />}
        {page === 'history' && (
          <History data={data} commands={commands} jobId={jobId} onJob={setJobId} />
        )}
        {page === 'seo' && monitor}
        {page === 'settings' && (
          <Settings
            data={data}
            commands={commands}
            reset={
              reset &&
              (() => {
                reset()
                open('overview')
                notify(t('resetDone'))
              })
            }
          />
        )}
      </main>
      <footer className="wrap footer">
        <span>{t(data.mode + 'Hint')}</span>
        <a href="https://github.com/brtechscloud/the-crawler" rel="noreferrer" target="_blank">
          {t('github')}
          <ArrowUpRight size={14} />
        </a>
        <a href={reset ? '/live' : '/'}>
          {t(reset ? 'owner' : 'demoLink')}
          <ArrowUpRight size={14} />
        </a>
      </footer>
      {notice && (
        <div role="status" className="notice">
          {[t('saved'), t('archived'), t('restoreNote'), t('resetDone')].includes(notice) && (
            <Check size={17} />
          )}
          {notice}
          <button aria-label={t('close')} onClick={() => notify('')}>
            <X size={15} />
          </button>
        </div>
      )}
    </>
  )
}
