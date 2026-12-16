import { useTranslation } from 'react-i18next'
import type { Snapshot } from '../shared/types'

export function DiscoveryNotice({ mode, id }: { mode: Snapshot['mode']; id?: string }) {
  const { t } = useTranslation()
  return (
    <p id={id} className="muted text-[13px] leading-5">
      {mode === 'live' ? (
        <>
          {t('discovery')}{' '}
          <a
            href="https://developer.mwmbl.org/"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--teal)] underline underline-offset-2"
          >
            {t('discoveryLimits')}
          </a>
        </>
      ) : (
        t('simulatedSearch')
      )}
    </p>
  )
}
