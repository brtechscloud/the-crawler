import { z } from 'zod'
import { canonicalUrl, publicUrl } from '../shared/model'
import type { JobInput } from '../shared/types'

const pageLimit = 3
const searchResponse = z.object({
  results: z.array(z.object({ url: z.string() }).catch({ url: '' })),
})

type Sources =
  | { urls: string[] }
  | { error: 'INVALID_URL' | 'SOURCE_REQUIRED' | 'SEARCH_LIMIT' | 'SEARCH_EMPTY' | 'SEARCH_FAILED' }

function expand(raw: string, topic: string) {
  if (/^https:\/\/[^/?#]*\{query\}|#.*\{query\}/i.test(raw)) throw new Error('INVALID_URL')
  return publicUrl(raw.replaceAll('{query}', encodeURIComponent(topic)))
}

// No credentials, billing fallback or forwarded request headers. Search snippets
// never reach the model or the database. Only rendered pages supply evidence.
async function discover(topic: string): Promise<Sources> {
  const endpoint = new URL('https://api.mwmbl.org/api/v2/search/')
  endpoint.searchParams.set('q', topic)
  const response = await fetch(endpoint, {
    headers: { Accept: 'application/json' },
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  })
  if (response.status === 429) return { error: 'SEARCH_LIMIT' }
  if (!response.ok) return { error: 'SEARCH_FAILED' }
  const { results } = searchResponse.parse(await response.json())
  const pages = new Map<string, string>()
  for (const { url } of results) {
    try {
      const key = canonicalUrl(url)
      if (!pages.has(key)) pages.set(key, publicUrl(url))
      if (pages.size === pageLimit) break
    } catch {
      // Ignore invalid or non-public search results without losing useful ones.
    }
  }
  return pages.size ? { urls: [...pages.values()] } : { error: 'SEARCH_EMPTY' }
}

export async function resolveSources(
  { urls, topic }: Pick<JobInput, 'urls' | 'topic'>,
  searchEnabled: boolean,
): Promise<Sources> {
  if (urls.length) {
    try {
      const targets = urls.slice(0, pageLimit).map((url) => expand(url, topic))
      return { urls: [...new Set(targets)] }
    } catch {
      return { error: 'INVALID_URL' }
    }
  }
  if (!searchEnabled || !topic.trim()) return { error: 'SOURCE_REQUIRED' }
  try {
    return await discover(topic)
  } catch {
    return { error: 'SEARCH_FAILED' }
  }
}
