export const mcpEn = {
  title: 'Connect Codex or Claude',
  scope:
    'MCP clients can list jobs, preview a proposal and create paused jobs. They cannot run crawls or read results.',
  setup: 'Setup guide',
  demoTitle: 'Create jobs from Codex or Claude Code',
  demoInfo:
    'Connect your own private workspace via MCP to try this prompt. Jobs start paused. Only you can run them and see the results in the dashboard. This demo stays in your browser.',
  codexGuide: 'Set up Codex in three steps',
  codexKey:
    'Create a Codex key above and save it in a secret manager. Have the manager set CRAWLER_CODEX_TOKEN when Codex starts. Keep the key out of chats, commands and files.',
  codexRegister: 'Run this command once in a terminal. Keep the variable name as shown.',
  codexVerify:
    'Restart Codex and ask it to call list_jobs on crawler. Even an empty list confirms the connection.',
  copyCommand: 'Copy command',
  tryPrompt: 'Try this prompt in Codex',
  codexPrompt:
    'Use The Crawler to preview a job called “Biciclete București” for city bikes in Bucharest priced at most 1,500 RON. Include frame size and write summaries in Romanian. Save it paused with a six-hour interval.',
  copyPrompt: 'Copy prompt',
  snippetFailed: 'Select the text and copy it manually.',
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
  demoTitle: 'Creează joburi din Codex sau Claude Code',
  demoInfo:
    'Conectează-ți spațiul privat prin MCP ca să încerci acest exemplu. Joburile se salvează în pauză. Doar tu le poți porni și le poți vedea rezultatele în aplicație. Demo-ul rămâne în browser.',
  codexGuide: 'Configurează Codex în trei pași',
  codexKey:
    'Creează mai sus o cheie pentru Codex și salveaz-o într-un manager de parole. Configurează managerul să seteze variabila CRAWLER_CODEX_TOKEN la pornirea Codex. Nu pune cheia în chat, comenzi sau fișiere.',
  codexRegister:
    'Rulează comanda o singură dată în terminal. Păstrează numele variabilei așa cum apare aici.',
  codexVerify:
    'Repornește Codex și cere-i să apeleze list_jobs pe serverul crawler. Chiar și o listă goală confirmă conexiunea.',
  copyCommand: 'Copiază comanda',
  tryPrompt: 'Încearcă această cerere în Codex',
  codexPrompt:
    'În The Crawler, previzualizează jobul „Biciclete București”. Vreau biciclete de oraș din București cu prețul de cel mult 1.500 lei. Adaugă un câmp pentru mărimea cadrului și scrie rezumatele în română. Salvează jobul în pauză, cu un interval de șase ore.',
  copyPrompt: 'Copiază cererea',
  snippetFailed: 'Selectează textul și copiază-l manual.',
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
