<img src="brand/mark.svg" alt="" width="42">

# The Crawler

[**Try the demo**](https://crawler.brtechs.ro/) · [Română](README.ro.md) · [Run locally](#run-locally) · [Deploy to Cloudflare](docs/deploy.md) · [Brand guide](brand/the-crawler.pdf)

Track a topic or a listing page on a schedule. See new offers, price changes and the history behind each result.

**Try it in 30 seconds.** In the [demo](https://crawler.brtechs.ro/), enter *Used cameras under $500 every 2 hours*. Select **Preview**, check the filter and save. The job starts paused. Click **Run now** to see sample listings.

The demo keeps your prompt in the browser. It uses an already available on-device model or local rules. The private workspace uses Workers AI. Both share the same preview checks as [Codex and Claude Code](docs/mcp.md).

**Dictation.** If the browser already supports on-device speech recognition for your interface language, a microphone appears next to text fields. Click it to start, then stop to insert the text or press Escape to cancel. Audio stays on the device. Review your text before previewing or saving.

![The Crawler timeline and job controls](docs/overview.png)

## What happens between runs

- **Find.** Start with a topic like *mechanical keyboards*, or point the crawler at up to three public pages. Choose fields and filters for each job.
- **Compare.** Each result links to a page the browser actually saw. A price change updates the listing and preserves the earlier price in history.
- **Share.** Filter results, preview a Markdown summary, or export the visible columns to CSV or JSON. English and Romanian are built in.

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

Open the address Vite prints. The root serves the demo. **`/live` runs the real Agent locally** with SQLite, schedules and simulated listings. Both work without keys. Try opening two tabs and starting a job in one.

## With Codex or Claude Code

Open **Settings → Connect Codex or Claude** at `/live`. Choose **Set up Codex in three steps** or follow the [MCP guide](docs/mcp.md#connect-once-per-client). Keep your key out of chat. Then try this prompt.

> Use The Crawler to preview a job called “Biciclete București” for city bikes in Bucharest priced at most 1,500 RON. Include frame size and write summaries in Romanian. Save it paused with a six-hour interval.

Review the filter and sources under **Jobs** at `/live`. Only the dashboard lets you choose **Run now** or **Enable schedule**.

<details>
<summary>Prompts for setup and deployment</summary>

**Local**

> Read AGENTS.md. Start this project locally with the default mock data. Verify a topic-only job at /live and give me the local link. Keep cloud services off.

**Cloud**

> Follow docs/deploy.md to deploy my own copy on Cloudflare. Confirm the target account and hostname before publishing. Keep the demo public and /live restricted to my GitHub ID. Use secret stores and stay on free plans. Verify both routes.

</details>

## Under the hood

One [TypeScript Agent](src/worker/agent.ts) owns the schedule and SQLite history. [Puppeteer](src/worker/crawl.ts) captures the pages, [Workers AI](src/worker/extract.ts) extracts fields, and the React interface refreshes over WebSocket. The private workspace keeps running when the tab closes.

Topic-only discovery uses [Mwmbl's free allowance](https://developer.mwmbl.org/). Providing a URL skips that search. Live runs use Cloudflare quotas. [Setup and limits](docs/deploy.md) · [Engineering decisions](AGENTS.md) · [Checks](https://github.com/brtechscloud/the-crawler/actions/workflows/verify-and-deploy.yml)
