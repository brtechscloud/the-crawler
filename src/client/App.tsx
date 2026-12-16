import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Globe2,
  LogOut,
  Plus,
  RotateCcw,
  Settings2,
  X,
} from 'lucide-react'
import type { Commands, JobInput, Snapshot } from '../shared/types'
import logo from '../../brand/logo.svg'
import { Button } from './Button'
import { Activity, Findings } from './Overview'
import { Jobs } from './Jobs'
import { Results } from './Results'
import { History } from './History'
import { McpAccess, McpGuide } from './McpAccess'
import { JobPrompt } from './JobPrompt'

const JobEditor = lazy(async () => ({ default: (await import('./JobEditor')).JobEditor }))

const sections = ['overview', 'jobs', 'results', 'history', 'archive', 'seo'] as const
type Page = (typeof sections)[number] | 'settings' | 'edit'
interface Props {
  data: Snapshot
  commands: Commands
  reset?: () => void
  monitor?: ReactNode
}

function Language() {
  const { i18n, t } = useTranslation()
  return (
    <label className="language">
      <Globe2 size={16} />
      <select
        aria-label={t('language')}
        value={i18n.language}
        onChange={(e) => void i18n.changeLanguage(e.target.value)}
      >
        <option value="ro">RO</option>
        <option value="en">EN</option>
      </select>
    </label>
  )
}

function Settings({ data, reset, commands }: Props) {
  const { t } = useTranslation()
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
          <Button
            onClick={() => {
              if (confirm(t('resetConfirm'))) reset()
            }}
          >
            <RotateCcw size={15} />
            {t('reset')}
          </Button>
        </div>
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
  const [draft, setDraft] = useState<JobInput>()
  const [notice, notify] = useState('')
  const job = data.jobs.find((j) => j.id === jobId)
  const all = data.jobs.filter((j) => !j.archived)
  function open(target: Page, id = '', proposal?: JobInput) {
    setDraft(proposal)
    setJobId(id)
    setPage(target)
    window.scrollTo(0, 0)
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
      <header className="mast">
        <div className="wrap">
          <button className="wordmark" onClick={() => open('overview')}>
            <img src={logo} alt="The Crawler" />
          </button>
          <nav className={monitor ? 'private-nav' : undefined}>
            {sections
              .filter((section) => section !== 'seo' || monitor)
              .map((section) => (
                <button
                  key={section}
                  aria-current={page === section ? 'page' : undefined}
                  onClick={() => open(section)}
                >
                  {section === 'seo' ? 'SEO' : t(section)}
                </button>
              ))}
          </nav>
          <div className="utilities">
            <button
              className="mode"
              data-short={data.mode === 'demo' ? 'Demo' : data.mode === 'mock' ? 'Local' : 'Live'}
              title={t(data.mode + 'Hint')}
              onClick={() => open('settings')}
            >
              <i />
              {t(data.mode)}
            </button>
            <Language />
            <Button
              variant="icon"
              title={t('settings')}
              aria-label={t('settings')}
              onClick={() => open('settings')}
            >
              <Settings2 size={19} />
            </Button>
          </div>
        </div>
      </header>
      <main className="wrap workspace">
        {overview && <Activity data={data} open={open} />}
        {overview && (
          <JobPrompt
            mode={data.mode}
            commands={commands}
            onEdit={(input) => open('edit', '', input)}
            onSaved={finishProposal}
          />
        )}
        {!overview && page !== 'edit' && page !== 'seo' && (
          <div className="section-title">
            <h1>{t(page)}</h1>
            {page === 'jobs' && create}
          </div>
        )}
        {overview && (
          <div className="section-title">
            <h2>
              {t('monitored')} <span className="muted">{all.length}</span>
            </h2>
            {create}
          </div>
        )}
        {(page === 'overview' || page === 'jobs' || page === 'archive') && (
          <Jobs key={page} view={page} data={data} commands={commands} open={open} notify={notify} />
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
              draft={draft}
              mode={data.mode}
              searchEnabled={data.searchEnabled}
              onCancel={() => open(draft ? 'overview' : 'jobs')}
              onSave={async (input) => {
                if (draft && !input.enabled) {
                  const { created } = await commands.createPausedJob(input)
                  return finishProposal(created)
                }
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
