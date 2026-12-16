# Create a job from a prompt

[Română](#creează-un-job-dintr-un-prompt) · [Run locally](../README.md#run-locally)

[Connect Codex or Claude Code](#connect-once-per-client), then try this request.

> In The Crawler, use prepare_job for the 5 newest bikes in Bucharest on OLX and Publi24, up to 1,500 RON, every 6 hours. Name the proposal “Biciclete București”. Preview the sources, filters and warnings. Wait for my approval before saving.

| Tool | What it does |
| --- | --- |
| `list_skills` | Shows available searches, limits and unsupported requests. Check `searchEnabled` before relying on automatic sources. |
| `prepare_job` | Turns a Romanian or English prompt of up to 1,200 characters into `proposal`, `ready` and `warnings` using rules. |
| `preview_job` | Validates the proposal and shows the settings without saving or visiting any sites. |
| `create_job` | Saves a **paused** job. Repeating the same request preserves the existing job and its schedule. A different configuration needs a different name. |
| `list_jobs` | Lists names, IDs, schedule states and intervals for unarchived jobs. |

Only `create_job` writes. Start a crawl or enable its schedule under **Jobs** at `/live`. Listings and run history stay private. Seller contact extraction and email delivery are unavailable.

## Example tool input

Call `prepare_job` with the search request alone.

```json
{
  "prompt": "Bikes in Bucharest on OLX and Publi24, up to 1,500 RON, every 6 hours. Show the 5 newest listings.",
  "language": "en"
}
```

With search enabled this proposes two editable marketplace URLs, a 1,500 RON ceiling, `newestFirst: true`, `resultLimit: 5` and `intervalMinutes: 360`. Adjust `proposal.name` if needed. Pass **only the proposal** to `preview_job`, then the identical proposal to `create_job` once approved.

### Limits and costs

- **Sources.** Up to three public HTTPS pages per run. URLs skip web discovery. With search enabled and no URLs, a run sends only the topic to Mwmbl. `ready: false` means a source is still needed. Check **History** for blocked pages or missing results.
- **Results.** Add up to 12 extra fields. Set `resultLimit` from 1 to 45 matches per run. `newestFirst` prioritizes known publication dates on the pages checked. Undated listings can still appear.
- **Schedule.** Choose an interval of 1–43,200 minutes. Set `scheduleRuns` to 1–365 attempts per activation or omit for unlimited. Manual runs do not count.
- **Usage.** MCP preparation and preview make no AI or browser calls. [Worker quotas](https://developers.cloudflare.com/workers/platform/pricing/) and your client plan still apply. Standard bike and GPU searches read public marketplace cards directly. A live dashboard preview or custom extraction can use [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/). Other pages can use [Browser Run](https://developers.cloudflare.com/browser-run/pricing/).

## Connect once per client

1. Open **Settings → Connect Codex or Claude** in [the owner workspace](https://crawler.brtechs.ro/live). For local development or your own deployment, open **your own** `/live` and use the exact `/mcp` URL shown there instead of the example below.
2. Select **Create key** for your client. Copy it once to a secret manager. Supply the raw value through the environment variable below when launching the client. Never paste the key into a prompt, command line or file.
3. Follow the [Codex](#codex) or [Claude Code](#claude-code) instructions below. Restart the client and ask it to call `list_skills`. If you restrict tools in your client, enable `list_skills` and `prepare_job` alongside the original three.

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

> În The Crawler, folosește prepare_job pentru cele mai recente 5 anunțuri cu biciclete în București pe OLX și Publi24, maximum 1.500 lei, la fiecare 6 ore. Numește propunerea „Biciclete București”. Arată-mi sursele, filtrele și avertismentele. Așteaptă acordul meu înainte de salvare.

| Instrument | Ce face |
| --- | --- |
| `list_skills` | Arată opțiunile de căutare, limitele și cererile nesuportate. Verifică `searchEnabled` pentru sursele automate. |
| `prepare_job` | Folosește reguli pentru a transforma o cerere în română sau engleză de maximum 1.200 de caractere în `proposal`, `ready` și `warnings`. |
| `preview_job` | Verifică și afișează propunerea fără să o salveze sau să viziteze site-uri. |
| `create_job` | Salvează jobul **în pauză**. O cerere identică păstrează jobul existent și starea programării. Pentru o configurație diferită, alege alt nume. |
| `list_jobs` | Arată numele, identificatorul, starea programării și intervalul fiecărui job nearhivat. |

Doar `create_job` salvează date. Pornești o rulare sau activezi programarea din **Joburi** la `/live`. Rezultatele și istoricul rămân private. Extragerea datelor de contact ale vânzătorilor și livrarea prin e-mail sunt indisponibile.

### Exemplu pentru prepare_job

```json
{
  "prompt": "Biciclete în București pe OLX și Publi24, maximum 1.500 lei, la fiecare 6 ore. Arată cele mai recente 5 anunțuri.",
  "language": "ro"
}
```

Cu căutarea activă, primești două URL-uri editabile, plafonul de 1.500 lei, `newestFirst: true`, `resultLimit: 5` și `intervalMinutes: 360`. Poți modifica `proposal.name`. Trimite **doar obiectul proposal** către `preview_job`, apoi aceeași propunere către `create_job` după aprobare.

### Limite și costuri

- **Surse.** Maximum trei pagini HTTPS publice per rulare. URL-urile înlocuiesc căutarea web. Fără URL-uri, când căutarea e activă, agentul trimite la Mwmbl doar subiectul. Dacă primești `ready: false`, adaugă o sursă. Verifică în **Istoric** dacă o pagină a blocat accesul sau nu a oferit rezultate.
- **Rezultate.** Poți adăuga până la 12 câmpuri. `resultLimit` acceptă 1–45 de rezultate per rulare. `newestFirst` acordă prioritate anunțurilor recente cu dată cunoscută de pe paginile verificate. Pot apărea și anunțuri fără dată.
- **Programare.** Alege un interval de 1–43.200 de minute. `scheduleRuns` limitează fiecare activare la 1–365 de încercări programate. Fără această opțiune, programarea continuă până o oprești. Rulările manuale nu se numără.
- **Consum.** Pregătirea și previzualizarea prin MCP nu folosesc AI sau un browser. Se aplică [limitele Worker-ului](https://developers.cloudflare.com/workers/platform/pricing/) și planul clientului tău. Căutările standard de biciclete și plăci video citesc direct anunțurile publice. Previzualizarea în interfața live și extragerile personalizate pot folosi [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/). Alte pagini pot folosi [Browser Run](https://developers.cloudflare.com/browser-run/pricing/).

### Conectarea aplicației

1. Deschide **Setări → Conectează Codex sau Claude** în [spațiul privat](https://crawler.brtechs.ro/live). Pentru o copie proprie sau locală, intră la `/live` pe serverul tău și înlocuiește adresa din exemplu cu adresa `/mcp` afișată acolo.
2. Apasă **Creează cheie** pentru clientul ales și copiază cheia într-un manager de parole. O vezi o singură dată. La pornirea clientului, transmite valoarea prin variabila de mediu `CRAWLER_CODEX_TOKEN` sau `CRAWLER_CLAUDE_TOKEN`. Ține cheia în afara conversațiilor, comenzilor și fișierelor.
3. Rulează [comanda Codex](#codex) sau adaugă [configurația Claude Code](#claude-code) în `.mcp.json` într-un proiect de încredere. Păstrează referința la variabilă exact cum apare în exemplu. Repornește clientul și cere-i să apeleze `list_skills`. Dacă limitezi instrumentele permise, adaugă `list_skills` și `prepare_job` lângă cele trei inițiale.

Cheile expiră după 30 de zile și rămân valabile după deconectarea din interfață. În Setări, apasă **Revocă** pentru clientul dorit. Pentru reconectare, creează o cheie nouă.
