import type { Locale } from '../shared/types'

// Only the experimental, explicitly local subset of Web Speech is usable here.
interface Recognition {
  processLocally: boolean
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: (event: SpeechRecognitionEvent) => void
  onerror: (event: SpeechRecognitionErrorEvent) => void
  onend: () => void
  start(): void
  stop(): void
  abort(): void
}

interface Factory {
  new (): Recognition
  available?(options: { langs: string[]; processLocally: true }): Promise<string>
}

interface LocalRecognition {
  Engine: Factory
  lang: string
}

export type SpeechSupport = {
  locale: Locale
  result: LocalRecognition | 'unsupported' | 'unchecked' | 'unavailable' | 'pack'
}

export async function localRecognition(locale: Locale): Promise<SpeechSupport> {
  const api = window as Window & { SpeechRecognition?: Factory; webkitSpeechRecognition?: Factory }
  if (!window.isSecureContext) return { locale, result: 'unsupported' }
  const langs = locale === 'ro' ? ['ro-RO'] : ['en-US', 'en-GB']
  let result: SpeechSupport['result'] = 'unsupported'
  for (const Engine of new Set([api.SpeechRecognition, api.webkitSpeechRecognition])) {
    if (!Engine?.available) continue
    try {
      const probe = new Engine()
      if (!('processLocally' in probe)) continue
      probe.processLocally = true
      if (probe.processLocally !== true) continue
    } catch {
      continue
    }
    // A combined query returns the least available language. Check each locale separately.
    for (const lang of langs) {
      try {
        const status = await Engine.available({ langs: [lang], processLocally: true })
        if (status === 'available') return { locale, result: { Engine, lang } }
        // Browsers can hide an installed pack until a site calls install(). Never do that here.
        if (status === 'downloadable' || status === 'downloading') result = 'pack'
        else if (result !== 'pack') result = 'unavailable'
      } catch {
        if (result === 'unsupported') result = 'unchecked'
      }
    }
  }
  return { locale, result }
}

export type SpeechError = 'denied' | 'empty' | 'failed'
let cancelPrevious: (() => void) | undefined

export function listen(
  { Engine, lang }: LocalRecognition,
  finish: (text: string, error?: SpeechError) => void,
) {
  cancelPrevious?.()
  const engine = new Engine()
  if (!('processLocally' in engine)) throw new Error('Local recognition required')
  engine.lang = lang
  engine.processLocally = true
  engine.interimResults = false
  engine.continuous = true
  if (engine.processLocally !== true) throw new Error('Local recognition required')

  const events = new AbortController()
  const options = { signal: events.signal }
  let transcript = ''
  let stopping = false
  let deadline: number
  function close(text: string, error?: SpeechError, abort = false) {
    if (events.signal.aborted) return
    events.abort()
    clearTimeout(deadline)
    cancelPrevious = undefined
    if (abort) {
      try {
        engine.abort()
      } catch {
        // Some implementations have already shut down after an error.
      }
    }
    finish(text, error)
  }
  const cancel = () => close('', undefined, true)
  function stop() {
    if (stopping || events.signal.aborted) return
    stopping = true
    clearTimeout(deadline)
    // Allow the recognizer to deliver the last final segment after stop().
    deadline = window.setTimeout(() => close(transcript, transcript ? undefined : 'empty', true), 3000)
    try {
      engine.stop()
    } catch {
      close('', 'failed', true)
    }
  }
  engine.onresult = ({ results }) => {
    if (events.signal.aborted) return
    transcript = Array.from(results)
      .filter((result) => result.isFinal)
      .map((result) => result[0].transcript.trim())
      .join(' ')
      .trim()
  }
  engine.onend = () => close(transcript, transcript ? undefined : 'empty')
  engine.onerror = ({ error }) => {
    const denied = error === 'not-allowed'
    close('', denied ? 'denied' : error === 'no-speech' ? 'empty' : 'failed', true)
  }
  cancelPrevious = cancel
  window.addEventListener('pagehide', cancel, options)
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) cancel()
    },
    options,
  )
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') cancel()
    },
    options,
  )
  deadline = window.setTimeout(stop, 60_000)
  try {
    engine.start()
  } catch (error) {
    close(
      '',
      error instanceof DOMException && error.name === 'NotAllowedError' ? 'denied' : 'failed',
      true,
    )
  }
  if (!events.signal.aborted) return { stop, cancel }
}
