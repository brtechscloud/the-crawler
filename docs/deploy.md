# Deploy to Cloudflare

[Română](#publicare-pe-cloudflare) · [Local setup](../README.md#run-locally)

Use your own fork, Cloudflare account and GitHub OAuth app. The [workflow](../.github/workflows/verify-and-deploy.yml) checks pull requests and publishes a passing build from `main`. Only the deploy step receives secrets.

1. **Check the target.** Enable Workers and choose an unused hostname. The default Worker name is `the-crawler`, so your first host can be `the-crawler.<your-subdomain>.workers.dev`. Stop if that name already belongs to another project in your account. Keep the Durable Object class and migration intact on upgrades.
2. **Register a [GitHub OAuth app](https://github.com/settings/developers).** Use `https://<host>` as the homepage and `https://<host>/live/callback` as the callback. You only need the owner's public profile. Get the numeric ID with `gh api user --jq .id` while signed in as the intended owner.
3. **Configure GitHub Actions** in your fork under **Settings → Secrets and variables → Actions**. Use repository secrets for all credentials. Never paste them into prompts or commit them to the repo.
4. **Publish.** Enable Actions on the fork, then run **Verify and deploy** on `main`. For a [custom domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), attach it in the Worker dashboard, update both OAuth URLs and `LIVE_HOST`, then rerun the workflow.
5. **Verify.** In a private window, `/` shows the demo, `/live` starts GitHub sign-in and the agent rejects unauthenticated requests. Sign in as the owner. Start a manual job, reload and inspect its history. Sign out and confirm a second tab returns to the demo.

| GitHub Actions | Names and values |
| --- | --- |
| Variables | `LIVE_HOST` (hostname only), `OWNER_ID` (numeric GitHub ID), `OAUTH_CLIENT_ID` |
| Optional variable | `SEARCH_ENABLED=true` to allow topic-only runs. Omit it for direct URLs only. |
| Secrets | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (Workers Scripts write access on the target account), `OAUTH_CLIENT_SECRET` |

### Optional SEO monitor

The dashboard reads `GET /live/seo` only when the owner opens the monitor. To connect it, first deploy your private reporting Worker in the same account. Save its name as the optional Actions secret `SEO_SERVICE`. The next production build adds the [Cloudflare service binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/http/) named `SEO`. Omit the secret to leave the monitor disconnected.

The service must accept `GET https://seo.internal/v1/report` and return [the version 1 contract](../src/shared/seo.ts) as JSON with `Cache-Control: no-store`. No browser cookies or request parameters are forwarded. Local development and the public demo never access this service.

### Cost and privacy

- Only an explicit **Preview** in live mode sends prompt text to [Workers AI](https://developers.cloudflare.com/workers-ai/features/json-mode/). This uses the account's AI allowance. Source URLs are separated first. Preview makes no search or browser requests. Keep secrets out of prompts. If the model fails, check the rule-based proposal before saving.
- The demo and `npm run dev` use fixtures. For real bindings locally, run `npx wrangler login` and `npm run dev:live`. To test topic discovery, set `SEARCH_ENABLED=true` in the shell first. Keep both dev servers on loopback because local sign-in is bypassed.
- Without URLs, only the topic goes to [Mwmbl](https://developer.mwmbl.org/). Anonymous access has a shared per-IP limit of 1,000 requests per month and one per second. The app has no paid search fallback. Use public topics and sources you may monitor.
- Up to three public HTTPS pages are rendered. Workers AI sees the job instructions, fields and page evidence. A run considers up to 30 links and 15 matches per page, with no pagination. Check extracted facts against the source. Blocks and quotas can produce partial or failed runs.
- Start manually. Recurring jobs run while you are offline. Check [browser limits](https://developers.cloudflare.com/browser-run/limits/) and [AI usage](https://developers.cloudflare.com/workers-ai/platform/pricing/) before scheduling. Paid accounts may incur charges.
- Local checks use `npm run check` and `npm run test:e2e`. Playwright uses Chrome on Windows. On other platforms install Chromium with `npx playwright install chromium --only-shell`.

## Publicare pe Cloudflare

Folosește propriul fork, contul tău Cloudflare și o aplicație GitHub OAuth dedicată. [GitHub Actions](../.github/workflows/verify-and-deploy.yml) verifică schimbările și publică versiunile de pe `main` care trec testele. Doar pasul de publicare primește secretele.

1. **Verifică destinația.** Activează Workers. Numele implicit este `the-crawler`, iar prima adresă poate fi `the-crawler.<subdomeniul-tău>.workers.dev`. Oprește-te dacă numele aparține deja altui proiect din cont. La actualizări păstrează clasa Durable Object și migrarea.
2. **Înregistrează [aplicația GitHub OAuth](https://github.com/settings/developers).** Folosește `https://<domeniu>` pentru pagina principală și `https://<domeniu>/live/callback` pentru întoarcerea din GitHub. Este suficient profilul public. Verifică ID-ul numeric prin `gh api user --jq .id` din contul proprietarului.
3. **Configurează GitHub Actions** în fork, la **Settings → Secrets and variables → Actions**. Folosește variabilele și secretele din tabelul de mai sus. `LIVE_HOST` conține doar domeniul, fără protocol sau cale. Activează `SEARCH_ENABLED=true` dacă vrei căutare după subiect. Păstrează credențialele în secretele GitHub, în afara conversației și a fișierelor din proiect.
4. **Publică.** Activează Actions și rulează **Verify and deploy** pe `main`. Pentru un [domeniu personalizat](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), atașează-l din panoul Worker-ului, actualizează cele două adrese OAuth și `LIVE_HOST`, apoi repetă publicarea.
5. **Verifică.** Într-o fereastră privată, `/` afișează demo-ul, `/live` cere autentificare GitHub, iar agentul refuză accesul anonim. Conectează-te cu profilul proprietarului. Rulează un job manual și verifică istoricul după reîncărcare. La deconectare, a doua filă trebuie să revină la demo.

### Monitor SEO opțional

Panoul privat cere raportul prin `GET /live/seo` doar când proprietarul deschide monitorul. Pentru conectare, publică întâi serviciul privat de raportare în același cont. Salvează numele Worker-ului ca secret opțional `SEO_SERVICE` în GitHub Actions. Următoarea versiune de producție va include [legătura Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/http/) numită `SEO`. Fără acest secret, monitorul rămâne neconectat.

Serviciul trebuie să accepte `GET https://seo.internal/v1/report` și să întoarcă datele în [formatul versiunii 1](../src/shared/seo.ts), ca JSON cu `Cache-Control: no-store`. Cererea internă nu include cookie-uri sau parametri din browser. Serverul local și demo-ul public nu accesează acest serviciu.

### Costuri și confidențialitate

- În modul live, doar apăsarea butonului **Previzualizare** trimite textul cererii către [Workers AI](https://developers.cloudflare.com/workers-ai/features/json-mode/) și consumă din cota AI. Aplicația separă mai întâi URL-urile sursă. Previzualizarea nu face căutări și nu deschide pagini. Evită datele secrete. Dacă modelul e indisponibil, verifică propunerea obținută prin reguli înainte să o salvezi.
- Demo-ul și `npm run dev` folosesc date simulate. Pentru servicii reale local, rulează `npx wrangler login`, apoi `npm run dev:live`. Pentru căutare după subiect, setează întâi `SEARCH_ENABLED=true` în terminal. Păstrează serverul accesibil doar local, deoarece în dezvoltare autentificarea este ocolită pe adresa locală.
- Fără URL, [Mwmbl](https://developer.mwmbl.org/) primește doar subiectul. Limita anonimă este de 1.000 de căutări lunar și o cerere pe secundă, împărțite pe IP. La epuizarea cotei, căutarea se oprește. Folosește subiecte publice și surse pe care ai permisiunea să le urmărești.
- Agentul deschide până la trei pagini HTTPS publice. Workers AI primește instrucțiunile, câmpurile și conținutul selectat. Limita este de 30 de linkuri și 15 rezultate pe pagină, fără paginare. Verifică informațiile la sursă. Blocajele și cotele pot genera rulări parțiale sau eșuate.
- Începe manual. Programările continuă cu fila închisă. Verifică [limitele browserului](https://developers.cloudflare.com/browser-run/limits/) și [consumul AI](https://developers.cloudflare.com/workers-ai/platform/pricing/). Conturile cu plată pot genera costuri.
- Verificările locale se fac cu `npm run check` și `npm run test:e2e`. Pe Windows, Playwright folosește Chrome. Pe alte sisteme instalează Chromium cu `npx playwright install chromium --only-shell`.
