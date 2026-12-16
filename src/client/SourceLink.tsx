import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Field } from '../shared/types'
import { safeLink } from './TemplateMarkdown'

export function SourceLink({ url, children }: { url?: string; children: ReactNode }) {
  const { t } = useTranslation()
  const href = safeLink(url)
  if (!href) return children

  return (
    <a
      href={href}
      className="source-link"
      target="_blank"
      rel="noopener noreferrer"
      title={t('items.source')}
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </a>
  )
}

interface FieldProps {
  field: Field
  text: string
  source?: string
  compact?: boolean
}

export function ListingField({ field, text, source, compact }: FieldProps) {
  if (!text) return '—'
  if (field.key === 'title') return <SourceLink url={source}>{text}</SourceLink>
  if (field.type !== 'url') return text
  return (
    <SourceLink url={source ? text : undefined}>
      {compact ? URL.parse(text)?.hostname || '—' : text}
    </SourceLink>
  )
}
