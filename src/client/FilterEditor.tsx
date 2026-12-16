import { useTranslation } from 'react-i18next'
import { Plus, X } from 'lucide-react'
import type { Field, FieldType, Filter } from '../shared/types'
import { IconButton } from './Button'
import { TextEntry } from './TextEntry'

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
            ) : type === 'text' || type === 'longtext' ? (
              <TextEntry
                key={filter.key}
                label={t('editor.value')}
                hideLabel
                value={filter.value}
                required
                placeholder={t('editor.value')}
                maxLength={300}
                onChange={(value) => update(i, { value })}
              />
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
