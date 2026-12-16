<img src="brand/mark.svg" alt="" width="42">

# The Crawler

[**Try the demo**](https://crawler.brtechs.ro/) · [Private workspace](https://crawler.brtechs.ro/live) · [Română](README.ro.md) · [Run locally](#run-locally) · [Deploy to Cloudflare](docs/deploy.md) · [Brand guide](brand/the-crawler.pdf)

Describe your search in English or Romanian. Track new listings and price changes on a schedule.

**Try this in the [demo](https://crawler.brtechs.ro/)** under **What do you want to track?**

> City bikes in Bucharest up to 1,500 RON, every 6 hours. Show the 5 newest listings.

Choose **Preview** to see suggested OLX and Publi24 searches. Edit the sources, budget, columns and schedule before saving. **What can I ask for?** lists supported options. Prompts over 1,200 characters stay intact for editing.

The demo keeps drafts in your browser. Only sample jobs run there. For real searches, use the owner-only [private workspace](https://crawler.brtechs.ro/live). New jobs start paused.

**Missing the microphone?** Check **Dictation options** below the prompt. Built-in dictation runs on your device and requires an installed language pack.

![The Crawler timeline and job controls](docs/overview.png)

## What happens between runs

- **Search.** Check up to three public pages. “Newest” prioritizes known publication dates on those pages. History shows counts before filtering and errors per source.
- **Compare.** Click a live result to open the original listing. Price changes appear in history without duplicating listings.
- **Schedule.** Set an interval and an optional limit of 1–365 attempts. Manual runs don’t count.
- **Export.** Filter results, preview Markdown or export CSV or JSON. Seller phone extraction and email delivery are unavailable.

### Observed on Cloudflare

| Input | Pages | Time | Outcome |
| --- | ---: | ---: | --- |
| Topic only · *mechanical keyboards* | 3 | 23.72 s | 5 results |
| [Books to Scrape](https://books.toscrape.com/) · first three books | 1 | 9.31 s | 3 new |
| Same job again | 1 | 7.94 s | 3 unchanged, 0 duplicates |

These are individual runs. Speed and relevance vary by site and model.

## Run locally

With Node.js 24 and npm, run the following from the repository root.

```sh
npm ci
npm run dev
```

Open the address Vite prints for the demo. At **`/live`** the local Agent runs schedules and stores sample listings in SQLite. Both work without keys.

## With Codex or Claude Code

At `/live`, open **Settings → Connect Codex or Claude**. Choose **Set up Codex in three steps** or follow the [MCP guide](docs/mcp.md#connect-once-per-client). Keep your key out of chat.

> Use The Crawler’s list_skills and prepare_job tools to preview a job for city bikes in Bucharest up to 1,500 RON every 6 hours. Include frame size. Show sources and filters. Wait for approval before saving.

[MCP](docs/mcp.md) can create paused jobs. Results stay private. Choose **Run now** or **Enable schedule** under **Jobs** at `/live`.

<details>
<summary>Prompts for setup and deployment</summary>

**Local**

> Read AGENTS.md. Start this project locally with the default mock data. Verify a topic-only job at /live and give me the local link. Keep cloud services off.

**Cloud**

> Follow docs/deploy.md to deploy my own copy on Cloudflare. Confirm the target account and hostname before publishing. Keep the demo public and /live restricted to my GitHub ID. Use secret stores and stay on free plans. Verify both routes.

</details>

## Under the hood

One [Cloudflare Agent](src/worker/agent.ts) in TypeScript owns the schedule and SQLite history. React receives updates over WebSocket. The deployed agent keeps working after you close the tab.

With `SEARCH_ENABLED=true`, supported bike and graphics card searches in Romania use [OLX and Publi24](src/worker/market-listings.ts) directly. Other topics can use [Mwmbl’s free allowance](https://developer.mwmbl.org/). URLs skip discovery. There is no paid search fallback.

The demo previews with local rules or an available on-device model. Live preview uses Workers AI with a rules fallback. Other sites and custom fields can use [Puppeteer](src/worker/crawl.ts) and [Workers AI](src/worker/extract.ts). Cloudflare quotas apply.

[Setup and limits](docs/deploy.md) · [Engineering decisions](AGENTS.md) · [Checks](https://github.com/brtechscloud/the-crawler/actions/workflows/verify-and-deploy.yml)
