import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TemplateEditor } from './TemplateEditor'
import { JobSources } from './JobSources'
import { JobSteps, steps } from './JobSteps'
import { marketplaceIntent, updateMarketplaceUrls } from '../shared/market-intent'
import { TextEntry } from './TextEntry'
import { DiscoveryNotice } from './DiscoveryNotice'
import { Fields } from './Fields'
import { AlertCircle, ArrowLeft, ArrowRight, Check } from 'lucide-react'
import type { Job, JobInput, Locale, Snapshot } from '../shared/types'
import { coreFields, newJob, ready, validateJob } from '../shared/model'
import './editor.css'

const intervals = { 15: 'minute15', 60: 'hourly', 360: 'hours6', 1440: 'daily', 10080: 'weekly' }

type UpdateJob = (patch: Partial<JobInput>) => void
export type SectionProps = { input: JobInput; update: UpdateJob }

function General({ input, update }: SectionProps) {
  const { t } = useTranslation()
  return (
    <section className="je-panel">
      <div className="je-grid">
        <TextEntry
          label={t('editor.jobName')}
          required
          name="name"
          value={input.name}
          maxLength={120}
          placeholder={t('editor.jobNameExample')}
          onChange={(name) => update({ name })}
        />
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
      <TextEntry
        label={t('editor.topic')}
        hint={t('editor.topicHint')}
        value={input.topic}
        maxLength={300}
        placeholder={t('editor.topicExample')}
        onChange={(topic) => update({ topic })}
      />
      <TextEntry
        label={t('editor.instructions')}
        optional
        rows={4}
        maxLength={2000}
        value={input.instructions}
        placeholder={t('editor.instructionsExample')}
        onChange={(instructions) => update({ instructions })}
      />
    </section>
  )
}

function Schedule({
  input,
  update,
  available,
  canActivate,
}: SectionProps & { available: boolean; canActivate: boolean }) {
  const { t } = useTranslation()
  return (
    <section className="je-panel">
      {canActivate && (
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
          <p className="je-hint">{t(available ? 'editor.manual' : 'editor.topicHint')}</p>
        </div>
      )}
      <div className="je-grid">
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
        <label>
          {t('editor.scheduleRuns')}
          <input
            type="number"
            min={1}
            max={365}
            aria-label={t('editor.scheduleRuns')}
            placeholder={t('editor.noLimit')}
            value={input.scheduleRuns ?? ''}
            onChange={(e) =>
              update({ scheduleRuns: e.target.value ? Number(e.target.value) : undefined })
            }
          />
          <span className="je-hint">{t('editor.runsHint')}</span>
        </label>
      </div>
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
    </section>
  )
}

function inRange(value: number, max: number) {
  return Number.isInteger(value) && value >= 1 && value <= max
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
  onEdit,
}: {
  job?: Job
  draft?: JobInput
  mode: Snapshot['mode']
  searchEnabled: boolean
  onSave: (input: JobInput) => Promise<void>
  onCancel: () => void
  onEdit?: () => void
}) {
  const { t, i18n } = useTranslation()
  const heading = useId()
  const form = useRef<HTMLFormElement>(null)
  const [initial] = useState(() => job ?? draft ?? newJob(i18n.language.startsWith('ro') ? 'ro' : 'en'))
  const [input, setInput] = useState<JobInput>(initial)
  const previousTopic = useRef(initial.topic)
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const clean = { ...input, urls: input.urls.map((url) => url.trim()).filter(Boolean) }
  const localDraft =
    mode === 'demo' &&
    (!job?.demoSample || job.topic !== clean.topic || job.urls.join('\n') !== clean.urls.join('\n'))
  const available = ready(clean, searchEnabled) && !localDraft
  const canActivate = !draft && !localDraft
  const last = step === steps.length - 1
  function update(patch: Partial<JobInput>) {
    onEdit?.()
    if (patch.topic !== undefined && marketplaceIntent(patch.topic).query) {
      const urls = updateMarketplaceUrls(previousTopic.current, input.urls, patch.topic)
      previousTopic.current = patch.topic
      patch = { ...patch, urls }
    }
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
    if (clean.resultLimit !== undefined && !inRange(clean.resultLimit, 45)) {
      go(1)
      setError(t('editor.limitHint'))
      return
    }
    if (clean.scheduleRuns !== undefined && !inRange(clean.scheduleRuns, 365)) {
      go(3)
      setError(t('editor.runsHint'))
      return
    }
    setSaving(true)
    try {
      const enabled = canActivate && available && clean.enabled
      await onSave(validateJob({ ...clean, enabled }, searchEnabled))
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : ''
      if (Object.hasOwn(stepForError, code)) go(stepForError[code])
      if (code === 'jobNameConflict') go(0)
      setError(
        code === 'jobNameConflict'
          ? t('prompt.conflict')
          : i18n.exists('errors.' + code)
            ? t('errors.' + code)
            : t('editor.saveFailed'),
      )
    } finally {
      setSaving(false)
    }
  }
  return (
    <form
      className="job-editor"
      ref={form}
      aria-labelledby={draft ? undefined : heading}
      aria-label={draft ? t('prompt.review') : undefined}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (draft) return
        if (last) void save()
        else go(step + 1)
      }}
    >
      {!draft && (
        <div className="je-between">
          <h1 id={heading}>{t(job ? 'editor.edit' : 'editor.new')}</h1>
          <button type="button" className="btn" disabled={saving} onClick={onCancel}>
            {t('editor.cancel')}
          </button>
        </div>
      )}
      <fieldset disabled={saving}>
        <JobSteps step={step} go={go} draft={draft ? clean : undefined} searchEnabled={searchEnabled} />
        {error && (
          <div role="alert" className="je-error">
            <AlertCircle size={16} />
            {error}
          </div>
        )}
        {step === 0 && <General input={input} update={update} />}
        {step === 1 && <JobSources input={input} update={update} searchEnabled={searchEnabled} />}
        {step === 2 && (
          <>
            <Fields
              input={input}
              initial={job?.fields ?? coreFields(initial.language)}
              update={update}
            />
            <TemplateEditor input={input} update={update} />
          </>
        )}
        {step === 3 && (
          <Schedule input={input} update={update} available={available} canActivate={canActivate} />
        )}
        {searchEnabled && !localDraft && !clean.urls.length && <DiscoveryNotice mode={mode} />}
        <div className="je-footer">
          {localDraft ? (
            <p className="je-hint">
              {t('editor.localDraft')}{' '}
              <a href="/live" className="link">
                {t('owner')}
              </a>
            </p>
          ) : draft ? (
            <p className="je-hint">{t(available ? 'prompt.check' : 'editor.needsSource')}</p>
          ) : null}
          {!draft && step > 0 && (
            <button type="button" className="btn" onClick={() => go(step - 1)}>
              <ArrowLeft size={15} />
              {t('editor.previous')}
            </button>
          )}
          <div className="je-actions">
            {draft && (
              <button type="button" className="btn" onClick={onCancel}>
                {t('editor.cancel')}
              </button>
            )}
            <button
              type="button"
              className={'btn' + (draft || last ? ' primary' : '')}
              onClick={() => void save()}
            >
              <Check size={16} />
              {t(
                saving
                  ? 'editor.saving'
                  : localDraft || (!available && !searchEnabled)
                    ? 'editor.draft'
                    : 'editor.save',
              )}
            </button>
            {!draft && !last && (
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
