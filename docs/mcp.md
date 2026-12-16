# Create a job from a prompt

[Română](#creează-un-job-dintr-un-prompt) · [Run locally](../README.md#run-locally)

[Connect Codex or Claude Code](#connect-once-per-client), then try this prompt.

> Use The Crawler to preview a job called “Biciclete București” for city bikes in Bucharest priced at most 1,500 RON. Include frame size and write summaries in Romanian. Save it paused with a six-hour interval.

| Tool | What it does |
| --- | --- |
| `preview_job` | Validates the proposal and shows the settings without saving or visiting any sites. |
| `create_job` | Saves a **paused** job. Repeating the same request preserves the existing job and its schedule. A different configuration needs a different name. |
| `list_jobs` | Lists names, IDs, schedule states and intervals for unarchived jobs. |

Under **Jobs** at `/live`, check the 1,500 RON ceiling, the frame size field and the 360-minute interval. Choose **Run now** for one crawl or **Enable schedule** for recurring runs. Both controls are available only in the dashboard. MCP clients cannot read listings or run history.

On a live run with web search enabled, a topic-only job sends just the topic to Mwmbl. To limit the crawl to specific pages, supply up to three public HTTPS URLs. This skips web search. If the preview returns `ready: false`, add a source in the dashboard before running.

**Check the first run in History.** A ready preview confirms the settings. Search can still return unrelated pages, and sites may block automated visits. If a category page yields no matches, try individual listing URLs under **Edit → Sources & filters**. Check any inferred measurements against the listing.

## Example tool input

The client can pass the same input to `preview_job` and `create_job`.

```json
{
  "name": "Biciclete București",
  "topic": "biciclete de oraș din București",
  "language": "ro",
  "currency": "RON",
  "intervalMinutes": 360,
  "fields": [{ "key": "frame_size", "label": "Mărimea cadrului", "type": "text" }],
  "filters": [{ "key": "price", "op": "lte", "value": 1500 }]
}
```

## Connect once per client

1. Open **Settings → Connect Codex or Claude** in [the owner workspace](https://crawler.brtechs.ro/live). For local development or your own deployment, open **your own** `/live` and use the exact `/mcp` URL shown there instead of the example below.
2. Select **Create key** for your client. Copy it once to a secret manager. Supply the raw value through the environment variable below when launching the client. Never paste the key into a prompt, command line or file.
3. Follow the [Codex](#codex) or [Claude Code](#claude-code) instructions below. Restart the client and ask it to list jobs with `list_jobs`.

Keys expire after 30 days and survive dashboard sign-out. Use **Revoke** in Settings to disconnect just that client. Create a fresh key there to reconnect.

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

[Conectează Codex sau Claude Code](#conectarea-aplicației), apoi încearcă acest prompt.

> În The Crawler, previzualizează jobul „Biciclete București”. Vreau biciclete de oraș din București cu prețul de cel mult 1.500 lei. Adaugă un câmp pentru mărimea cadrului și scrie rezumatele în română. Salvează jobul în pauză, cu un interval de șase ore.

| Instrument | Ce face |
| --- | --- |
| `preview_job` | Verifică și afișează propunerea fără să o salveze sau să viziteze site-uri. |
| `create_job` | Salvează jobul **în pauză**. O cerere identică păstrează jobul existent și starea programării. Pentru o configurație diferită, alege alt nume. |
| `list_jobs` | Arată numele, identificatorul, starea programării și intervalul fiecărui job nearhivat. |

În **Joburi** la `/live`, verifică limita de 1.500 lei, câmpul pentru mărimea cadrului și intervalul de 360 de minute din [exemplul JSON](#example-tool-input). Alege **Rulează acum** pentru o singură rulare sau **Activează programarea** pentru rulări periodice. Ambele comenzi sunt disponibile doar în dashboard. Clienții MCP nu au acces la rezultate sau la istoricul rulărilor.

La o rulare live fără URL-uri, dacă ai activat căutarea web, agentul trimite la Mwmbl doar subiectul. Pentru a limita căutarea la anumite pagini, indică până la trei URL-uri HTTPS publice. Agentul va sări peste căutarea web. Dacă previzualizarea arată `ready: false`, adaugă o sursă în dashboard înainte de rulare.

**Verifică prima rulare în Istoric.** Previzualizarea confirmă setările. Căutarea poate întoarce pagini irelevante, iar unele site-uri blochează vizitele automate. Dacă o categorie nu aduce rezultate, încearcă pagini de anunțuri individuale în **Editează → Surse și filtre**. Verifică dimensiunile extrase în anunțul original.

### Conectarea aplicației

1. Deschide **Setări → Conectează Codex sau Claude** în [spațiul privat](https://crawler.brtechs.ro/live). Pentru o copie proprie sau locală, intră la `/live` pe serverul tău și înlocuiește adresa din exemplu cu adresa `/mcp` afișată acolo.
2. Apasă **Creează cheie** pentru clientul ales și copiază cheia într-un manager de parole. O vezi o singură dată. La pornirea clientului, transmite valoarea prin variabila de mediu `CRAWLER_CODEX_TOKEN` sau `CRAWLER_CLAUDE_TOKEN`. Ține cheia în afara conversațiilor, comenzilor și fișierelor.
3. Rulează [comanda Codex](#codex) sau adaugă [configurația Claude Code](#claude-code) în `.mcp.json` într-un proiect de încredere. Păstrează referința la variabilă exact cum apare în exemplu. Repornește clientul și cere lista joburilor.

Cheile expiră după 30 de zile și rămân valabile după deconectarea din interfață. În Setări, apasă **Revocă** pentru clientul dorit. Pentru reconectare, creează o cheie nouă.
