# Website Waakzaam (waakzaam.com)

Landingspagina met wachtlijst. Draait als Cloudflare Worker met statische bestanden.

## Hoe een wijziging live gaat

1. Maak een nieuwe tak (branch) en een pull request. Werk nooit rechtstreeks op `main`.
2. GitHub Actions controleert automatisch: tests, HTML, bouw en geheimen.
3. Cloudflare zet de tak op een eigen testadres (`<tak>-waakzaam-website.<account>.workers.dev`).
   Daar komen inschrijvingen nooit op de echte wachtlijst.
4. Dries bekijkt de testversie en voegt de pull request samen.
5. Cloudflare zet `main` binnen een minuut live op waakzaam.com.
6. Terugdraaien: Cloudflare > Workers > waakzaam-website > Deployments > vorige versie > Rollback.

## Mappen

| Pad | Inhoud |
| --- | --- |
| `public/*.html` | De pagina's. Deze bestanden zijn de bron: pas teksten rechtstreeks hier aan. Kop, menu en voet staan in elke pagina en moeten overal gelijk blijven |
| `public/css/site.css` | De opmaak van alle pagina's samen, ook voor gsm en tablet |
| `public/img/` | Het schild, vinkjes en `iconen.svg` (alle iconen in één bestand) |
| `public/js/` | Wachtlijst- en contactformulier, zoekveld bij de vragen, naar het juiste blok springen, mailadres tonen (`mail.js`: in de HTML staat het adres zonder @, tegen spamrobots) |
| `public/fonts/` | Lettertypes, zelf gehost |
| `tools/voorwaarden-naar-site.py` | Zet de algemene voorwaarden (Markdown) in `public/voorwaarden.html` |
| `src/index.js` | Worker: beveiligingsheaders, www-doorsturing, `/api/wachtlijst`, `/api/contact` (mailt naar CONTACT_NAAR via Brevo; testversies versturen nooit) |
| `src/validatie.js` | Controle van een inschrijving |
| `src/cijfers.js` | Aantallen voor de widget op de gsm (`/api/widget/…`) en ontvangst van de Google Ads-cijfers (`/api/advertenties/…`). Alleen de vingerafdruk van elk adres staat in de code |
| `src/gezond.js` | `/api/gezond`: controleert of inschrijven, spamcontrole en teller werken (200 = alles goed, 503 = er hapert iets) |
| `src/mails.js` | `/api/mails`: 503 vanaf 200 van de 300 gratis Brevo-mails per dag. Het aantal zelf staat op het dashboard |
| `tools/bewaking.mjs` | Bewaking van buitenaf: site, `/api/gezond`, certificaat en domeinnamen. Draait elk uur via `.github/workflows/bewaking.yml`. Mislukt ze, dan stuurt GitHub een mail |
| `test/` | Tests (`npm test`) |
| `wrangler.jsonc` | Cloudflare-instellingen |

## Instellingen

Niet-geheime waarden staan in `wrangler.jsonc` onder `vars`:

| Naam | Betekenis |
| --- | --- |
| `PRODUCTIE_HOSTS` | Alleen op deze adressen gaan inschrijvingen naar de echte lijst |
| `BREVO_LIJST_ID` | Nummer van de lijst "Wachtlijst" in Brevo |
| `BREVO_TEST_LIJST_ID` | Nummer van de lijst "Wachtlijst TEST". Leeg = testversie verstuurt niets |
| `BREVO_DOI_TEMPLATE_ID` | Nummer van de bevestigingsmail (double opt-in) in Brevo |

Geheimen staan alleen in Cloudflare (Workers > waakzaam-website > Settings > Variables and Secrets), nooit in deze code:

| Naam | Waar te vinden |
| --- | --- |
| `BREVO_API_KEY` | Brevo > SMTP & API > API-sleutels |
| `TURNSTILE_SECRET` | Cloudflare > Turnstile (spambescherming). Zonder dit geheim weigert de echte site elke inschrijving |
| `DASHBOARD_WACHTWOORD` | Zelf kiezen, minstens 12 tekens |

De Turnstile-sitekey (publiek) staat in `public/js/spamcontrole.js`.

Brevo-contactattributen die moeten bestaan: `FIRSTNAME` (standaard), en zelf aan te maken als tekst: `POSTCODE`, `VOOR_WIE`, `KANALEN`, `FORMULE`, `BRON`.

## Lokaal testen

```
npm ci
npm run dev      # http://localhost:8787, testmodus
npm run check    # alles wat GitHub ook controleert
```
