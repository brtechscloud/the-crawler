import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ScanSearch, X } from 'lucide-react'
import type { Commands, JobInput, PromptPreview, Snapshot } from '../shared/types'
import { Button } from './Button'
import { TextEntry } from './TextEntry'
import './prompt.css'

interface Props {
  mode: Snapshot['mode']
  commands: Commands
  onEdit: (job: JobInput) => void
  onSaved: (created: boolean) => void
}

function Details({ job, ready }: PromptPreview) {
  const { t } = useTranslation()
  const mins = job.intervalMinutes
  const interval =
    mins % 1440 === 0
      ? t('days', { count: mins / 1440 })
      : mins % 60 === 0
        ? t('hours', { count: mins / 60 })
        : t('minutes', { count: mins })
  const filters = job.filters.map(({ key, op, value }) => {
    const field = job.fields.find((f) => f.key === key)!
    const operator = op === 'lte' ? '≤' : op === 'gte' ? '≥' : t('editor.' + op)
    return [field.label, operator, value, field.format].filter(Boolean).join(' ')
  })
  const rows = [
    ['editor.topic', job.topic.toLowerCase() !== job.name.toLowerCase() ? job.topic : ''],
    ['sources', job.urls.length ? job.urls.join(' · ') : t('web')],
    ['editor.filterHeading', filters.join(' · ')],
    ['editor.instructions', job.instructions],
    ['editor.columns', job.fields.map((f) => f.label).join(', ')],
    ['editor.language', job.language === 'en' ? 'English' : 'Română'],
    ['schedule', interval + ' · ' + t('paused')],
  ]
  return (
    <>
      <dl>
        {rows.map(
          ([key, value]) =>
            value && (
              <div key={key}>
                <dt>{t(key)}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      <p className="muted">{t(ready ? 'prompt.check' : 'editor.needsSource')}</p>
    </>
  )
}

export function JobPrompt({ mode, commands, onEdit, onSaved }: Props) {
  const { t, i18n } = useTranslation()
  const id = useId()
  const section = useRef<HTMLElement>(null)
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<PromptPreview>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function reset() {
    setPreview(undefined)
    setError('')
  }

  async function prepare() {
    if (busy || preview || !text.trim()) return
    setBusy(true)
    setError('')
    try {
      setPreview(await commands.previewPrompt(text.trim(), i18n.language === 'ro' ? 'ro' : 'en'))
      requestAnimationFrame(() => section.current?.scrollIntoView({ block: 'nearest' }))
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : ''
      setError(['INVALID_URL', 'INVALID_INTERVAL'].includes(code) ? 'errors.' + code : 'prompt.failed')
    } finally {
      setBusy(false)
    }
  }

  async function save(job: JobInput) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { created } = await commands.createPausedJob(job)
      onSaved(created)
    } catch (reason) {
      setError(
        reason instanceof Error && reason.message === 'jobNameConflict'
          ? 'prompt.conflict'
          : 'editor.saveFailed',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="job-prompt" aria-labelledby={id} ref={section}>
      <div className="prompt-title">
        <h2 id={id}>
          <label htmlFor={id + '-input'}>{t('prompt.title')}</label>
        </h2>
        <small id={id + '-mode'}>{t('prompt.' + mode)}</small>
      </div>
      <form
        className="prompt-input"
        onSubmit={(event) => {
          event.preventDefault()
          void prepare()
        }}
      >
        <ScanSearch size={20} aria-hidden />
        <TextEntry
          label={t('prompt.title')}
          hideLabel
          id={id + '-input'}
          maxLength={1200}
          value={text}
          readOnly={busy}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={id + '-mode'}
          placeholder={t('prompt.example')}
          onChange={(value) => {
            setText(value)
            reset()
          }}
        />
        {preview ? (
          <Button type="button" variant="icon" aria-label={t('close')} disabled={busy} onClick={reset}>
            <X size={18} />
          </Button>
        ) : (
          <Button type="submit" variant="primary" disabled={!text.trim() || busy}>
            {t(busy ? 'prompt.preparing' : 'prompt.preview')}
            <ArrowRight size={16} aria-hidden />
          </Button>
        )}
      </form>
      <div aria-live="polite" aria-busy={busy}>
        {preview && (
          <div className="prompt-preview">
            <div className="prompt-title">
              <h3>{preview.job.name}</h3>
              <small>
                {t(
                  mode === 'live' && preview.source === 'rules'
                    ? 'prompt.noAI'
                    : 'prompt.' + preview.source,
                )}
              </small>
            </div>
            <Details {...preview} />
            <div className="prompt-actions">
              <Button variant="primary" disabled={busy} onClick={() => void save(preview.job)}>
                {t(busy ? 'editor.saving' : preview.ready ? 'editor.save' : 'editor.draft')}
              </Button>
              <Button disabled={busy} onClick={() => onEdit(preview.job)}>
                {t('prompt.edit')}
              </Button>
            </div>
          </div>
        )}
      </div>
      {error && (
        <p className="warning mt-3" role="alert">
          {t(error)}
        </p>
      )}
    </section>
  )
}
