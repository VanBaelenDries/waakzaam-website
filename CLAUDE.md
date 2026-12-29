# Afspraken voor deze repository

- Taal van de site en de code-commentaar: Nederlands (Vlaanderen). Doelpubliek: senioren, dus grote letters, hoog contrast, eenvoudige taal.
- Nooit rechtstreeks op `main` pushen. Altijd een tak + pull request; Dries keurt goed en voegt samen.
- Geen trackers, pixels, externe lettertypes of CDN-scripts. Enige uitzondering: Cloudflare Turnstile.
- Geen geheimen in de code. Geen persoonsgegevens loggen.
- Testversies (alles behalve `PRODUCTIE_HOSTS`) mogen nooit naar de echte Brevo-lijst schrijven.
- Voor elke wijziging: `npm run check` moet slagen.
- Placeholders zoals `[PRIJS START]`, `[NAAM]` en `[E-MAILADRES]` vult alleen Dries in.
- Elk nieuw systeem of nieuwe dienst krijgt vóór gebruik: back-up, beveiliging, bewaking met alarm, updates en een nagekeken limiet. Nieuw onderdeel van de site? Voeg het toe aan `src/gezond.js`.
