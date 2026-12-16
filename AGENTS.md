# The Crawler

This is a small, single-owner portfolio project. Keep the public demo useful without credentials. Make changes in focused commits with an English Conventional Commit subject and a body when the decision needs context. Update this file when ownership, trust boundaries or deployment choices change.

## Responsibilities

- `src/shared` owns the data contract, job validation, filtering, listing identity, localized formatting and export rules. Keep it independent of React, browser storage and Workers bindings.
- `src/worker` owns live decisions. The Agent is the sole writer of the SQLite workspace. Scheduler callbacks and manual commands share one queue. Only the store runs SQL. Capture the job definition with each run and commit item changes with its final counts.
- `src/client` renders snapshots and sends intentions. Never submit counts, status or identity as authoritative state. Refresh on reconnect without replaying commands.
- Keep navigation shared across screen sizes. The owner workspace supplies the SEO panel. Reuse the same editor for standalone jobs and inline previews, and the same filtered listings for reading, columns and exports. Keep links to external listings disabled for fixtures.
- Demo storage belongs to the visitor's browser. Only the original sample catalogues may run fixtures there. Personal searches are editable drafts until created in the private workspace. Local development can exercise the actual Agent with fixtures. Neither mode may call a billable service.
- Dictation is a client-only input method. Offer it only with an available on-device language pack and an explicit microphone action. Never install a pack, send audio or fall back to cloud recognition. Treat the editable transcript like typed text.

## Invariants

Archive pauses a schedule and preserves history. Restore stays paused. Deduplicate per job by canonical URL. A changed value updates the listing and leaves each historical observation intact. Validate URLs before navigation and treat page content and model output as untrusted. Keep the three-page limit and web search opt-in.

Keep page context separate from the numbered links supplied to Workers AI. Resolve URLs from observed links on the server. Close the browser before inference. A failed or partial live run must remain distinguishable from a successful empty result. Never write fixtures into live history.

An explicit source bypasses discovery. In live mode with `SEARCH_ENABLED=true`, send only the topic to anonymous Mwmbl search and validate each returned URL. Never follow a search redirect, import search snippets or fall back to a metered provider. Keep demo and mock discovery offline.

With discovery enabled, preview may propose editable OLX and Publi24 URLs from the user's terms and fixed route templates. Never fetch at preview. Only exact approved search routes can use the card reader. Use a single public GET per route, no redirects, challenge retries, seller contact collection or inference for standard bike and GPU fields. Show each source's candidate count before global filters. A blocked source must be visible even when another returns zero matches.

Apply the requested limit after filtering, deduplication and ordering by known publication dates. Preserve past observations. Only an accepted scheduled tick consumes one attempt. Decrement and pause at zero in the same transaction that queues the run.

## Working style

Prefer a small function or a focused component to a new service layer. Reuse shared validation and formatting across modes. Keep English and Romanian UI keys paired. Follow the spacing, typography and color roles in `brand/tokens.md`. Run `npm run check` and the affected browser flow before publishing. Cover failure boundaries with focused tests and avoid duplicating assertions across layers.

## Private access and delivery

The public root is a browser-only demo. Private dashboard requests, including the agent upgrade, go through the Worker under `/live`. Use the immutable GitHub owner ID and one exact OAuth callback on `LIVE_HOST`. Keep OAuth codes, tokens and cookies out of source, logs and agent messages. Development isolation is restricted to the loopback Vite server.

The separate `/mcp` route checks a workspace-bound bearer key on every request. Dashboard cookies grant no MCP access. Generate keys in the owner UI, store only their SHA-256 fingerprints for authentication and enforce a 30-day expiry. Revocation is per client and independent of dashboard sign-out.

MCP may describe skills, prepare drafts with local rules, validate previews, list job summaries and create paused jobs. Reuse shared validation. Let the Agent decide whether a retry matches an existing job and preserve its schedule. Never give tools a workspace snapshot, listing data, run access or scheduling authority.

The homepage calls the same preview function as MCP without sending bearer keys to a browser. Keep source URLs under user control. Never accept model-supplied URLs, IDs or activation flags. Preview must not write, search or schedule. Saving is a separate user action. The demo may use a browser model only when already available, with offline rules as fallback. Only explicit previews in the private live workspace may use Workers AI.

Keep dictation opt-in, on-device and editable. Require a confirmed installed language pack, no downloads or remote fallback. Never start the microphone during verification.

Only the Worker can issue a session or revoke it. The Agent's expiry schedule is also the revocation record. Never expose session methods through `@callable()`. Check that sign-out closes a second tab when touching auth, routing or browser headers.

The SEO monitor is a separate owner-only read. Check the GitHub session and its revocation record before calling the optional `SEO` binding. Only a production build may resolve its target from `SEO_SERVICE`. Accept only the fixed report endpoint and the fields in `src/shared/seo.ts`. Keep reports out of logs, storage, Agent snapshots, MCP and the demo.

Production deploys through GitHub Actions on `main` using Vite's generated Worker configuration in `dist/the_crawler/wrangler.json`. Keep the Cloudflare Vite plugin on v1 with Wrangler 4 until the build and deploy toolchains migrate together. Never supply secrets to pull requests. Preserve the SQLite class name and migrations on upgrades.

Before a public release, review the staged diff and tracked files for secrets, run `npm audit`, check GitHub secret scanning alerts, and verify anonymous access to the demo and rejection by the private agent. Pin Actions by full commit SHA. Keep production credentials and private review reports outside the repository.
