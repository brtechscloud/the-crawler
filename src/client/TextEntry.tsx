import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertCircle, Mic, Search, Square } from 'lucide-react'
import { listen, localRecognition, type SpeechSupport, type SpeechError } from './speech'
import './text-entry.css'

interface Props {
  label: string
  hideLabel?: boolean
  dictationHelp?: boolean
  optional?: boolean
  hint?: string
  id?: string
  'aria-describedby'?: string
  name?: string
  type?: 'text' | 'search'
  className?: string
  textRef?: RefObject<HTMLTextAreaElement | null>
  rows?: number
  autoFocus?: boolean
  autoComplete?: string
  spellCheck?: boolean
  maxLength?: number
  placeholder?: string
  required?: boolean
  readOnly?: boolean
  value: string
  onChange: (value: string) => void
}

export function TextEntry({
  label,
  hideLabel,
  dictationHelp,
  optional,
  hint,
  rows,
  textRef,
  type,
  onChange,
  ...attrs
}: Props) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'ro' ? 'ro' : 'en'
  const generated = useId()
  const id = attrs.id ?? generated
  const input = useRef<HTMLInputElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const field = rows ? (textRef ?? area) : input
  const [support, setSupport] = useState<SpeechSupport>()
  const [attempt, retry] = useState(0)
  const result = support?.locale === locale ? support.result : undefined
  const local = typeof result === 'object' ? result : undefined
  const [state, setState] = useState<SpeechError | 'long' | 'listening'>()
  const session = useRef<ReturnType<typeof listen>>(undefined)
  const change = useRef(onChange)
  useLayoutEffect(() => {
    change.current = onChange
  })
  useEffect(() => {
    let active = true
    void localRecognition(locale).then((supported) => {
      if (active) setSupport(supported)
    })
    return () => {
      active = false
    }
  }, [locale, attempt])

  // Abandon an old transcript if typing, field replacement or navigation changes its destination.
  useLayoutEffect(() => {
    setState(undefined)
    return () => session.current?.cancel()
  }, [locale, attrs.value, attrs.readOnly])

  function dictate() {
    if (session.current) {
      session.current.stop()
      return
    }
    const control = field.current
    if (!control || !local || control.readOnly || control.disabled) return
    const value = control.value
    const before = value.slice(0, control.selectionStart ?? value.length)
    const after = value.slice(control.selectionEnd ?? value.length)
    setState('listening')
    try {
      session.current = listen(local, (text, error) => {
        session.current = undefined
        setState(error)
        if (!text || control.value !== value || !control.isConnected) return
        const left = /\S$/.test(before) && !/^[.,!?]/.test(text) ? ' ' : ''
        const right = /^[\p{L}\p{N}]/u.test(after) ? ' ' : ''
        const inserted = before + left + text
        const next = inserted + right + after
        if (control.maxLength >= 0 && next.length > control.maxLength) {
          setState('long')
          return
        }
        change.current(next)
        requestAnimationFrame(() => {
          if (control.value === next) control.setSelectionRange(inserted.length, inserted.length)
        })
      })
    } catch {
      setState('failed')
    }
  }

  const listening = state === 'listening'
  const action = t(listening ? 'dictation.stop' : 'dictation.start')
  const props = {
    ...attrs,
    id,
    'aria-label': label,
    'aria-describedby': hint ? id + '-hint' : attrs['aria-describedby'],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      session.current?.cancel()
      onChange(event.target.value)
    },
  }
  return (
    <div className="text-entry">
      {!hideLabel && (
        <label htmlFor={id}>
          <span>
            {label}
            {optional && <span className="je-hint"> ({t('editor.optional')})</span>}
          </span>
        </label>
      )}
      <div
        className="entry-control"
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
            session.current?.cancel()
          }
        }}
      >
        {type === 'search' && <Search aria-hidden size={16} />}
        {rows ? (
          <textarea {...props} ref={textRef ?? area} rows={rows} />
        ) : (
          <input {...props} type={type} ref={input} />
        )}
        {local && !attrs.readOnly && (
          <button
            type="button"
            className="btn icon dictate"
            title={action}
            aria-label={action}
            aria-description={label}
            aria-controls={id}
            aria-pressed={listening}
            onClick={dictate}
          >
            {listening ? (
              <Square aria-hidden size={15} fill="currentColor" />
            ) : (
              <Mic aria-hidden size={17} />
            )}
          </button>
        )}
      </div>
      {state && (
        <span className="entry-status" role={listening ? 'status' : 'alert'}>
          {!listening && <AlertCircle aria-hidden size={14} />}
          {t('dictation.' + state)}
        </span>
      )}
      {dictationHelp &&
        !attrs.readOnly &&
        (result || attempt > 0) &&
        (!local || state === 'denied' || state === 'failed') && (
          <details className="dictation-help">
            <summary>{t('dictation.help')}</summary>
            {!local && <p role="status">{t('dictation.' + (result || 'checking'))}</p>}
            <p>{t(/Windows/.test(navigator.userAgent) ? 'dictation.windows' : 'dictation.keyboard')}</p>
            <button
              type="button"
              disabled={!result}
              onClick={() => {
                setState(undefined)
                setSupport(undefined)
                retry(attempt + 1)
              }}
            >
              {t('dictation.retry')}
            </button>
          </details>
        )}
      {hint && (
        <span id={id + '-hint'} className="je-hint">
          {hint}
        </span>
      )}
    </div>
  )
}
