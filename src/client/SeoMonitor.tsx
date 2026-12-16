import { useEffect, useState, type ReactNode } from 'react'
import { CircleAlert, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { SeoReport, SeoRun } from '../shared/seo'
import { Button } from './Button'
import { seoEn, seoRo } from './seo-i18n'
import './seo.css'

const missing = '—'
const metrics = ['clicks', 'impressions', 'ctr', 'position'] as const
type Traffic = NonNullable<SeoRun['traffic']>
type Metric = (typeof metrics)[number]

function useReportFormat() {
  const { i18n } = useTranslation()
  const ro = i18n.language === 'ro'
  const locale = ro ? 'ro-RO' : 'en-GB'
  const labels = ro ? seoRo : seoEn
  const number = (value: number | null) => value?.toLocaleString(locale) ?? missing
  const ratio = (value: number | null, total: number | null) => number(value) + ' / ' + number(total)
  const flag = (value: boolean | null) => (value == null ? missing : value ? labels.yes : labels.no)
  return { locale, labels, number, ratio, flag }
}

function Summary({ title, rows }: { title: string; rows: [string, string][] | null }) {
  const { labels } = useReportFormat()
  return (
    <section>
      <h2>{title}</h2>
      {!rows ? (
        <p className="muted">{labels.noData}</p>
      ) : (
        <dl>
          {rows.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

function SearchTraffic({ traffic }: { traffic: Traffic }) {
  const { labels, locale } = useReportFormat()
  const { current, previous } = traffic
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
  const day = (value: string | null) => (value ? date.format(Date.parse(value)) : missing)

  function value(key: Metric, n: number | null | undefined, change = false) {
    if (n == null) return missing
    const points = key === 'ctr' && change
    return (
      (points ? n * 100 : n).toLocaleString(locale, {
        style: key === 'ctr' && !change ? 'percent' : 'decimal',
        signDisplay: change ? 'exceptZero' : 'auto',
        maximumFractionDigits: 2,
      }) + (points ? ' pp' : '')
    )
  }

  function table(title: string, rows: ReactNode) {
    return (
      <div className="seo-scroll">
        <table aria-label={title}>
          <thead>
            <tr>
              <th scope="col">{title}</th>
              {metrics.map((key) => (
                <th key={key} scope="col">
                  {labels[key]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
    )
  }

  return (
    <>
      {table(
        labels.period,
        <>
          {(['current', 'previous'] as const).map((key) => {
            const period = traffic[key]
            return (
              <tr key={key}>
                <th scope="row">
                  {labels[key]}
                  {period && (
                    <small>
                      {day(period.from)} – {day(period.to)}
                    </small>
                  )}
                </th>
                {metrics.map((metric) => (
                  <td key={metric}>{value(metric, period?.[metric])}</td>
                ))}
              </tr>
            )
          })}
          <tr className="seo-change">
            <th scope="row">{labels.change}</th>
            {metrics.map((key) => {
              const a = current?.[key]
              const b = previous?.[key]
              return <td key={key}>{a == null || b == null ? missing : value(key, a - b, true)}</td>
            })}
          </tr>
        </>,
      )}
      {(['queries', 'pages'] as const).map((key) => (
        <details key={key}>
          <summary>
            {labels[key]} ({traffic[key].length})
          </summary>
          {traffic[key].length ? (
            table(
              labels[key],
              traffic[key].map((row, i) => (
                <tr key={i}>
                  <th scope="row">{row.label}</th>
                  {metrics.map((metric) => (
                    <td key={metric}>{value(metric, row[metric])}</td>
                  ))}
                </tr>
              )),
            )
          ) : (
            <p className="muted">{labels.noData}</p>
          )}
        </details>
      ))}
    </>
  )
}

function Report({ data }: { data: SeoReport }) {
  const { t } = useTranslation()
  const { labels, locale, number, ratio, flag } = useReportFormat()
  const [selected, select] = useState(0)
  const reports = data.latest ? [data.latest, ...data.history] : data.history
  const run = reports[selected]
  const clock = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: data.timezone,
  })
  const stamp = (value: string | null) => (value ? clock.format(Date.parse(value)) : missing)
  const site = run?.public
  const google = run?.google
  return (
    <>
      <div className="seo-bar">
        <div>
          <h2>{data.site}</h2>
          <span className="muted">
            {t('next')} · {stamp(data.nextRunAt)} · {data.timezone}
          </span>
        </div>
        {run && (
          <select
            aria-label={labels.report}
            value={selected}
            onChange={(e) => select(Number(e.target.value))}
          >
            {reports.map((item, index) => (
              <option key={item.id} value={index}>
                {index === 0 && labels.latest + ' · '}
                {stamp(item.startedAt)} · {labels[item.status]}
              </option>
            ))}
          </select>
        )}
      </div>
      {!run ? (
        <p className="empty">{labels.waiting}</p>
      ) : (
        <div key={run.id}>
          <dl className="seo-status">
            <div>
              <dt>{labels.status}</dt>
              <dd
                className={run.status === 'ok' ? 'success' : run.status === 'running' ? '' : 'warning'}
              >
                {labels[run.status]}
              </dd>
            </div>
            <div>
              <dt>{labels.started}</dt>
              <dd>{stamp(run.startedAt)}</dd>
            </div>
            <div>
              <dt>{labels.finished}</dt>
              <dd>{stamp(run.finishedAt)}</dd>
            </div>
            <div>
              <dt>{labels.delivery}</dt>
              <dd>{labels[run.delivery ?? 'unknown']}</dd>
            </div>
          </dl>
          <div className="seo-columns">
            <Summary
              title={labels.coverage}
              rows={
                site && [
                  [labels.revision, site.revision ?? missing],
                  [labels.checked, ratio(site.assetsChecked, site.assetsTotal)],
                  [labels.matched, number(site.assetsMatched)],
                  [
                    labels.different,
                    site.assetsChecked == null || site.assetsMatched == null
                      ? missing
                      : number(site.assetsChecked - site.assetsMatched),
                  ],
                  [labels.indexable, ratio(site.indexable, site.urlsTotal)],
                  [labels.compressed, ratio(site.compressed, site.compressible)],
                  [labels.sitemap, flag(site.sitemapOk)],
                  [labels.robots, flag(site.robotsOk)],
                ]
              }
            />
            <Summary
              title={labels.google}
              rows={
                google && [
                  [labels.read, stamp(google.lastReadAt)],
                  [labels.discovered, number(google.discovered)],
                  [labels.inspected, number(google.inspected)],
                  [labels.indexed, number(google.indexed)],
                  [labels.not_indexed, number(google.notIndexed)],
                  [labels.unknown, number(google.unknown)],
                  [labels.rootIndexed, flag(google.rootIndexed)],
                ]
              }
            />
          </div>
          {google && google.pages.length > 0 && (
            <details>
              <summary>
                {labels.inspection} ({google.pages.length})
              </summary>
              <div className="seo-scroll">
                <table className="seo-index" aria-label={labels.inspection}>
                  <thead>
                    <tr>
                      <th>{labels.page}</th>
                      <th>{labels.status}</th>
                      <th>{labels.reason}</th>
                      <th>{labels.canonical}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {google.pages.map((item, i) => (
                      <tr key={i}>
                        <th scope="row">{item.path}</th>
                        <td>{labels[item.status]}</td>
                        <td>{item.reason ?? missing}</td>
                        <td>{item.canonical ?? missing}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
          <section>
            <h2>{labels.issues}</h2>
            {run.issues?.length ? (
              <ul>
                {run.issues.map((issue, i) => (
                  <li key={i}>
                    <CircleAlert className="warning" size={16} aria-hidden />
                    <div>
                      <strong>{issue.code}</strong> {issue.path}
                      <p>{issue.message}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">{run.issues ? labels.noIssues : labels.noData}</p>
            )}
          </section>
          <section>
            <h2>{labels.traffic}</h2>
            {run.traffic ? (
              <SearchTraffic traffic={run.traffic} />
            ) : (
              <p className="muted">{labels.noData}</p>
            )}
          </section>
        </div>
      )}
    </>
  )
}

type ReportState = SeoReport | 'loading' | 'disconnected' | 'unavailable'

export function SeoMonitor() {
  const { t } = useTranslation()
  const { labels } = useReportFormat()
  const [data, setData] = useState<ReportState>('loading')
  const [attempt, refresh] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/live/seo', { cache: 'no-store', redirect: 'error', signal: controller.signal })
      .then(async (response): Promise<ReportState> => {
        if (response.status === 503) return 'disconnected'
        return response.ok ? response.json<SeoReport>() : 'unavailable'
      })
      .then((report) => {
        if (!controller.signal.aborted) setData(report)
      })
      .catch(() => {
        if (!controller.signal.aborted) setData('unavailable')
      })
    return () => controller.abort()
  }, [attempt])

  return (
    <div className="seo-monitor">
      <div className="section-title">
        <h1>{t('seo')}</h1>
        <Button
          disabled={data === 'loading'}
          onClick={() => {
            setData('loading')
            refresh(attempt + 1)
          }}
        >
          <RefreshCw size={15} />
          {labels.refresh}
        </Button>
      </div>
      {typeof data !== 'string' ? (
        <Report data={data} />
      ) : (
        <p role="status" className="empty">
          {labels[data]}
        </p>
      )}
    </div>
  )
}
