import { useAgent } from 'agents/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CrawlerAgent } from '../worker/agent'
import type { Snapshot } from '../shared/types'
import { PageHeader } from './Controls'
import { App } from './App'
import { SeoMonitor } from './SeoMonitor'

export default function Live() {
  const { t } = useTranslation()
  const [data, setData] = useState<Snapshot>()
  const [failed, setFailed] = useState(false)
  const agent = useAgent<CrawlerAgent, CrawlerAgent['state']>({
    agent: 'CrawlerAgent',
    basePath: 'live/agents/crawler-agent/main',
    onClose: (event) => {
      if (event.code === 4001) location.replace('/')
      else setFailed(true)
    },
  })
  const { identified, state, stub } = agent
  useEffect(() => {
    if (!identified) return
    let current = true
    stub.snapshot().then(
      (next) => {
        if (current) {
          setData(next)
          setFailed(false)
        }
      },
      () => {
        if (current) setFailed(true)
      },
    )
    return () => {
      current = false
    }
  }, [identified, state?.revision, stub])
  if (failed || agent.connectionError || !data) {
    const disconnected = failed || !!agent.connectionError
    return (
      <main className="wrap space-y-4 py-16" role="status">
        <PageHeader title="The Crawler" scene={disconnected ? 'error' : 'empty'} compact>
          <p>{t(disconnected ? 'offline' : 'connection')}</p>
        </PageHeader>
        {disconnected && (
          <button className="btn" onClick={() => location.reload()}>
            {t('retry')}
          </button>
        )}
      </main>
    )
  }
  return <App data={data} commands={stub} monitor={<SeoMonitor />} />
}
