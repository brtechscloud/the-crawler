import { useTranslation } from 'react-i18next'
import { Link2, Plus, X } from 'lucide-react'
import { suggestMarketplaceUrls } from '../shared/market-intent'
import { marketplace } from '../shared/marketplaces'
import { IconButton } from './Button'
import { FilterEditor } from './FilterEditor'
import type { SectionProps } from './JobEditor'

export function sourceLabel(url: string) {
  const market = marketplace(url)
  if (market) return market === 'olx' ? 'OLX' : 'Publi24'
  return URL.parse(url)?.hostname.replace(/^www\./, '') ?? '—'
}

export function JobSources({ input, update, searchEnabled }: SectionProps & { searchEnabled: boolean }) {
  const { t } = useTranslation()
  const urls = input.urls.length ? input.urls : ['']
  const empty = !urls.some((url) => url.trim())
  const suggestions = searchEnabled && empty ? suggestMarketplaceUrls(input.topic) : []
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
        {suggestions.length > 0 && (
          <button type="button" className="link" onClick={() => update({ urls: suggestions })}>
            <Plus size={15} aria-hidden />
            {t('editor.suggestSources', { sources: suggestions.map(sourceLabel).join(' · ') })}
          </button>
        )}
        {!searchEnabled && empty && <p className="je-hint">{t('editor.needsSource')}</p>}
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
        <div className="je-grid">
          <label>
            {t('editor.resultLimit')}
            <input
              type="number"
              min={1}
              max={45}
              aria-label={t('editor.resultLimit')}
              placeholder={t('editor.noLimit')}
              value={input.resultLimit ?? ''}
              onChange={(e) =>
                update({ resultLimit: e.target.value ? Number(e.target.value) : undefined })
              }
            />
            <span className="je-hint">{t('editor.limitHint')}</span>
          </label>
          <div className="je-stack">
            <label className="je-check">
              <input
                type="checkbox"
                checked={input.newestFirst ?? false}
                onChange={(e) => update({ newestFirst: e.target.checked || undefined })}
              />
              {t('editor.newestFirst')}
            </label>
            <p className="je-hint">{t('prompt.warnings.newest')}</p>
          </div>
        </div>
      </section>
    </>
  )
}
