import { useId, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown from 'react-markdown'
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Link2,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import type { Field, FieldType, Filter, Job, JobInput, Locale, Value } from '../shared/types'
import { newJob, ready, validateJob } from '../shared/model'
import { renderTemplate } from '../shared/output'
import './editor.css'

const steps = ['general', 'sources', 'fields', 'schedule']
const fieldTypes: FieldType[] = [
  'text',
  'longtext',
  'number',
  'currency',
  'date',
  'boolean',
  'url',
  'enum',
]
const coreKeys = ['title', 'url', 'price', 'summary']
const intervals = { 15: 'minute15', 60: 'hourly', 360: 'hours6', 1440: 'daily', 10080: 'weekly' }

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="btn icon je-action"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function operators(type: FieldType): Filter['op'][] {
  if (['text', 'longtext', 'url'].includes(type)) return ['contains', 'excludes', 'eq']
  if (['number', 'currency', 'date'].includes(type)) return ['eq', 'gte', 'lte']
  return ['eq']
}

export function FilterEditor({
  filters,
  fields,
  onChange,
}: {
  filters: Filter[]
  fields: Field[]
  onChange: (filters: Filter[]) => void
}) {
  const { t } = useTranslation()
  const available = fields.filter(
    (f, i) => f.key && f.label && fields.findIndex((item) => item.key === f.key) === i,
  )
  const initial = available.find((f) => f.key === 'title') ?? available[0]
  const update = (index: number, patch: Partial<Filter>) =>
    onChange(filters.map((filter, i) => (i === index ? { ...filter, ...patch } : filter)))
  return (
    <div className="je-filters">
      {filters.map((filter, i) => {
        const field = available.find((f) => f.key === filter.key)
        const type = field?.type ?? 'text'
        const inputType =
          type === 'date' ? 'date' : ['currency', 'number'].includes(type) ? 'number' : 'text'
        const valueProps = {
          'aria-label': t('editor.value'),
          value: filter.value,
          required: true,
          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            update(i, { value: event.target.value }),
        }
        return (
          <div className="je-filter" key={i}>
            <select
              aria-label={t('editor.filterField')}
              value={filter.key}
              onChange={(event) => {
                const next = available.find((f) => f.key === event.target.value)
                if (next) update(i, { key: next.key, op: operators(next.type)[0], value: '' })
              }}
            >
              {available.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
            <select
              aria-label={t('editor.condition')}
              value={filter.op}
              onChange={(event) => update(i, { op: event.target.value as Filter['op'] })}
            >
              {operators(type).map((op) => (
                <option key={op} value={op}>
                  {t(
                    'editor.' +
                      (type === 'date' && op !== 'eq' ? (op === 'gte' ? 'from' : 'through') : op),
                  )}
                </option>
              ))}
            </select>
            {type === 'boolean' || type === 'enum' ? (
              <select {...valueProps}>
                <option value="">{t('editor.choose')}</option>
                {type === 'boolean' ? (
                  <>
                    <option value="true">{t('editor.yes')}</option>
                    <option value="false">{t('editor.no')}</option>
                  </>
                ) : (
                  field?.options.map((value) => <option key={value}>{value}</option>)
                )}
              </select>
            ) : (
              <input
                {...valueProps}
                type={inputType}
                step={inputType === 'number' ? 'any' : undefined}
                placeholder={t('editor.value')}
                maxLength={300}
              />
            )}
            <IconButton
              label={t('editor.removeFilter')}
              onClick={() => onChange(filters.filter((_, idx) => idx !== i))}
            >
              <X size={16} />
            </IconButton>
          </div>
        )
      })}
      {initial && filters.length < 32 && (
        <button
          type="button"
          className="btn"
          onClick={() =>
            onChange([...filters, { key: initial.key, op: operators(initial.type)[0], value: '' }])
          }
        >
          <Plus size={15} />
          {t('editor.addFilter')}
        </button>
      )}
    </div>
  )
}

type UpdateJob = (patch: Partial<JobInput>) => void
type SectionProps = { input: JobInput; update: UpdateJob }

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
        {!urls.some((url) => url.trim()) && (
          <p className="je-hint">{t(searchEnabled ? 'editor.discovery' : 'editor.needsSource')}</p>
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

function toFieldKey(label: string) {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[^a-z]+/, '')
    .slice(0, 48)
    .replace(/_+$/, '')
}

function FieldSettings({
  field,
  fields,
  change,
  locked,
  referenced,
}: {
  field: Field
  fields: Field[]
  change: (patch: Partial<Field>) => void
  locked: boolean
  referenced: boolean
}) {
  const { t } = useTranslation()
  const [autoKey, setAutoKey] = useState(!field.key)
  const isCore = coreKeys.includes(field.key) && locked
  const duplicate = field.key && fields.some((f) => f !== field && f.key === field.key)
  const keyEditable = !locked && !referenced
  function suggestedKey(label: string) {
    const base = toFieldKey(label)
    let key = base
    let i = 2
    while (key && fields.some((f) => f !== field && f.key === key)) key = base.slice(0, 44) + '_' + i++
    return key
  }
  return (
    <div className="je-field-settings">
      <div className="je-grid">
        <label>
          {t('editor.fieldName')}
          <input
            value={field.label}
            maxLength={80}
            required
            placeholder={t('editor.fieldExample')}
            autoFocus={!field.label}
            onChange={(e) =>
              change({
                label: e.target.value,
                ...(autoKey && keyEditable ? { key: suggestedKey(e.target.value) } : {}),
              })
            }
          />
        </label>
        <label>
          {t('editor.fieldType')}
          <select
            value={field.type}
            disabled={isCore || referenced}
            onChange={(e) => change({ type: e.target.value as FieldType, format: '', options: [] })}
          >
            {fieldTypes.map((type) => (
              <option key={type} value={type}>
                {t('editor.' + type)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('editor.fieldKey')}
          <input
            value={field.key}
            maxLength={48}
            required
            spellCheck={false}
            readOnly={!keyEditable}
            pattern="[a-z][a-z0-9_]*"
            placeholder={t('editor.keyExample')}
            onChange={(e) => {
              setAutoKey(false)
              change({ key: e.target.value })
            }}
          />
          {duplicate ? (
            <span role="alert">{t('editor.duplicateKey')}</span>
          ) : (
            keyEditable && <span className="je-hint">{t('editor.fieldKeyHint')}</span>
          )}
        </label>
        {field.type === 'number' && (
          <label>
            {t('editor.unit')}
            <input
              maxLength={32}
              value={field.format}
              placeholder="m²"
              onChange={(e) => change({ format: e.target.value })}
            />
          </label>
        )}
        {field.type === 'date' && (
          <label>
            {t('editor.dateFormat')}
            <select
              value={field.format || 'medium'}
              onChange={(e) => change({ format: e.target.value })}
            >
              {['short', 'medium', 'long'].map((style) => (
                <option key={style} value={style}>
                  {t('editor.' + style)}
                </option>
              ))}
            </select>
          </label>
        )}
        {field.type === 'currency' && (
          <label>
            {t('editor.currencyCode')}
            <input
              value={field.format}
              placeholder={field.key === 'price' ? t('editor.sourceCurrency') : 'EUR'}
              maxLength={3}
              list="je-currencies"
              onChange={(e) => change({ format: e.target.value.toUpperCase() })}
            />
            <datalist id="je-currencies">
              {['RON', 'EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY'].map((code) => (
                <option value={code} key={code} />
              ))}
            </datalist>
          </label>
        )}
        {field.type === 'enum' && (
          <label>
            {t('editor.options')}
            <input
              value={field.options.join(',')}
              required
              onChange={(e) => change({ options: e.target.value.split(',') })}
            />
          </label>
        )}
      </div>
      <label>
        {t('editor.fieldHint')}
        <input
          maxLength={500}
          placeholder={t('editor.hintExample')}
          value={field.hint}
          onChange={(e) => change({ hint: e.target.value })}
        />
      </label>
      <label className="je-check">
        <input
          type="checkbox"
          checked={field.required}
          disabled={isCore && ['title', 'url'].includes(field.key)}
          onChange={(e) => change({ required: e.target.checked })}
        />
        {t('editor.required')} <span className="je-hint">{t('editor.requiredHint')}</span>
      </label>
      {referenced && !isCore && <p className="je-hint">{t('editor.referenced')}</p>}
    </div>
  )
}

function Fields({ input, update, initial }: SectionProps & { initial: Field[] }) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState<number | null>(() =>
    input.fields.findIndex((field) => !field.label.trim() || !field.key),
  )
  const { fields } = input
  const referencedKeys = new Set([
    ...input.filters.map((f) => f.key),
    ...Array.from(input.template.matchAll(/\{\{\s*(\w+)\s*\}\}/g), (match) => match[1]),
  ])
  function move(index: number, offset: number) {
    const next = [...fields]
    next.splice(index + offset, 0, ...next.splice(index, 1))
    update({ fields: next })
    setExpanded(null)
  }
  function add() {
    setExpanded(fields.length)
    update({
      fields: [
        ...fields,
        {
          label: '',
          key: '',
          type: 'text',
          required: false,
          visible: true,
          format: '',
          hint: '',
          options: [],
        },
      ],
    })
  }
  return (
    <section className="je-panel">
      <header>
        <h2>{t('editor.columns')}</h2>
        <p className="je-hint">{t('editor.columnsHint')}</p>
      </header>
      <div className="je-field-list">
        {fields.map((field, i) => {
          const open = expanded === i
          const unique = fields.findIndex((f) => f.key === field.key) === i
          const original = unique && initial.some((f) => f.key === field.key)
          const isCore = original && coreKeys.includes(field.key)
          const referenced = unique && referencedKeys.has(field.key)
          function change(patch: Partial<Field>) {
            update({ fields: fields.map((f, index) => (index === i ? { ...f, ...patch } : f)) })
          }
          const label = field.label || t('editor.newField')
          const action = (name: string) => t('editor.' + name) + ' · ' + label
          return (
            <div key={i} className="je-field">
              <div className="je-field-bar">
                <button
                  type="button"
                  className="je-expand"
                  aria-expanded={open}
                  onClick={() => setExpanded(open ? null : i)}
                >
                  {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  <strong>{label}</strong>
                  <span className="je-hint">{t('editor.' + field.type)}</span>
                </button>
                <div className="je-actions">
                  <IconButton label={action('up')} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp size={15} />
                  </IconButton>
                  <IconButton
                    label={action('down')}
                    disabled={i === fields.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown size={15} />
                  </IconButton>
                  <IconButton
                    label={action(field.visible ? 'hide' : 'show')}
                    onClick={() => change({ visible: !field.visible })}
                  >
                    {field.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                  </IconButton>
                  <IconButton
                    label={action('removeField')}
                    disabled={isCore || referenced}
                    onClick={() => {
                      update({ fields: fields.filter((_, idx) => idx !== i) })
                      setExpanded(null)
                    }}
                  >
                    <Trash2 size={15} />
                  </IconButton>
                </div>
              </div>
              {open && (
                <FieldSettings
                  field={field}
                  fields={fields}
                  change={change}
                  locked={original}
                  referenced={referenced}
                />
              )}
            </div>
          )
        })}
      </div>
      {fields.length < 16 && (
        <button className="btn" type="button" onClick={add}>
          <Plus size={15} />
          {t('editor.addField')}
        </button>
      )}
    </section>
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
            <Markdown
              skipHtml
              disallowedElements={['img']}
              components={{ a: ({ children }) => <span className="je-link">{children}</span> }}
            >
              {preview}
            </Markdown>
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
  searchEnabled,
  onSave,
  onCancel,
}: {
  job?: Job
  searchEnabled: boolean
  onSave: (input: JobInput) => Promise<void>
  onCancel: () => void
}) {
  const { t, i18n } = useTranslation()
  const heading = useId()
  const form = useRef<HTMLFormElement>(null)
  const [initial] = useState(() => job ?? newJob(i18n.language.startsWith('ro') ? 'ro' : 'en'))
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
