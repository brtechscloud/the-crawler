import { useTranslation } from 'react-i18next'

export function useTime() {
  const { i18n } = useTranslation()
  const locale = i18n.language === 'ro' ? 'ro-RO' : 'en-GB'
  const clock = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' })
  const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' })
  return { time: clock.format, stamp: (ms: number) => date.format(ms) + ' · ' + clock.format(ms) }
}
