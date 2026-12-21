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
| `public/` | De pagina's, lettertypes (zelf gehost), afbeeldingen en `js/wachtlijst.js` |
| `src/index.js` | Worker: beveiligingsheaders, www-doorsturing, `/api/wachtlijst`, `/api/contact` (mailt naar CONTACT_NAAR via Brevo; testversies versturen nooit) |
| `src/validatie.js` | Controle van een inschrijving |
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
| `TURNSTILE_SECRET` | Cloudflare > Turnstile (optioneel, spambescherming) |

De Turnstile-sitekey (publiek) komt in `public/index.html` op `data-sitekey` van `#wl-turnstile`.

Brevo-contactattributen die moeten bestaan: `FIRSTNAME` (standaard), en zelf aan te maken als tekst: `POSTCODE`, `VOOR_WIE`, `KANALEN`, `FORMULE`.

## Lokaal testen

```
npm ci
npm run dev      # http://localhost:8787, testmodus
npm run check    # alles wat GitHub ook controleert
```
