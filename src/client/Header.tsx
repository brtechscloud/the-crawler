import { useRef, useState } from 'react'
import { Globe2, Menu, Settings2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Snapshot } from '../shared/types'
import logo from '../../brand/logo.svg'
import { Button } from './Button'

const sections = ['overview', 'jobs', 'results', 'history', 'archive', 'seo'] as const
export type Page = (typeof sections)[number] | 'settings' | 'edit'

export function Language() {
  const { t, i18n } = useTranslation()
  return (
    <label className="language">
      <Globe2 size={19} aria-hidden />
      <select
        aria-label={t('language')}
        value={i18n.language}
        onChange={(e) => void i18n.changeLanguage(e.target.value)}
      >
        <option value="ro">RO</option>
        <option value="en">EN</option>
      </select>
    </label>
  )
}

export function AppHeader({
  page,
  mode,
  open,
  showMonitor,
}: {
  page: Page
  mode: Snapshot['mode']
  open: (p: Page) => void
  showMonitor: boolean
}) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  function navigate(target: Page) {
    setExpanded(false)
    open(target)
  }
  return (
    <header
      className="mast"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && expanded) {
          setExpanded(false)
          trigger.current?.focus()
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false)
      }}
    >
      <div className="wrap">
        <button className="wordmark" onClick={() => navigate('overview')}>
          <img src={logo} alt="The Crawler" />
        </button>
        <button
          ref={trigger}
          className="menu-toggle btn icon"
          aria-label={t('menu')}
          title={t('menu')}
          aria-expanded={expanded}
          aria-controls="primary-nav"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav id="primary-nav" aria-label={t('menu')} data-expanded={expanded}>
          {sections
            .filter((section) => section !== 'seo' || showMonitor)
            .map((section) => (
              <button
                key={section}
                aria-current={(page === 'edit' ? 'jobs' : page) === section ? 'page' : undefined}
                onClick={() => navigate(section)}
              >
                {section === 'seo' ? 'SEO' : t(section)}
              </button>
            ))}
        </nav>
        <div className="utilities">
          <button
            className="mode"
            data-short={mode === 'demo' ? 'Demo' : mode === 'mock' ? 'Local' : 'Live'}
            aria-label={t(mode)}
            title={t(mode + 'Hint')}
            onClick={() => navigate('settings')}
          >
            <i />
            {t(mode)}
          </button>
          <Language />
          <Button
            variant="icon"
            title={t('settings')}
            aria-label={t('settings')}
            aria-current={page === 'settings' ? 'page' : undefined}
            onClick={() => navigate('settings')}
          >
            <Settings2 size={22} />
          </Button>
        </div>
      </div>
    </header>
  )
}
