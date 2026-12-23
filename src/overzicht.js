// De pagina /overzicht: bezoeken en inschrijvingen per kanaal, alleen voor Dries.

import { dagInBelgie, dagenTerug } from './bezoek.js';
import { leesTelling } from './teller.js';

const PERIODES = { 7: '7 dagen', 30: '30 dagen', 365: '12 maanden' };
const ZONDER_LABEL = {
  '~zoekmachine': 'Zoekmachine (gewoon gezocht)',
  '~sociaal': 'Sociale media',
  '~andere-site': 'Link op een andere site',
  '~rechtstreeks': 'Rechtstreeks (adres getypt, mail of app)',
  '~overige': 'Overige labels',
};
const PAGINANAMEN = {
  '/': 'Startpagina', '/hoe-het-werkt': 'Hoe het werkt', '/formules': 'Formules', '/veiligheid': 'Veiligheid',
  '/vragen': 'Vragen', '/contact': 'Contact', '/datalek': 'Datalek', '/privacy': 'Privacyverklaring', '/voorwaarden': 'Voorwaarden',
};

const veilig = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const getal = (n) => n.toLocaleString('nl-BE');
const datum = (dag) => new Date(`${dag}T12:00:00Z`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export function kanaalnaam(bron) {
  if (ZONDER_LABEL[bron]) return ZONDER_LABEL[bron];
  if (bron === 'onbekend') return 'Zonder label';
  const [eerste, ...rest] = bron.split('/');
  const extra = rest.length ? `: ${rest.join(', ')}` : '';
  if (eerste === 'google') return `Google-advertentie${extra}`;
  if (eerste === 'folder' || eerste.startsWith('folder-')) return `QR-code folder${eerste.slice(6).replace('-', ': ')}`;
  if (eerste === 'poster' || eerste.startsWith('poster-')) return `QR-code poster${eerste.slice(6).replace('-', ': ')}`;
  return eerste + extra;
}

function maandag(dag) {
  return dagenTerug(dag, (new Date(`${dag}T12:00:00Z`).getUTCDay() + 6) % 7);
}

export function vatSamen(rijen) {
  const kanalen = new Map([['folder', [0, 0]]]);
  const paginas = new Map();
  const weken = new Map();
  const totaal = [0, 0];
  const plus = (kaart, sleutel, kolom, n) => {
    if (!kaart.has(sleutel)) kaart.set(sleutel, [0, 0]);
    kaart.get(sleutel)[kolom] += n;
  };
  for (const r of rijen) {
    const kolom = r.soort === 'inschrijving' ? 1 : 0;
    totaal[kolom] += r.aantal;
    plus(kanalen, r.bron, kolom, r.aantal);
    plus(weken, maandag(r.dag), kolom, r.aantal);
    if (kolom === 0) plus(paginas, r.pagina, 0, r.aantal);
  }
  const meesteEerst = (k) => [...k].sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]);
  return { totaal, kanalen: meesteEerst(kanalen), paginas: meesteEerst(paginas), weken: [...weken].sort((a, b) => (a[0] < b[0] ? 1 : -1)) };
}

function tabel(kop, rijen, kolommen) {
  const hoofd = [kop, ...kolommen].map((k, i) => `<th scope="col"${i ? ' class="getal"' : ''}>${k}</th>`).join('');
  const lijf = rijen.map(([naam, cijfers]) => `<tr><th scope="row">${veilig(naam)}</th>${kolommen.map((_, i) => `<td class="getal">${getal(cijfers[i])}</td>`).join('')}</tr>`).join('\n');
  return `<table>\n<thead><tr>${hoofd}</tr></thead>\n<tbody>\n${lijf}\n</tbody>\n</table>`;
}

export function pagina(rijen, periode, productie) {
  const s = vatSamen(rijen);
  const beide = ['Bezoeken', 'Aanmeldingen'];
  const keuze = Object.entries(PERIODES).map(([d, naam]) => (Number(d) === periode
    ? `<strong aria-current="page">${naam}</strong>` : `<a href="/overzicht?dagen=${d}">${naam}</a>`)).join(' · ');
  return `<!DOCTYPE html>
<html lang="nl-BE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Overzicht bezoeken · Waakzaam</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts/fonts.css">
<link rel="stylesheet" href="/css/site.css">
<style>
.lezen table { font-size: 18px; }
.lezen th, .lezen td { overflow-wrap: normal; word-break: normal; padding-inline: 0 8px; }
.lezen th[scope="col"] { font-size: 16px; }
.lezen th[scope="row"] { font-weight: 500; text-align: left; overflow-wrap: break-word; }
.lezen .getal { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; padding-inline: 8px 0; }
</style>
</head>
<body>
<main class="wrap lezen">
<h1>Bezoeken en aanmeldingen</h1>
${productie ? '' : '<p><strong>Dit is een testversie.</strong> Ze telt alleen bezoeken aan deze testversie, niet aan waakzaam.com.</p>\n'}<p>Periode: ${keuze}</p>
<p><strong>${getal(s.totaal[0])}</strong> bezoeken en <strong>${getal(s.totaal[1])}</strong> aanmeldingen voor de wachtlijst.</p>
<h2>Via welke weg?</h2>
${tabel('Kanaal', s.kanalen.map(([b, c]) => [kanaalnaam(b), c]), beide)}
<h2>Op welke pagina kwamen ze binnen?</h2>
${s.paginas.length ? tabel('Pagina', s.paginas.map(([p, c]) => [PAGINANAMEN[p] || p, c]), ['Bezoeken']) : '<p>Nog geen bezoeken in deze periode.</p>'}
<h2>Per week</h2>
${s.weken.length ? tabel('Week van', s.weken.map(([w, c]) => [datum(w), c]), beide) : '<p>Nog geen cijfers in deze periode.</p>'}
<h2>Zo lees je dit</h2>
<ul>
<li>Een bezoek is iemand die op de site binnenkomt. Verder klikken op de site telt niet opnieuw. Wie later terugkomt, telt wel opnieuw.</li>
<li>Wie een QR-code scant en de pagina opent, telt als één bezoek bij die folder.</li>
<li>Een aanmelding is een ingevuld formulier. In Brevo zie je wie zijn inschrijving ook bevestigde.</li>
<li>De cijfers zijn een goede schatting. Sommige robots glippen erdoor en sommige apps geven niet door waar iemand vandaan komt.</li>
</ul>
<p><a href="/">Naar de website</a></p>
</main>
</body>
</html>
`;
}

async function gelijk(a, b) {
  const code = new TextEncoder();
  const [x, y] = await Promise.all([a, b].map(async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', code.encode(t)))));
  return x.reduce((verschil, byte, i) => verschil | (byte ^ y[i]), 0) === 0;
}

async function magBinnen(request, env) {
  const [soort, waarde] = (request.headers.get('Authorization') || '').split(' ');
  if (soort !== 'Basic' || !waarde) return false;
  let tekst;
  try {
    tekst = new TextDecoder().decode(Uint8Array.from(atob(waarde), (c) => c.charCodeAt(0)));
  } catch {
    return false;
  }
  // De gebruikersnaam maakt niet uit, alleen het wachtwoord telt.
  return gelijk(tekst.slice(tekst.indexOf(':') + 1), env.OVERZICHT_WACHTWOORD);
}

const gewoon = (tekst, status, extra = {}) => new Response(tekst, {
  status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
});

export async function overzicht(request, env, productie) {
  // Op de echte site altijd achter een wachtwoord. Testversies hebben enkel hun eigen testcijfers.
  if (productie) {
    if (!env.OVERZICHT_WACHTWOORD) return gewoon('Het overzicht is nog niet ingesteld.', 503);
    if (!(await magBinnen(request, env))) {
      return gewoon('Je hebt een wachtwoord nodig.', 401, { 'WWW-Authenticate': 'Basic realm="Waakzaam overzicht", charset="UTF-8"' });
    }
  }
  const gevraagd = Number(new URL(request.url).searchParams.get('dagen'));
  const periode = PERIODES[gevraagd] ? gevraagd : 30;
  try {
    const rijen = await leesTelling(env, dagenTerug(dagInBelgie(), periode - 1));
    return new Response(pagina(rijen, periode, productie), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
    });
  } catch {
    console.error('Overzicht: teller werkt niet');
    return gewoon('De cijfers zijn nu niet beschikbaar. Probeer het straks opnieuw.', 503);
  }
}
