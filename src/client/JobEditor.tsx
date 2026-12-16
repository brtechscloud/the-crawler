import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TemplateMarkdown } from './TemplateMarkdown'
import { IconButton } from './Button'
import { FilterEditor } from './FilterEditor'
import { DiscoveryNotice } from './DiscoveryNotice'
import { Fields } from './Fields'
import { AlertCircle, ArrowLeft, ArrowRight, Check, Link2, Plus, X } from 'lucide-react'
import type { FieldType, Job, JobInput, Locale, Snapshot, Value } from '../shared/types'
import { newJob, ready, validateJob } from '../shared/model'
import { renderTemplate } from '../shared/output'
import './editor.css'

const steps = ['general', 'sources', 'fields', 'schedule']
const intervals = { 15: 'minute15', 60: 'hourly', 360: 'hours6', 1440: 'daily', 10080: 'weekly' }

type UpdateJob = (patch: Partial<JobInput>) => void
export type SectionProps = { input: JobInput; update: UpdateJob }

function General({ input, update }: SectionProps) {
  const { t } = useTranslation()
  return (
    <section className="je-panel">
      <div className="je-grid">
        <label>
          {t('editor.jobName')}
          <input
            required
            name="name"
            value={input.name}
            maxLength={120}
            placeholder={t('editor.jobNameExample')}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <label>
          {t('editor.language')}
          <select
            value={input.language}
            onChange={(e) => update({ language: e.target.value as Locale })}
          >
            <option value="en">English</option>
            <option value="ro">Română</option>
          </select>
          <span className="je-hint">{t('editor.languageHint')}</span>
        </label>
      </div>
      <label>
        {t('editor.topic')}
        <input
          value={input.topic}
          aria-label={t('editor.topic')}
          maxLength={300}
          placeholder={t('editor.topicExample')}
          onChange={(e) => update({ topic: e.target.value })}
        />
        <span className="je-hint">{t('editor.topicHint')}</span>
      </label>
      <label>
        <span>
          {t('editor.instructions')} <span className="je-hint">({t('editor.optional')})</span>
        </span>
        <textarea
          rows={4}
          maxLength={2000}
          value={input.instructions}
          placeholder={t('editor.instructionsExample')}
          onChange={(e) => update({ instructions: e.target.value })}
        />
      </label>
    </section>
  )
}

function Sources({ input, update, searchEnabled }: SectionProps & { searchEnabled: boolean }) {
  const { t } = useTranslation()
  const urls = input.urls.length ? input.urls : ['']
  return (
    <>
      <section className="je-panel">
        <header>
          <h2>{t('editor.pages')}</h2>
          <p className="je-hint">{t('editor.urlsHint')}</p>
        </header>
        <div className="je-stack">
          {urls.map((url, i) => (
            <div className="je-source" key={i}>
              <Link2 size={16} aria-hidden />
              <input
                type="url"
                maxLength={2048}
                aria-label={t('editor.sourceUrl', { number: i + 1 })}
                value={url}
                placeholder="https://example.com/search?q={query}"
                spellCheck={false}
                inputMode="url"
                onChange={(e) =>
                  update({ urls: urls.map((item, index) => (index === i ? e.target.value : item)) })
                }
              />
              {(url || urls.length > 1) && (
                <IconButton
                  label={t('editor.removeSource')}
                  onClick={() => update({ urls: urls.filter((_, index) => index !== i) })}
                >
                  <X size={16} />
                </IconButton>
              )}
            </div>
          ))}
          {urls.length < 3 && (
            <button className="btn" type="button" onClick={() => update({ urls: [...urls, ''] })}>
              <Plus size={15} />
              {t('editor.addSource')}
            </button>
          )}
        </div>
        {!searchEnabled && !urls.some((url) => url.trim()) && (
          <p className="je-hint">{t('editor.needsSource')}</p>
        )}
      </section>
      <section className="je-panel">
        <header>
          <h2>{t('editor.filterHeading')}</h2>
          <p className="je-hint">{t('editor.filterHint')}</p>
        </header>
        <FilterEditor
          filters={input.filters}
          fields={input.fields}
          onChange={(filters) => update({ filters })}
        />
      </section>
    </>
  )
}

function TemplateEditor({ input, update }: SectionProps) {
  const { t, i18n } = useTranslation()
  const text = useRef<HTMLTextAreaElement>(null)
  function insert(key: string) {
    const area = text.current
    if (!area) return
    const token = '{{' + key + '}}'
    const cursor = area.selectionStart + token.length
    const template =
      input.template.slice(0, area.selectionStart) + token + input.template.slice(area.selectionEnd)
    if (template.length > 4000) return
    update({ template })
    area.focus()
    requestAnimationFrame(() => area.setSelectionRange(cursor, cursor))
  }
  const sample: Record<FieldType, Value> = {
    text: t('editor.previewTitle'),
    longtext: t('editor.previewSummary'),
    date: '2026-12-16',
    number: 75,
    currency: 1250,
    boolean: true,
    url: 'https://example.com',
    enum: null,
  }
  const values = Object.fromEntries(
    input.fields.map((f) => [
      f.key,
      f.type === 'enum'
        ? (f.options[0] ?? '')
        : f.type === 'text' && f.key !== 'title'
          ? f.label
          : sample[f.type],
    ]),
  )
  const preview = renderTemplate(input, values, i18n.language.startsWith('ro') ? 'ro' : 'en')
  return (
    <section className="je-panel">
      <div className="je-between">
        <h2>{t('editor.template')}</h2>
        <select
          aria-label={t('editor.templateType')}
          value={input.templateType}
          onChange={(e) => update({ templateType: e.target.value as JobInput['templateType'] })}
        >
          <option value="markdown">Markdown</option>
          <option value="text">{t('editor.text')}</option>
        </select>
      </div>
      <div className="je-stack">
        <p className="je-hint">{t('editor.templateHint')}</p>
        <div className="je-chips">
          {input.fields.map(
            (field, index) =>
              field.key && (
                <button type="button" key={index} className="je-token" onClick={() => insert(field.key)}>
                  {'{{' + field.key + '}}'}
                </button>
              ),
          )}
        </div>
      </div>
      <div className="je-grid">
        <textarea
          className="je-template"
          ref={text}
          value={input.template}
          rows={7}
          maxLength={4000}
          aria-label={t('editor.template')}
          onChange={(e) => update({ template: e.target.value })}
          spellCheck={false}
        />
        <div className="je-preview">
          <p className="je-hint">{t('editor.preview')}</p>
          {!preview.trim() ? (
            <p>{t('editor.emptyPreview')}</p>
          ) : input.templateType === 'text' ? (
            <p className="je-plain">{preview}</p>
          ) : (
            <TemplateMarkdown>{preview}</TemplateMarkdown>
          )}
        </div>
      </div>
    </section>
  )
}

function Schedule({
  input,
  update,
  available,
  searchEnabled,
}: SectionProps & { available: boolean; searchEnabled: boolean }) {
  const { t } = useTranslation()
  return (
    <section className="je-panel">
      <div className="je-stack">
        <label className="je-check">
          <input
            type="checkbox"
            checked={input.enabled && available}
            disabled={!available}
            onChange={(e) => update({ enabled: e.target.checked })}
          />
          {t('editor.enabled')}
        </label>
        <p className="je-hint">
          {t(
            available
              ? 'editor.manual'
              : searchEnabled || input.urls.some((url) => url.includes('{query}'))
                ? 'editor.topicHint'
                : 'editor.needsSource',
          )}
        </p>
      </div>
      {input.enabled && available && (
        <>
          <label>
            {t('editor.interval')}
            <input
              type="number"
              aria-label={t('editor.interval')}
              min={1}
              max={43200}
              required
              value={input.intervalMinutes || ''}
              onChange={(e) => update({ intervalMinutes: Number(e.target.value) })}
            />
            <span className="je-hint">{t('editor.intervalHint')}</span>
          </label>
          <div className="je-chips">
            {Object.entries(intervals).map(([minutes, label]) => (
              <button
                type="button"
                key={minutes}
                aria-pressed={Number(minutes) === input.intervalMinutes}
                className="btn"
                onClick={() => update({ intervalMinutes: Number(minutes) })}
              >
                {t('editor.' + label)}
              </button>
            ))}
          </div>
          <p className="je-hint">{t('editor.scheduleHint')}</p>
        </>
      )}
    </section>
  )
}

const stepForError: Record<string, number> = {
  INVALID_JOB: 0,
  INVALID_URL: 1,
  INVALID_FILTER: 1,
  SOURCE_REQUIRED: 1,
  INVALID_FIELD: 2,
  INVALID_TEMPLATE: 2,
  INVALID_INTERVAL: 3,
}

export function JobEditor({
  job,
  draft,
  mode,
  searchEnabled,
  onSave,
  onCancel,
}: {
  job?: Job
  draft?: JobInput
  mode: Snapshot['mode']
  searchEnabled: boolean
  onSave: (input: JobInput) => Promise<void>
  onCancel: () => void
}) {
  const { t, i18n } = useTranslation()
  const heading = useId()
  const form = useRef<HTMLFormElement>(null)
  const [initial] = useState(() => job ?? draft ?? newJob(i18n.language.startsWith('ro') ? 'ro' : 'en'))
  const [input, setInput] = useState<JobInput>(initial)
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const clean = { ...input, urls: input.urls.map((url) => url.trim()).filter(Boolean) }
  const available = ready(clean, searchEnabled)
  const last = step === steps.length - 1
  function update(patch: Partial<JobInput>) {
    setInput((current) => ({ ...current, ...patch }))
    setError('')
  }
  function go(to: number) {
    setStep(to)
    setError('')
    form.current?.scrollIntoView({ block: 'start' })
  }
  async function save() {
    if (saving) return
    setSaving(true)
    try {
      const enabled = available && clean.enabled
      const intervalMinutes =
        enabled ||
        (Number.isInteger(clean.intervalMinutes) &&
          clean.intervalMinutes >= 1 &&
          clean.intervalMinutes <= 43200)
          ? clean.intervalMinutes
          : initial.intervalMinutes
      const validated = validateJob({ ...clean, enabled, intervalMinutes }, searchEnabled)
      await onSave(validated)
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : ''
      if (Object.hasOwn(stepForError, code)) go(stepForError[code])
      setError(i18n.exists('errors.' + code) ? t('errors.' + code) : t('editor.saveFailed'))
    } finally {
      setSaving(false)
    }
  }
  return (
    <form
      className="job-editor"
      ref={form}
      aria-labelledby={heading}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (last) void save()
        else go(step + 1)
      }}
    >
      <div className="je-between">
        <h1 id={heading}>{t(job ? 'editor.edit' : 'editor.new')}</h1>
        <button type="button" className="btn" disabled={saving} onClick={onCancel}>
          {t('editor.cancel')}
        </button>
      </div>
      <fieldset disabled={saving}>
        <div className="je-steps">
          {steps.map((key, i) => (
            <button
              type="button"
              key={key}
              aria-current={i === step ? 'step' : undefined}
              onClick={() => go(i)}
            >
              <span>{i + 1}</span>
              {t('editor.' + key)}
            </button>
          ))}
        </div>
        {error && (
          <div role="alert" className="je-error">
            <AlertCircle size={16} />
            {error}
          </div>
        )}
        {step === 0 && <General input={input} update={update} />}
        {step === 1 && <Sources input={input} update={update} searchEnabled={searchEnabled} />}
        {step === 2 && (
          <>
            <Fields input={input} initial={initial.fields} update={update} />
            <TemplateEditor input={input} update={update} />
          </>
        )}
        {step === 3 && (
          <Schedule input={input} update={update} available={available} searchEnabled={searchEnabled} />
        )}
        {searchEnabled && !clean.urls.length && <DiscoveryNotice mode={mode} />}
        <div className="je-footer">
          {step > 0 && (
            <button type="button" className="btn" onClick={() => go(step - 1)}>
              <ArrowLeft size={15} />
              {t('editor.previous')}
            </button>
          )}
          <div className="je-actions">
            <button
              type="button"
              className={'btn' + (last ? ' primary' : '')}
              onClick={() => void save()}
            >
              <Check size={16} />
              {t(
                saving ? 'editor.saving' : !available && !searchEnabled ? 'editor.draft' : 'editor.save',
              )}
            </button>
            {!last && (
              <button type="submit" className="btn primary">
                {t('editor.next')}
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>
      </fieldset>
    </form>
  )
}
