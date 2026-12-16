<img src="brand/mark.svg" alt="" width="42">

# The Crawler

[**Încearcă demo-ul**](https://crawler.brtechs.ro/) · [English](README.md) · [Pornire locală](#pornire-locală) · [Publicare pe Cloudflare](docs/deploy.md#publicare-pe-cloudflare) · [Identitate vizuală](brand/the-crawler.pdf)

Urmărește un subiect sau o pagină de anunțuri la intervalul ales. Vezi ofertele noi, schimbările de preț și istoricul fiecărui rezultat.

**Încearcă în 30 de secunde.** În [demo](https://crawler.brtechs.ro/), alege **RO** și scrie *Chirii în Cluj până la 600 € la 6 ore*. Apasă **Previzualizare**, verifică filtrul și salvează. Jobul rămâne în pauză. Apasă **Rulează acum** pentru a vedea rezultate simulate.

În demo, textul rămâne în browser. Aplicația folosește un model AI deja disponibil pe dispozitiv sau reguli locale. Spațiul privat folosește Workers AI. Ambele verifică propunerea la fel ca [integrarea cu Codex și Claude Code](docs/mcp.md#creează-un-job-dintr-un-prompt).

**Dictare.** Dacă browserul poate recunoaște deja vorbirea pe dispozitiv în limba interfeței, lângă câmpurile de text apare un microfon. Apasă pe el ca să începi. Oprește dictarea pentru a insera textul sau apasă Escape pentru a anula. Sunetul rămâne pe dispozitiv. Verifică textul înainte de previzualizare sau salvare.

![Cronologia rulărilor și comenzile de monitorizare](docs/prezentare.png)

## Ce se întâmplă între două rulări

- **Căutare.** Scrie un subiect, de exemplu *mechanical keyboards*, sau alege până la trei pagini publice. Stabilește câmpurile și filtrele pentru fiecare job.
- **Comparație.** Fiecare rezultat trimite la o adresă găsită în pagină. Când prețul se schimbă, anunțul se actualizează și prețul anterior rămâne în istoric.
- **Export.** Filtrează rezultatele, previzualizează rezumatul în Markdown sau exportă coloanele vizibile în CSV ori JSON. Interfața este disponibilă în română și engleză.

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

Deschide adresa afișată de Vite. La rădăcină găsești demo-ul. **La `/live` rulează local agentul real** cu SQLite, programări și anunțuri simulate. Ambele funcționează fără chei. Deschide două file și pornește un job în prima.

## Cu Codex sau Claude Code

La `/live`, deschide **Setări → Conectează Codex sau Claude**. Alege **Configurează Codex în trei pași** sau urmează [ghidul MCP](docs/mcp.md#conectarea-aplicației). Nu pune cheia în chat. Apoi încearcă acest prompt.

> În The Crawler, previzualizează jobul „Biciclete București”. Vreau biciclete de oraș din București cu prețul de cel mult 1.500 lei. Adaugă un câmp pentru mărimea cadrului și scrie rezumatele în română. Salvează jobul în pauză, cu un interval de șase ore.

Verifică filtrul și sursele în **Joburi** la `/live`. Doar din dashboard poți alege **Rulează acum** sau **Activează programarea**.

<details>
<summary>Prompturi pentru configurare și publicare</summary>

**Local**

> Citește AGENTS.md. Pornește proiectul local cu datele simulate implicite. Verifică la /live un job care are doar subiect și dă-mi linkul local. Lasă serviciile cloud oprite.

**Cloud**

> Urmează docs/deploy.md și publică o copie a proiectului pe Cloudflare. Confirmă contul și domeniul înainte de publicare. Păstrează demo-ul public și /live accesibil doar cu ID-ul meu GitHub. Folosește stocarea securizată pentru secrete și doar planuri gratuite. Verifică ambele adrese.

</details>

## Cum funcționează

Un singur [agent TypeScript](src/worker/agent.ts) gestionează programările și istoricul SQLite. [Puppeteer](src/worker/crawl.ts) deschide paginile, [Workers AI](src/worker/extract.ts) extrage câmpurile, iar interfața React se actualizează prin WebSocket. În producție, agentul continuă să lucreze după ce închizi fila.

Căutarea fără URL folosește [cota gratuită Mwmbl](https://developer.mwmbl.org/). Dacă introduci un URL, agentul sare peste căutare. Rulările reale consumă din cotele Cloudflare. [Configurare și limite](docs/deploy.md#publicare-pe-cloudflare) · [Decizii tehnice](AGENTS.md) · [Verificări](https://github.com/brtechscloud/the-crawler/actions/workflows/verify-and-deploy.yml)
