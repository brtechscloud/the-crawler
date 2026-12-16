<img src="brand/mark.svg" alt="" width="44">

# The Crawler

[**Try the demo**](https://the-crawler.brtechs-cloud.workers.dev/) · [Română](README.ro.md) · [Brand guide](brand/the-crawler.pdf) · [Release](https://github.com/brtechscloud/the-crawler/releases/latest)

[![Verify and deploy](https://github.com/brtechscloud/the-crawler/actions/workflows/verify-and-deploy.yml/badge.svg)](https://github.com/brtechscloud/the-crawler/actions/workflows/verify-and-deploy.yml)

Monitor public listings and see what changed since the last crawl. A Cloudflare Agent runs on a schedule, extracts the fields you choose and keeps a record of every observation in SQLite.

![English overview with a run timeline and three monitored jobs](docs/overview.png)

## Try it in a minute

1. Open the public demo and click **Run now** next to **Bucharest apartments**.
2. Open **History** and expand the latest run. Compare new, changed and unchanged listings.
3. In **Results**, select a job, filter its rows and export the visible columns to CSV or JSON.
4. Edit a job to change its sources, fields, template or schedule. Switch between English and Romanian at any time. Each job has a separate language for generated summaries.

The demo uses sample data in your browser. Timers run while the page is open. It retains up to 150 runs in local storage when available. Reset the examples in **Settings**. Demo actions never invoke Cloudflare Browser Rendering or Workers AI.

![Job results with search, filters and exports](docs/results.png)

## Run locally

Use Node.js 24 and npm. No credentials are needed for the default development server.

```sh
npm ci
npm run dev
```

Open the loopback address printed by Vite. Choose the path that fits your test.

| Path | With `npm run dev` | In production |
| --- | --- | --- |
| `/` | Interactive local demo | Same demo, isolated per browser |
| `/live` | Real Agent, local SQLite and fixtures | [Private workspace](https://the-crawler.brtechs-cloud.workers.dev/live) with GitHub sign-in and Cloudflare services |

For a local crawl with real bindings, run `npx wrangler login` followed by `npm run dev:live`. This uses Cloudflare quota. Both dev modes bypass sign-in on loopback and keep separate state in `.wrangler/`. Keep the dev server local.

### Reproduce a live crawl

Create a job with topic **Books** and source [Books to Scrape](https://books.toscrape.com/). Leave scheduling off. Use these extraction instructions.

> Extract only the first three books in page order. Preserve the titles and displayed GBP prices. Use the availability text as the summary.

Run twice. On the deployed Worker the first pass with these settings and the current extractor found three new books. The next found the same three, with zero additions and zero updates. The output depends on the page and the model.

A source can also be a search URL such as `https://example.com/search?q={query}`. The job topic is URL-encoded into the path or query string. A topic alone can be saved as a draft while web search is disabled.

## How it works

```mermaid
flowchart LR
  Demo[Public demo] --> Fixtures[Browser storage and fixtures]
  Owner[Private React client] <-->|WebSocket| Worker[Worker and GitHub OAuth]
  Worker <-->|routeAgentRequest| Agent[CrawlerAgent]
  Agent <-->|this.sql| DB[(SQLite)]
  Agent -->|scheduleEvery or run now| Queue[Scheduled callback]
  Queue --> Browser[Cloudflare Puppeteer]
  Browser -->|Numbered links and text| AI[Workers AI]
  AI --> Rules[Validate fields and apply filters]
  Rules -->|Commit run and listings| Agent
```

- [Worker](src/worker/index.ts) checks access before routing the single owner workspace. The [Agent](src/worker/agent.ts) schedules manual and recurring work, then signals revisions to connected clients.
- [Browser capture](src/worker/crawl.ts) releases the browser before [inference](src/worker/extract.ts). The model selects a numbered link observed on the page. Zod validates its values and [shared rules](src/shared/model.ts) apply the filters.
- [Storage](src/worker/storage.ts) identifies a listing by job and canonical URL. It saves the latest values, the original job configuration and each run's observations. Archive stops the schedule and keeps history. Restored jobs stay paused.
- [Output](src/shared/output.ts) formats dates, amounts and units. Jobs support up to 16 fields including title, URL, price and summary. Templates accept plain text or Markdown such as `[{{title}}]({{url}}) · {{price}}`.

## Verify and deploy

```sh
npm run check
npx playwright install chromium --only-shell
npm run test:e2e
```

The check generates Worker types, runs TypeScript, ESLint and unit tests, then builds the app. Playwright covers the mobile demo and two tabs sharing an Agent. On Windows the tests use an installed Chrome.

The [workflow](.github/workflows/verify-and-deploy.yml) verifies pull requests and deploys a successful build from `main` when `LIVE_HOST` is configured. To deploy your own copy, register a GitHub OAuth app with callback `https://<LIVE_HOST>/live/callback` and configure GitHub Actions.

| Setting | Names |
| --- | --- |
| Repository variables | `LIVE_HOST` (hostname only), `OWNER_ID` (numeric GitHub user ID), `OAUTH_CLIENT_ID` |
| Repository secrets | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (Workers Scripts write access for that account), `OAUTH_CLIENT_SECRET` |
| Optional variable | `SEARCH_ENABLED=true` only with a configured, funded default AI Gateway for Ceramic web search |

OAuth uses PKCE and a public profile lookup. The Worker checks the numeric owner ID and issues an eight-hour signed session cookie. It discards the GitHub token after the lookup. Access is checked when a socket opens. Close other workspace tabs when signing out on a shared device.

## Scope of the proof of concept

- Live schedules run even with the browser closed. Intervals range from one minute to 30 days. Runs share a 20-second cooldown and consume Cloudflare quota. Start with manual runs.
- Each crawl handles up to three public HTTPS pages, up to 30 candidate links and 15 extracted items per page. Subrequests are limited to the page origin. There is no pagination or sign-in to target sites. Use sources you have permission to monitor.
- Blocked pages, quota errors and invalid model output can lead to failed or partial runs. Live history never substitutes fixtures for a failed crawl. Check extracted values against the source before acting on them.
- One Durable Object serves a small workspace. The client refreshes all jobs, listings and run summaries on a revision. Historical details load on demand.

See [AGENTS.md](AGENTS.md) for engineering decisions and [brand/tokens.md](brand/tokens.md) for the visual language.
