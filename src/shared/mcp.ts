export const mcpClients = ['codex', 'claude'] as const
export type McpClient = (typeof mcpClients)[number]
export type McpKeys = Partial<Record<McpClient, number>>

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('')
}

// Only the browser generates the credential. The agent stores the fingerprint.
export function newMcpToken() {
  return 'tc_mcp_' + hex(crypto.getRandomValues(new Uint8Array(32)))
}

export async function fingerprint(token: string) {
  const bytes = new TextEncoder().encode(token)
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
}
