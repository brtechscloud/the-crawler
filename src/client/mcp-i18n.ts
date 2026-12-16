export const mcpEn = {
  title: 'Connect Codex or Claude',
  scope:
    'Use list_skills to check limits and prepare_job to draft a search. MCP can preview, list and save paused jobs. Only the dashboard can run jobs or read results.',
  setup: 'Setup guide',
  demoTitle: 'Create jobs from Codex or Claude Code',
  demoInfo:
    'Connect your private workspace via MCP. Try list_skills, then prepare_job to suggest sources. Neither tool calls Workers AI or opens pages. Live runs check up to three pages within your Cloudflare quotas. This demo stays in your browser.',
  codexGuide: 'Set up Codex in three steps',
  codexKey:
    'Create a Codex key above and save it in a secret manager. Have the manager set CRAWLER_CODEX_TOKEN when Codex starts. Keep the key out of chats, commands and files.',
  codexRegister: 'Run this command once in a terminal. Keep the variable name as shown.',
  codexVerify:
    'Restart Codex and ask it to call list_skills on crawler. Check that web search is enabled for automatic sources. prepare_job accepts up to 1,200 characters and uses rules without calling Workers AI.',
  copyCommand: 'Copy command',
  tryPrompt: 'Try this prompt in Codex',
  codexPrompt:
    'In The Crawler, use prepare_job for the 5 newest bikes in Bucharest on OLX and Publi24, up to 1,500 RON, every 6 hours. Name the proposal “Biciclete București”. Preview the sources, filters and warnings. Wait for my approval before saving.',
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
    'Verifică limitele cu list_skills și pregătește o căutare cu prepare_job. Prin MCP poți previzualiza, lista și salva joburi în pauză. Rulările și rezultatele rămân în panoul privat.',
  setup: 'Ghid de conectare',
  demoTitle: 'Creează joburi din Codex sau Claude Code',
  demoInfo:
    'Conectează-ți spațiul privat prin MCP. Încearcă list_skills, apoi prepare_job pentru a primi sugestii de surse. Aceste instrumente nu apelează Workers AI și nu deschid pagini. Rulările live verifică până la trei pagini și consumă din cotele Cloudflare. Demo-ul rămâne în browser.',
  codexGuide: 'Configurează Codex în trei pași',
  codexKey:
    'Creează mai sus o cheie pentru Codex și salveaz-o într-un manager de parole. Configurează managerul să seteze variabila CRAWLER_CODEX_TOKEN la pornirea Codex. Nu pune cheia în chat, comenzi sau fișiere.',
  codexRegister:
    'Rulează comanda o singură dată în terminal. Păstrează numele variabilei așa cum apare aici.',
  codexVerify:
    'Repornește Codex și cere-i să apeleze list_skills pe serverul crawler. Verifică dacă e activă căutarea web pentru sursele automate. prepare_job acceptă până la 1.200 de caractere și folosește reguli fără a apela Workers AI.',
  copyCommand: 'Copiază comanda',
  tryPrompt: 'Încearcă această cerere în Codex',
  codexPrompt:
    'În The Crawler, folosește prepare_job pentru cele mai recente 5 anunțuri cu biciclete în București pe OLX și Publi24, maximum 1.500 lei, la fiecare 6 ore. Numește propunerea „Biciclete București”. Arată-mi sursele, filtrele și avertismentele. Așteaptă acordul meu înainte de salvare.',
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
