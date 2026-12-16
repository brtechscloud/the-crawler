import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fingerprint, mcpClients, newMcpToken, type McpClient, type McpKeys } from '../shared/mcp'
import type { Commands } from '../shared/types'
import { Button } from './Button'

type SetKey = NonNullable<Commands['setMcpKey']>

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
    </div>
  )
}

export function McpAccess({ keys, save }: { keys: McpKeys; save: SetKey }) {
  const { t } = useTranslation()
  return (
    <section className="border-t border-[var(--line)] py-5">
      <h2>{t('mcp.title')}</h2>
      <p>
        {t('mcp.scope')}{' '}
        <a
          className="underline"
          href="https://github.com/brtechscloud/the-crawler/blob/main/docs/mcp.md"
          target="_blank"
          rel="noreferrer"
        >
          {t('mcp.setup')}
        </a>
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
