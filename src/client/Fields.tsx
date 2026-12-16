import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Eye, EyeOff, Plus, Trash2 } from 'lucide-react'
import type { Field, FieldType } from '../shared/types'
import type { SectionProps } from './JobEditor'
import { IconButton } from './Button'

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

export function Fields({ input, update, initial }: SectionProps & { initial: Field[] }) {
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
