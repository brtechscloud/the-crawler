import { useTranslation } from 'react-i18next'
import type { JobInput } from '../shared/types'
import { sourceLabel } from './JobSources'
import { useIntervalLabel } from './time'

export const steps = ['general', 'sources', 'fields', 'schedule'] as const

interface StepProps {
  step: number
  go: (to: number) => void
  draft?: JobInput
  searchEnabled: boolean
}

export function JobSteps({ step, go, draft, searchEnabled }: StepProps) {
  const { t } = useTranslation()
  const labels = steps.map((key) => t('editor.' + key))

  if (!draft)
    return (
      <div className="je-steps">
        {labels.map((label, i) => (
          <button
            type="button"
            key={steps[i]}
            aria-current={i === step ? 'step' : undefined}
            onClick={() => go(i)}
          >
            <span>{i + 1}</span>
            {label}
          </button>
        ))}
      </div>
    )

  return <ReviewSteps draft={draft} go={go} step={step} labels={labels} searchEnabled={searchEnabled} />
}

function ReviewSteps({
  step,
  go,
  draft,
  searchEnabled,
  labels,
}: Required<StepProps> & { labels: string[] }) {
  const { t } = useTranslation()
  const interval = useIntervalLabel(draft.intervalMinutes)
  const filters = draft.filters.map(({ key, op, value }) => {
    const field = draft.fields.find((f) => f.key === key)
    const operator = op === 'lte' ? '≤' : op === 'gte' ? '≥' : t('editor.' + op)
    return [field?.label, operator, value, field?.format].filter(Boolean).join(' ')
  })
  const sources = draft.urls.length
    ? draft.urls.map(sourceLabel).join(' · ')
    : t(searchEnabled ? 'web' : 'editor.needsSource')
  const summaries = [
    [draft.name, draft.language === 'en' ? 'English' : 'Română'],
    [
      sources,
      filters.join(' · '),
      [
        draft.newestFirst && t('editor.newestFirst'),
        draft.resultLimit && t('editor.showLimit', { limit: draft.resultLimit }),
      ]
        .filter(Boolean)
        .join(' · '),
    ],
    [
      draft.fields
        .filter((f) => f.visible)
        .map((f) => f.label)
        .join(', '),
    ],
    [interval, draft.scheduleRuns ? t('editor.repeatCount', { runs: draft.scheduleRuns }) : t('paused')],
  ]
  return (
    <div className="je-review-steps">
      {labels.map((label, i) => (
        <button
          key={steps[i]}
          type="button"
          aria-current={i === step ? 'step' : undefined}
          onClick={() => go(i)}
        >
          <strong>{label}</strong>
          {summaries[i].map(
            (line, index) =>
              line && (
                <span key={index} title={line}>
                  {line}
                </span>
              ),
          )}
        </button>
      ))}
    </div>
  )
}
