// De pagina /overzicht: bezoeken en inschrijvingen per kanaal, alleen voor Dries.

import { dagInBelgie, dagenTerug } from './bezoek.js';
import { leesTelling } from './teller.js';

const PERIODES = { 7: '7 dagen', 30: '30 dagen', 365: '12 maanden' };
const ZONDER_LABEL = {
  '~zoekmachine': 'Gewoon gezocht (Google, Bing)',
  '~rechtstreeks': 'Direct (adres getypt, mail of app)',
  '~sociaal': 'Sociale media',
  '~andere-site': 'Link op een andere site',
};
// Advertentiegroepen: de labels (utm_content) in de links van de Google-campagne.
const GROEPEN = {
  'google/wachtlijst-2027/zelf': 'Zelf leren herkennen',
  'google/wachtlijst-2027/ouders': 'Ouders beschermen',
  'google/wachtlijst-2027/cursus': 'Cursus of training',
  'google/wachtlijst-2027/datalek': 'Datalek',
};
const SITELINKS = {
  'google/wachtlijst-2027/sitelink-hoe': 'Extra link: Hoe het werkt',
  'google/wachtlijst-2027/sitelink-formules': 'Extra link: Formules',
  'google/wachtlijst-2027/sitelink-veiligheid': 'Extra link: Veiligheid',
  'google/wachtlijst-2027/sitelink-vragen': 'Extra link: Vragen',
};
const PAGINANAMEN = {
  '/': 'Startpagina', '/hoe-het-werkt': 'Hoe het werkt', '/formules': 'Formules', '/veiligheid': 'Veiligheid',
  '/vragen': 'Vragen', '/contact': 'Contact', '/datalek': 'Datalek', '/privacy': 'Privacyverklaring', '/voorwaarden': 'Voorwaarden',
};

const veilig = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const getal = (n) => n.toLocaleString('nl-BE');
const datum = (dag) => new Date(`${dag}T12:00:00Z`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export function kanaalnaam(bron) {
  const bekend = ZONDER_LABEL[bron] || GROEPEN[bron] || SITELINKS[bron];
  if (bekend) return bekend;
  if (bron === '~overige') return 'Overige labels';
  const [eerste, ...rest] = bron.split('/');
  const extra = rest.length ? `: ${rest.join(', ')}` : '';
  if (bron === 'google') return 'Google-advertenties';
  if (eerste === 'google') return rest.join(', ');
  if (eerste === 'folder' || eerste.startsWith('folder-')) return `QR-code folder${eerste.slice(6).replace('-', ': ')}`;
  if (eerste === 'poster' || eerste.startsWith('poster-')) return `QR-code poster${eerste.slice(6).replace('-', ': ')}`;
  return eerste + extra;
}

function maandag(dag) {
  return dagenTerug(dag, (new Date(`${dag}T12:00:00Z`).getUTCDay() + 6) % 7);
}

export function vatSamen(rijen) {
  // Deze kanalen staan er altijd, ook met 0 bezoeken.
  const metLabel = new Map([['folder', [0, 0]], ['google', [0, 0]]]);
  const zonderLabel = new Map(Object.keys(ZONDER_LABEL).map((k) => [k, [0, 0]]));
  const google = new Map(Object.keys(GROEPEN).map((k) => [k, [0, 0]]));
  const zonder = [0, 0];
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
    if (ZONDER_LABEL[r.bron] || r.bron === 'onbekend') {
      zonder[kolom] += r.aantal;
      if (r.bron !== 'onbekend') plus(zonderLabel, r.bron, kolom, r.aantal);
    } else if (r.bron.split('/')[0] === 'google') {
      plus(metLabel, 'google', kolom, r.aantal);
      if (r.bron !== 'google') plus(google, r.bron, kolom, r.aantal);
    } else plus(metLabel, r.bron, kolom, r.aantal);
    plus(weken, maandag(r.dag), kolom, r.aantal);
    if (kolom === 0) plus(paginas, r.pagina, 0, r.aantal);
  }
  const meesteEerst = (k) => [...k].sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]);
  return {
    totaal, zonder, metLabel: meesteEerst(metLabel), zonderLabel: meesteEerst(zonderLabel), google: meesteEerst(google),
    paginas: meesteEerst(paginas), weken: [...weken].sort((a, b) => (a[0] < b[0] ? 1 : -1)),
  };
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
.lezen th[scope="row"] { font-weight: 500; text-align: left; overflow-wrap: anywhere; }
.lezen .getal { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; padding-inline: 8px 0; }
</style>
</head>
<body>
<main class="wrap lezen">
<h1>Bezoeken en aanmeldingen</h1>
${productie ? '' : '<p><strong>Dit is een testversie.</strong> Ze telt alleen bezoeken aan deze testversie, niet aan waakzaam.com.</p>\n'}<p>Periode: ${keuze}</p>
<p><strong>${getal(s.totaal[0])}</strong> bezoeken en <strong>${getal(s.totaal[1])}</strong> aanmeldingen voor de wachtlijst.</p>
<h2>Via je folder of een advertentie</h2>
${tabel('Kanaal', s.metLabel.map(([b, c]) => [kanaalnaam(b), c]), beide)}
<h3>Google-advertenties per groep</h3>
${tabel('Advertentiegroep', s.google.map(([b, c]) => [kanaalnaam(b), c]), beide)}
<h2>Uit zichzelf gekomen</h2>
<p>Deze mensen kwamen zonder folder of advertentie: samen <strong>${getal(s.zonder[0])}</strong> bezoeken en <strong>${getal(s.zonder[1])}</strong> aanmeldingen.</p>
${tabel('Kanaal', s.zonderLabel.map(([b, c]) => [kanaalnaam(b), c]), ['Bezoeken'])}
<h2>Op welke pagina kwamen ze binnen?</h2>
${s.paginas.length ? tabel('Pagina', s.paginas.map(([p, c]) => [PAGINANAMEN[p] || p, c]), ['Bezoeken']) : '<p>Nog geen bezoeken in deze periode.</p>'}
<h2>Per week</h2>
${s.weken.length ? tabel('Week van', s.weken.map(([w, c]) => [datum(w), c]), beide) : '<p>Nog geen cijfers in deze periode.</p>'}
<h2>Zo lees je dit</h2>
<ul>
<li>Een bezoek is iemand die op de site binnenkomt. Verder klikken op de site telt niet opnieuw. Wie later terugkomt, telt wel opnieuw.</li>
<li>Wie een QR-code scant en de pagina opent, telt als één bezoek bij die folder.</li>
<li>Onder een Google-advertentie staan ook extra links, zoals “Formules”. Wie daarop klikt, staat apart. Van die mensen weten we de advertentiegroep niet.</li>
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
