<img src="brand/mark.svg" alt="" width="42">

# The Crawler

[**Încearcă demo-ul**](https://crawler.brtechs.ro/) · [Spațiu privat](https://crawler.brtechs.ro/live) · [English](README.md) · [Pornire locală](#pornire-locală) · [Publicare pe Cloudflare](docs/deploy.md#publicare-pe-cloudflare) · [Identitate vizuală](brand/the-crawler.pdf)

Descrie căutarea în română sau engleză. Urmărește anunțurile noi și schimbările de preț la intervalul ales.

În [demo](https://crawler.brtechs.ro/), alege **RO** și scrie în câmpul **Ce vrei să urmărești?**

> Biciclete de oraș în București până la 1.500 lei, la 6 ore. Cele mai noi 5 anunțuri.

La **Previzualizare**, formularul include deja căutările pe OLX și Publi24. Modifică sursele, bugetul, coloanele sau programarea înainte de salvare. Vezi **Ce pot cere?** Dacă depășești 1.200 de caractere, textul rămâne intact.

Demo-ul păstrează schițele în browser. Aici rulează doar exemplele. Pentru căutări reale, folosește [spațiul privat](https://crawler.brtechs.ro/live), accesibil doar proprietarului. Joburile noi pornesc în pauză.

**Lipsește microfonul?** Verifică **Opțiuni de dictare** sub câmpul de text. Aplicația transcrie local și necesită pachetul de limbă deja instalat.

![Cronologia rulărilor și comenzile de monitorizare](docs/prezentare.png)

## Ce se întâmplă între două rulări

- **Căutare.** O rulare verifică până la trei pagini publice. „Cele mai noi” folosește datele de publicare vizibile acolo. Pentru fiecare sursă vezi erorile și numărul de anunțuri înainte de filtrare.
- **Comparație.** Deschide anunțul original din spațiul privat. Istoricul păstrează schimbările de preț fără să dubleze anunțul.
- **Programare.** Alege un interval și, opțional, o limită de 1–365 de încercări. Rulările manuale nu se numără.
- **Export.** Filtrează rezultatele, previzualizează rezumatul în Markdown sau exportă în CSV ori JSON. Extragerea numerelor de telefon și trimiterea prin e-mail nu sunt disponibile.

### Rezultate măsurate pe Cloudflare

| Căutare | Pagini | Durată | Rezultat |
| --- | ---: | ---: | --- |
| Doar subiect · *mechanical keyboards* | 3 | 23,72 s | 5 rezultate |
| [Books to Scrape](https://books.toscrape.com/) · primele trei cărți | 1 | 9,31 s | 3 noi |
| Același job, repetat | 1 | 7,94 s | 3 neschimbate, 0 duplicate |

Sunt rulări individuale. Durata și relevanța depind de site și de model.

## Pornire locală

Cu Node.js 24 și npm, rulează din directorul proiectului.

```sh
npm ci
npm run dev
```

Deschide adresa afișată de Vite pentru demo. La **`/live`**, agentul local execută programările și salvează anunțuri demonstrative în SQLite. Ambele funcționează fără chei.

## Cu Codex sau Claude Code

La `/live`, deschide **Setări → Conectează Codex sau Claude**. Alege **Configurează Codex în trei pași** sau urmează [ghidul MCP](docs/mcp.md#conectarea-aplicației). Nu pune cheia în chat.

> Folosește list_skills și prepare_job din The Crawler pentru biciclete de oraș în București până la 1.500 lei, la 6 ore. Include mărimea cadrului. Arată-mi sursele și filtrele. Așteaptă aprobarea mea înainte de salvare.

Prin [MCP](docs/mcp.md#creează-un-job-dintr-un-prompt) poți crea joburi în pauză. Rezultatele rămân private. Alege **Rulează acum** sau **Activează programarea** în **Joburi** la `/live`.

<details>
<summary>Prompturi pentru configurare și publicare</summary>

**Local**

> Citește AGENTS.md. Pornește proiectul local cu datele simulate implicite. Verifică la /live un job care are doar subiect și dă-mi linkul local. Lasă serviciile cloud oprite.

**Cloud**

> Urmează docs/deploy.md și publică o copie a proiectului pe Cloudflare. Confirmă contul și domeniul înainte de publicare. Păstrează demo-ul public și /live accesibil doar cu ID-ul meu GitHub. Folosește stocarea securizată pentru secrete și doar planuri gratuite. Verifică ambele adrese.

</details>

## Cum funcționează

Un singur [agent Cloudflare](src/worker/agent.ts) scris în TypeScript gestionează programările și istoricul SQLite. Interfața React se actualizează prin WebSocket. În producție, agentul continuă să lucreze după ce închizi fila.

Cu `SEARCH_ENABLED=true`, agentul caută biciclete și plăci video din România direct pe [OLX și Publi24](src/worker/market-listings.ts). Alte subiecte pot folosi [cota gratuită Mwmbl](https://developer.mwmbl.org/). URL-urile introduse manual au prioritate. La epuizarea cotei, aplicația nu trece la un serviciu cu plată.

Demo-ul folosește reguli locale sau un model disponibil pe dispozitiv. Previzualizarea privată folosește Workers AI și revine la reguli dacă e nevoie. Alte site-uri și câmpurile personalizate pot necesita [Puppeteer](src/worker/crawl.ts) și [Workers AI](src/worker/extract.ts). Se aplică limitele Cloudflare.

[Configurare și limite](docs/deploy.md#publicare-pe-cloudflare) · [Decizii tehnice](AGENTS.md) · [Verificări](https://github.com/brtechscloud/the-crawler/actions/workflows/verify-and-deploy.yml)
