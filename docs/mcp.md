# Create a job from a prompt

[Română](#creează-un-job-dintr-un-prompt) · [Run locally](../README.md#run-locally)

> Use The Crawler to preview and save a job called “City bikes” for used city bikes in Bucharest. Include a field for frame size and set the interval to six hours. Show me what you saved.

`preview_job` checks the proposal without saving it. `create_job` saves it **paused**. Repeating the request returns the same job, even if you have since switched its schedule on. A different configuration with the same name is rejected. `list_jobs` returns the names, IDs, schedule states and intervals of unarchived jobs.

Only the dashboard can start a crawl or enable the schedule. The tools cannot read results or history. If a preview says `ready: false`, add a public HTTPS page before running the job on a server with web search disabled.

## Connect once per client

1. Open **Settings → Connect Codex or Claude** in [the owner workspace](https://crawler.brtechs.ro/live). For local development or your own deployment, open **your own** `/live` and use the exact `/mcp` URL shown there instead of the example below.
2. Select **Create key** for your client. Copy it once to a secret manager. Supply the raw value through the environment variable below when launching the client. Never paste the key into a prompt, command line or file.
3. Restart the client and ask it to list jobs. Keys expire after 30 days and survive dashboard sign-out. Use **Revoke** in Settings to disconnect just that client. Create a fresh key there to reconnect.

### Codex

Use `CRAWLER_CODEX_TOKEN`. Register the server once with the [Codex CLI](https://developers.openai.com/codex/cli/reference/).

```sh
codex mcp add crawler --url https://crawler.brtechs.ro/mcp --bearer-token-env-var CRAWLER_CODEX_TOKEN
```

### Claude Code

Use `CRAWLER_CLAUDE_TOKEN`. Merge this into your trusted project's `.mcp.json`. Leave the [environment variable reference](https://code.claude.com/docs/en/mcp#environment-variable-expansion-in-mcp-json) as written.

```json
{
  "mcpServers": {
    "crawler": {
      "type": "http",
      "url": "https://crawler.brtechs.ro/mcp",
      "headers": { "Authorization": "Bearer ${CRAWLER_CLAUDE_TOKEN}" }
    }
  }
}
```

## Creează un job dintr-un prompt

> Folosește The Crawler ca să verifici și să salvezi jobul „Biciclete București”. Caută biciclete de oraș second-hand în București. Adaugă un câmp pentru mărimea cadrului, scrie rezumatele în română și setează intervalul la șase ore. Arată-mi ce ai salvat.

`preview_job` verifică propunerea fără să o salveze. `create_job` salvează jobul **în pauză**. O cerere identică păstrează jobul și starea programării. Dacă același nume are deja altă configurație, alege un nume nou. `list_jobs` arată numele, identificatorul, starea programării și intervalul fiecărui job nearhivat.

Doar din interfață poți porni o rulare sau activa programarea. Instrumentele nu au acces la rezultate sau istoric. Dacă primești `ready: false` pe un server fără căutare web, adaugă o pagină HTTPS publică înainte de rulare.

1. Deschide **Setări → Conectează Codex sau Claude** în [spațiul privat](https://crawler.brtechs.ro/live). Pentru o copie proprie sau locală, intră la `/live` pe serverul tău și înlocuiește adresa din exemplu cu adresa `/mcp` afișată acolo.
2. Apasă **Creează cheie** pentru clientul ales și copiază cheia într-un manager de parole. O vezi o singură dată. La pornirea clientului, transmite valoarea prin variabila de mediu `CRAWLER_CODEX_TOKEN` sau `CRAWLER_CLAUDE_TOKEN`. Ține cheia în afara conversațiilor, comenzilor și fișierelor.
3. Rulează [comanda Codex](#codex) sau adaugă [configurația Claude Code](#claude-code) în `.mcp.json` într-un proiect de încredere. Păstrează referința la variabilă exact cum apare în exemplu. Repornește clientul și cere lista joburilor.

Cheile expiră după 30 de zile și rămân valabile după deconectarea din interfață. În Setări, apasă **Revocă** pentru clientul dorit. Pentru reconectare, creează o cheie nouă.
