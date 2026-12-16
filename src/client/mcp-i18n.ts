export const mcpEn = {
  title: 'Connect Codex or Claude',
  scope:
    'MCP clients can list jobs, preview a proposal and create paused jobs. They cannot run crawls or read results.',
  setup: 'Setup guide',
  issue: 'Create key',
  revoke: 'Revoke',
  expires: 'Valid until {{date}}',
  key: 'Access key for {{client}}',
  confirm: 'Revoke access for {{client}}? It will need a new key to reconnect.',
  once: 'Save this key in a secret manager now. It cannot be shown again. Never paste it into a chat.',
  copied: 'Copied',
  copy: 'Copy key',
  done: 'Done',
  failed: 'Could not change access. Please retry.',
  copyFailed: 'Select the key and copy it manually.',
}

export const mcpRo: typeof mcpEn = {
  title: 'Conectează Codex sau Claude',
  scope:
    'Clienții MCP pot lista joburile, verifica o propunere și crea joburi în pauză. Nu pot porni rulări sau citi rezultate.',
  setup: 'Ghid de conectare',
  issue: 'Creează cheie',
  revoke: 'Revocă',
  expires: 'Valabilă până la {{date}}',
  key: 'Cheie de acces pentru {{client}}',
  confirm: 'Revoci accesul pentru {{client}}? La reconectare va fi necesară o cheie nouă.',
  once: 'Salvează acum cheia într-un manager de parole. Nu va mai fi afișată. Nu o introduce în chat.',
  copied: 'Copiată',
  copy: 'Copiază cheia',
  done: 'Gata',
  failed: 'Nu am putut modifica accesul. Încearcă din nou.',
  copyFailed: 'Selectează cheia și copiaz-o manual.',
}
