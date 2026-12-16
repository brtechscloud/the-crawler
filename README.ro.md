<img src="brand/mark.svg" alt="" width="44">

# The Crawler

[**Încearcă demo-ul**](https://the-crawler.brtechs-cloud.workers.dev/) · [English](README.md) · [Ghid de identitate vizuală](brand/the-crawler.pdf) · [Versiuni](https://github.com/brtechscloud/the-crawler/releases/latest)

[![Verificare și publicare](https://github.com/brtechscloud/the-crawler/actions/workflows/verify-and-deploy.yml/badge.svg)](https://github.com/brtechscloud/the-crawler/actions/workflows/verify-and-deploy.yml)

Urmărește anunțuri publice și vezi ce s-a schimbat de la ultima verificare. Un agent Cloudflare rulează la intervalul ales, extrage câmpurile care te interesează și păstrează în SQLite rezultatele fiecărei rulări.

![Prezentare în limba română cu ultimele rulări și cele trei joburi monitorizate](docs/prezentare.png)

## Încearcă aplicația într-un minut

1. Deschide demo-ul, alege **RO** și apasă **Rulează acum** în dreptul jobului **Bucharest apartments**.
2. Deschide **Istoric** și extinde ultima rulare. Vezi ce anunțuri sunt noi, care s-au schimbat și care au rămas la fel.
3. În **Rezultate**, selectează un job, filtrează rândurile și exportă coloanele vizibile în CSV sau JSON.
4. Editează sursele, câmpurile, șablonul sau programarea. Poți schimba oricând limba interfeței. Pentru fiecare job alegi separat limba rezumatelor generate.

Demo-ul folosește date de exemplu și simulează programarea cât timp pagina este deschisă. Dacă browserul permite stocarea locală, păstrează până la 150 de rulări. Poți reveni la exemplele inițiale din **Setări**. Demo-ul nu consumă din cotele pentru Cloudflare Browser Rendering sau Workers AI.

![Istoricul în română cu detaliile unei rulări](docs/istoric.png)

## Pornire locală

Ai nevoie de Node.js 24 și npm. Serverul implicit de dezvoltare pornește fără credențiale.

```sh
npm ci
npm run dev
```

Deschide adresa locală afișată de Vite și alege pagina în funcție de ce vrei să verifici.

| Cale | Cu `npm run dev` | În producție |
| --- | --- | --- |
| `/` | Demo interactiv local | Același demo, cu date separate în fiecare browser |
| `/live` | Agent real, SQLite local și date simulate | [Spațiu privat](https://the-crawler.brtechs-cloud.workers.dev/live) cu autentificare GitHub și servicii Cloudflare |

Pentru a folosi serviciile reale din mediul local, rulează `npx wrangler login`, apoi `npm run dev:live`. Acest mod consumă din cota Cloudflare. Cele două moduri de dezvoltare au baze de date separate în `.wrangler/` și permit acces fără autentificare pe adresa locală. Păstrează serverul de dezvoltare accesibil doar local.

### Reproducerea unei rulări reale

Creează un job cu subiectul **Books** și sursa [Books to Scrape](https://books.toscrape.com/). Lasă programarea oprită. Pentru a reproduce testul, folosește aceleași instrucțiuni de extragere în engleză.

> Extract only the first three books in page order. Preserve the titles and displayed GBP prices. Use the availability text as the summary.

Rulează jobul de două ori. Cu versiunea publicată a extractorului, prima rulare a găsit trei cărți noi. A doua a identificat aceleași cărți, fără adăugări sau modificări. Rezultatele depind de conținutul paginii și de model.

Poți folosi și un URL de căutare precum `https://example.com/search?q={query}`. Aplicația codifică subiectul și îl inserează în calea URL-ului sau în parametrii de căutare. Când căutarea web este oprită, poți salva un subiect fără URL ca schiță.

## Arhitectură

```mermaid
flowchart LR
  Demo[Demo public] --> Fixtures[Date simulate în browser]
  Owner[Interfață React privată] <-->|WebSocket| Worker[Worker și GitHub OAuth]
  Worker <-->|routeAgentRequest| Agent[CrawlerAgent]
  Agent <-->|this.sql| DB[(SQLite)]
  Agent -->|scheduleEvery sau rulare manuală| Queue[Execuție programată]
  Queue --> Browser[Cloudflare Puppeteer]
  Browser -->|Linkuri numerotate și text| AI[Workers AI]
  AI --> Rules[Validare și filtrare]
  Rules -->|Salvare rezultate și istoric| Agent
```

- [Worker-ul](src/worker/index.ts) verifică accesul la spațiul proprietarului. [Agentul](src/worker/agent.ts) gestionează rulările manuale și recurente și notifică interfețele conectate când datele se schimbă.
- [Modulul de captură](src/worker/crawl.ts) închide browserul înainte de [extragerea cu AI](src/worker/extract.ts). Modelul alege un link numerotat dintre cele găsite pe pagină. Zod validează valorile, apoi [regulile comune](src/shared/model.ts) aplică filtrele.
- [Modulul de stocare](src/worker/storage.ts) identifică un anunț prin job și URL-ul canonic. Păstrează valorile curente, configurația folosită la fiecare rulare și rezultatele de la acel moment. Arhivarea oprește programarea și păstrează istoricul. La restaurare, jobul rămâne în pauză.
- [Modulul de afișare și export](src/shared/output.ts) formatează datele, sumele și unitățile. Un job poate avea până la 16 câmpuri, inclusiv titlul, URL-ul, prețul și rezumatul. Șabloanele acceptă text simplu sau Markdown, de exemplu `[{{title}}]({{url}}) · {{price}}`.

## Verificare și publicare

```sh
npm run check
npx playwright install chromium --only-shell
npm run test:e2e
```

Prima comandă generează tipurile pentru Worker, rulează TypeScript, ESLint și testele unitare, apoi construiește aplicația. Playwright verifică demo-ul pe mobil și sincronizarea între două file conectate la același agent. Pe Windows, testele folosesc Chrome instalat.

[GitHub Actions](.github/workflows/verify-and-deploy.yml) verifică fiecare pull request și publică versiunile de pe `main` după verificări, dacă este configurat `LIVE_HOST`. Pentru o instanță proprie, înregistrează o aplicație GitHub OAuth cu adresa de revenire `https://<LIVE_HOST>/live/callback` și configurează GitHub Actions.

| Setare | Valori |
| --- | --- |
| Variabile ale repository-ului | `LIVE_HOST` (doar domeniul), `OWNER_ID` (ID-ul numeric GitHub), `OAUTH_CLIENT_ID` |
| Secrete ale repository-ului | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (drept de scriere Workers Scripts pentru acel cont), `OAUTH_CLIENT_SECRET` |
| Variabilă opțională | `SEARCH_ENABLED=true` doar dacă ai configurat AI Gateway implicit și ai credite disponibile pentru căutarea prin Ceramic |

Autentificarea folosește PKCE și verifică ID-ul numeric din profilul public GitHub. Worker-ul emite un cookie de sesiune semnat, valabil opt ore. După verificare, aplicația nu păstrează tokenul GitHub. Accesul se verifică la deschiderea conexiunii WebSocket. Pe un dispozitiv partajat, închide și celelalte file ale spațiului privat când te deconectezi.

## Limitele prototipului

- Programările reale funcționează și după închiderea browserului. Intervalul poate fi între un minut și 30 de zile. Între rulări există o pauză de 20 de secunde. Începe cu rulări manuale pentru a urmări consumul cotei Cloudflare.
- O rulare procesează cel mult trei pagini HTTPS publice. Pentru fiecare pagină analizează până la 30 de linkuri candidate și extrage cel mult 15 rezultate. Resursele încărcate trebuie să aibă aceeași origine ca pagina. Aplicația nu parcurge paginile următoare și nu se autentifică pe site-urile monitorizate. Folosește surse pe care ai permisiunea să le urmărești.
- Paginile blocate, cotele epuizate sau răspunsurile invalide ale modelului pot duce la rulări eșuate sau parțiale. Istoricul real nu este completat cu date simulate. Verifică informațiile extrase direct la sursă.
- Un singur Durable Object deservește un spațiu de lucru mic. La fiecare modificare, interfața reîncarcă joburile, anunțurile și rezumatele rulărilor. Detaliile istorice se încarcă la cerere.

Deciziile tehnice sunt în [AGENTS.md](AGENTS.md), iar regulile de identitate vizuală în [brand/tokens.md](brand/tokens.md).
