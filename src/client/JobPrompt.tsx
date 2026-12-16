import { lazy, Suspense, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertCircle, ArrowRight, ScanSearch, X } from 'lucide-react'
import type { Commands, PromptPreview, Snapshot } from '../shared/types'
import { Button } from './Button'
import { TextEntry } from './TextEntry'
import './prompt.css'

const JobEditor = lazy(async () => ({ default: (await import('./JobEditor')).JobEditor }))
const promptLimit = 1200
const previewErrors: Record<string, string> = {
  INVALID_URL: 'errors.INVALID_URL',
  INVALID_INTERVAL: 'prompt.invalidInterval',
  INVALID_FILTER: 'editor.limitHint',
}

interface Props {
  mode: Snapshot['mode']
  commands: Commands
  searchEnabled: boolean
  onSaved: (created: boolean) => void
}

export function JobPrompt({ mode, commands, searchEnabled, onSaved }: Props) {
  const { t, i18n } = useTranslation()
  const id = useId()
  const section = useRef<HTMLElement>(null)
  const prompt = useRef<HTMLTextAreaElement>(null)
  const edited = useRef(false)
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<PromptPreview>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const overflow = text.length - promptLimit
  const canPreview = !busy && !preview && overflow <= 0 && !!text.trim()

  function discard() {
    if (busy || (edited.current && !confirm(t('prompt.discard')))) return false
    edited.current = false
    setPreview(undefined)
    setError('')
    return true
  }

  function cancel() {
    if (discard()) prompt.current?.focus()
  }

  async function prepare() {
    if (!canPreview) return
    setBusy(true)
    setError('')
    try {
      setPreview(await commands.previewPrompt(text.trim(), i18n.language === 'ro' ? 'ro' : 'en'))
      section.current?.scrollIntoView({ block: 'start' })
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : ''
      setError(Object.hasOwn(previewErrors, code) ? previewErrors[code] : 'prompt.failed')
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
        onKeyDown={(event) => {
          if (
            event.target !== prompt.current ||
            event.key !== 'Enter' ||
            event.shiftKey ||
            event.nativeEvent.isComposing
          )
            return
          event.preventDefault()
          void prepare()
        }}
      >
        <ScanSearch size={20} aria-hidden />
        <TextEntry
          label={t('prompt.title')}
          hideLabel
          id={id + '-input'}
          dictationHelp
          textRef={prompt}
          rows={1}
          value={text}
          readOnly={busy}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={id + '-mode ' + id + '-length'}
          placeholder={t('prompt.example')}
          onChange={(value) => {
            if (discard()) setText(value)
          }}
        />
        {preview ? (
          <Button type="button" variant="icon" aria-label={t('close')} disabled={busy} onClick={cancel}>
            <X size={18} />
          </Button>
        ) : (
          <Button type="submit" variant="primary" disabled={!canPreview}>
            {t(busy ? 'prompt.preparing' : 'prompt.preview')}
            <ArrowRight size={16} aria-hidden />
          </Button>
        )}
      </form>
      <div className="prompt-meta">
        <details>
          <summary>{t('prompt.skills')}</summary>
          <ul>
            <li>{t(searchEnabled ? 'prompt.search' : 'editor.needsSource')}</li>
            <li>{t('prompt.results')}</li>
            <li>{t('prompt.repeat')}</li>
          </ul>
        </details>
        <span id={id + '-length'} className={overflow > 0 ? 'warning' : undefined}>
          {text.length} / {promptLimit}
        </span>
      </div>
      {(overflow > 0 || error) && (
        <p className="prompt-error warning" role="alert">
          <AlertCircle aria-hidden size={16} />
          {overflow > 0 ? t('prompt.tooLong', { count: overflow }) : t(error)}
        </p>
      )}
      {preview && (
        <div className="prompt-preview">
          <div className="prompt-title" role="status">
            <h3>{t('prompt.review')}</h3>
            <small>
              {t(
                mode === 'live' && preview.source === 'rules'
                  ? 'prompt.noAI'
                  : 'prompt.' + preview.source,
              )}
            </small>
          </div>
          {preview.warnings?.length ? (
            <div className="prompt-warnings">
              <AlertCircle aria-hidden size={16} />
              <ul>
                {preview.warnings.map((code) => (
                  <li key={code}>{t('prompt.warnings.' + code)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <Suspense fallback={<p role="status">{t('prompt.preparing')}</p>}>
            <JobEditor
              draft={preview.job}
              mode={mode}
              searchEnabled={searchEnabled}
              onCancel={cancel}
              onEdit={() => {
                edited.current = true
              }}
              onSave={async (input) => {
                setBusy(true)
                try {
                  const { created } = await commands.createPausedJob(input)
                  onSaved(created)
                } finally {
                  setBusy(false)
                }
              }}
            />
          </Suspense>
        </div>
      )}
    </section>
  )
}
