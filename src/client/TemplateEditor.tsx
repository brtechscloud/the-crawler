import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { renderTemplate } from '../shared/output'
import type { FieldType, JobInput, Value } from '../shared/types'
import type { SectionProps } from './JobEditor'
import { TemplateMarkdown } from './TemplateMarkdown'
import { TextEntry } from './TextEntry'

export function TemplateEditor({ input, update }: SectionProps) {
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
        <TextEntry
          className="je-template"
          textRef={text}
          value={input.template}
          rows={7}
          maxLength={4000}
          label={t('editor.template')}
          hideLabel
          onChange={(template) => update({ template })}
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
