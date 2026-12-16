import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronRight, Copy } from 'lucide-react'
import { fingerprint, mcpClients, newMcpToken, type McpClient, type McpKeys } from '../shared/mcp'
import type { Commands } from '../shared/types'
import { Button } from './Button'

type SetKey = NonNullable<Commands['setMcpKey']>

function CopySnippet({ text, command = false }: { text: string; command?: boolean }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3 rounded-lg bg-white p-3">
      {command ? (
        <code className="flex-1 basis-96 font-(family-name:--tc-mono) text-[13px] wrap-anywhere select-all">
          {text}
        </code>
      ) : (
        <blockquote className="flex-1 basis-96">{text}</blockquote>
      )}
      <Button type="button" onClick={copy} onBlur={() => setStatus('idle')} aria-live="polite">
        {status === 'copied' ? <Check size={15} /> : <Copy size={15} />}
        {t(status === 'copied' ? 'mcp.copied' : command ? 'mcp.copyCommand' : 'mcp.copyPrompt')}
      </Button>
      {status === 'failed' && <span role="alert">{t('mcp.snippetFailed')}</span>}
    </div>
  )
}

function SetupLink() {
  const { t, i18n } = useTranslation()
  const anchor = i18n.language === 'ro' ? '#conectarea-aplicației' : '#connect-once-per-client'
  return (
    <a
      className="underline"
      href={'https://github.com/brtechscloud/the-crawler/blob/main/docs/mcp.md' + anchor}
      target="_blank"
      rel="noreferrer"
    >
      {t('mcp.setup')}
    </a>
  )
}

export function McpGuide({ demo = false }: { demo?: boolean }) {
  const { t, i18n } = useTranslation()
  const command = `codex mcp add crawler --url ${location.origin}/mcp --bearer-token-env-var CRAWLER_CODEX_TOKEN`
  return (
    <details
      className={
        demo ? 'group mt-8 border-t border-[var(--line)] pt-3 text-sm' : 'group mt-2 max-w-3xl text-sm'
      }
    >
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 py-2 font-medium text-[var(--teal)]">
        <ChevronRight className="group-open:rotate-90" size={16} />
        {t(demo ? 'mcp.demoTitle' : 'mcp.codexGuide')}
      </summary>
      {demo ? (
        <p className="max-w-3xl leading-6">
          {t('mcp.demoInfo')} <SetupLink />
        </p>
      ) : (
        <ol className="list-decimal space-y-3 pl-5 leading-6 marker:text-[var(--teal)]">
          <li className="wrap-anywhere">{t('mcp.codexKey')}</li>
          <li>
            {t('mcp.codexRegister')}
            <CopySnippet command text={command} />
          </li>
          <li>{t('mcp.codexVerify')}</li>
        </ol>
      )}
      {!demo && <h3 className="mt-4">{t('mcp.tryPrompt')}</h3>}
      <CopySnippet key={i18n.language} text={t('mcp.codexPrompt')} />
    </details>
  )
}

function ClientKey({ client, expires, save }: { client: McpClient; expires?: number; save: SetKey }) {
  const { t, i18n } = useTranslation()
  const name = client === 'codex' ? 'Codex' : 'Claude Code'
  const [issued, setIssued] = useState<{ token: string; expiresAt: number }>()
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const active = expires && expires > Date.now()
  const key = issued && issued.expiresAt === expires ? issued.token : ''
  async function changeAccess() {
    if (active && !confirm(t('mcp.confirm', { client: name }))) return
    setBusy(true)
    setCopied(false)
    setError('')
    try {
      const token = active ? '' : newMcpToken()
      const expiresAt = await save(client, token ? await fingerprint(token) : null)
      setIssued(expiresAt ? { token, expiresAt } : undefined)
    } catch {
      setError(t('mcp.failed'))
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(key)
      setCopied(true)
    } catch {
      setError(t('mcp.copyFailed'))
    }
  }

  return (
    <div role="group" aria-label={name} className="mt-4">
      <div className="flex items-center justify-between gap-3">
        <span>
          {name}
          {active && (
            <small className="muted block">
              {t('mcp.expires', { date: new Date(expires).toLocaleDateString(i18n.language) })}
            </small>
          )}
        </span>
        <Button disabled={busy} onClick={changeAccess}>
          {t(active ? 'mcp.revoke' : 'mcp.issue')}
        </Button>
      </div>
      {key && active && (
        <div>
          <p role="status">{t('mcp.once')}</p>
          <input
            aria-label={t('mcp.key', { client: name })}
            className="my-2 w-full font-mono text-sm"
            type="password"
            readOnly
            autoComplete="off"
            value={key}
            onFocus={(event) => event.target.select()}
          />
          <div className="flex gap-2">
            <Button onClick={copy}>{t(copied ? 'mcp.copied' : 'mcp.copy')}</Button>
            <Button onClick={() => setIssued(undefined)}>{t('mcp.done')}</Button>
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {client === 'codex' && <McpGuide />}
    </div>
  )
}

export function McpAccess({ keys, save }: { keys: McpKeys; save: SetKey }) {
  const { t } = useTranslation()
  return (
    <section className="border-t border-[var(--line)] py-5">
      <h2>{t('mcp.title')}</h2>
      <p>
        {t('mcp.scope')} <SetupLink />
      </p>
      <p>
        <code>{location.origin}/mcp</code>
      </p>
      {mcpClients.map((client) => (
        <ClientKey key={client} client={client} expires={keys[client]} save={save} />
      ))}
    </section>
  )
}
