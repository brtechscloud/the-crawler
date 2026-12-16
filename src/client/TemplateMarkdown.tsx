import { lazy, Suspense } from 'react'
import { publicUrl } from '../shared/model'

const Markdown = lazy(() => import('react-markdown'))

export function safeLink(href?: string) {
  try {
    return href && publicUrl(href)
  } catch {
    return undefined
  }
}

export function TemplateMarkdown({ children, links = false }: { children: string; links?: boolean }) {
  return (
    <Suspense fallback={<p>{children}</p>}>
      <Markdown
        skipHtml
        disallowedElements={['img']}
        components={{
          a: ({ href, children }) => {
            const dest = links && safeLink(href)
            return dest ? (
              <a href={dest} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span className="je-link">{children}</span>
            )
          },
        }}
      >
        {children}
      </Markdown>
    </Suspense>
  )
}
