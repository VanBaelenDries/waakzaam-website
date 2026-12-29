// Het marketing-dashboard: bezoeken en inschrijvingen per kanaal, alleen voor Dries.
// Het adres staat nergens op de site en niet in de sitemap. De echte beveiliging is het wachtwoord,
// want deze code is openbaar.

import { dagInBelgie, dagenTerug } from './bezoek.js';
import { LIMIET, mailsVandaag } from './mails.js';
import { leesTelling } from './teller.js';

export const DASHBOARD = '/marketing-dashboard';
const KOEKJE = '__Host-dashboard';
const DAGEN_AANGEMELD = 30;
const MIN_LENGTE = 12;
const TESTWACHTWOORD = 'testversie-2026';

// De teller bewaart aantallen per dag, niet per uur. Eén dag is dus vandaag, vanaf middernacht.
const PERIODES = { 1: 'Vandaag', 7: '7 dagen', 30: '30 dagen', 365: '12 maanden' };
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
  '/vragen': 'Vragen', '/contact': 'Contact', '/datalek': 'Datalek', '/privacy': 'Privacyverklaring', '/voorwaarden': 'Voorwaarden', '/gebruiksvoorwaarden': 'Gebruiksvoorwaarden',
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

function omslag(titel, inhoud) {
  return `<!DOCTYPE html>
<html lang="nl-BE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titel} · Waakzaam</title>
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts/fonts.css">
<link rel="stylesheet" href="/css/site.css">
<style>
.lezen table { font-size: 18px; }
.lezen th, .lezen td { overflow-wrap: normal; word-break: normal; padding-inline: 0 8px; }
.lezen th[scope="col"] { font-size: 16px; }
.lezen th[scope="row"] { font-weight: 500; text-align: left; overflow-wrap: anywhere; }
.lezen .getal { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; padding-inline: 8px 0; }
.aanmelden { max-width: 420px; }
.aanmelden .veld, .lezen form { margin-block: 24px; }
.fout { font-weight: 600; }
</style>
</head>
<body>
<main class="wrap lezen">
${inhoud}</main>
</body>
</html>
`;
}

/** null = Brevo gaf geen aantal. Een testversie toont dit deel niet. */
const mailregel = (mails) => (mails === null ? 'Het aantal mails is nu niet te lezen.'
  : `Vandaag vertrokken er <strong>${getal(mails)}</strong> van de ${LIMIET} mails die per dag gratis zijn. Nieuwsmails tellen hier niet mee.`);

export function pagina(rijen, periode, productie, mails) {
  const s = vatSamen(rijen);
  const beide = ['Bezoeken', 'Aanmeldingen'];
  const keuze = Object.entries(PERIODES).map(([d, naam]) => (Number(d) === periode
    ? `<strong aria-current="page">${naam}</strong>` : `<a href="${DASHBOARD}?dagen=${d}">${naam}</a>`)).join(' · ');
  return omslag('Marketing-dashboard', `<h1>Bezoeken en aanmeldingen</h1>
${productie ? '' : '<p><strong>Dit is een testversie.</strong> Ze telt alleen bezoeken aan deze testversie, niet aan waakzaam.com.</p>\n'}<p>Periode: ${keuze}</p>
<p><strong>${getal(s.totaal[0])}</strong> bezoeken en <strong>${getal(s.totaal[1])}</strong> aanmeldingen voor de wachtlijst.</p>
<h2>Via je folder of een advertentie</h2>
${tabel('Kanaal', s.metLabel.map(([b, c]) => [kanaalnaam(b), c]), beide)}
<h3>Google-advertenties per groep</h3>
${tabel('Groep', s.google.map(([b, c]) => [kanaalnaam(b), c]), beide)}
<h2>Uit zichzelf gekomen</h2>
<p>Deze mensen kwamen zonder folder of advertentie: samen <strong>${getal(s.zonder[0])}</strong> bezoeken en <strong>${getal(s.zonder[1])}</strong> aanmeldingen.</p>
${tabel('Kanaal', s.zonderLabel.map(([b, c]) => [kanaalnaam(b), c]), ['Bezoeken'])}
<h2>Op welke pagina kwamen ze binnen?</h2>
${s.paginas.length ? tabel('Pagina', s.paginas.map(([p, c]) => [PAGINANAMEN[p] || p, c]), ['Bezoeken']) : '<p>Nog geen bezoeken in deze periode.</p>'}
${periode === 1 ? '' : `<h2>Per week</h2>
${s.weken.length ? tabel('Week van', s.weken.map(([w, c]) => [datum(w), c]), beide) : '<p>Nog geen cijfers in deze periode.</p>'}
`}${mails === undefined ? '' : `<h2>Mails via Brevo</h2>
<p>${mailregel(mails)}</p>
`}<h2>Zo lees je dit</h2>
<ul>
<li>Een bezoek is iemand die op de site binnenkomt. Verder klikken op de site telt niet opnieuw. Wie later terugkomt, telt wel opnieuw.</li>
<li>Wie een QR-code scant en de pagina opent, telt als één bezoek bij die folder.</li>
<li>Onder een Google-advertentie staan ook extra links, zoals “Formules”. Wie daarop klikt, staat apart. Van die mensen weten we de advertentiegroep niet.</li>
<li>Een aanmelding is een ingevuld formulier. In Brevo zie je wie zijn inschrijving ook bevestigde.</li>
<li>De cijfers zijn een goede schatting. Sommige robots glippen erdoor en sommige apps geven niet door waar iemand vandaan komt.</li>
</ul>
<form method="post" action="${DASHBOARD}/afmelden"><button class="knop" type="submit">Afmelden</button></form>
`);
}

function aanmeldpagina(productie, fout = '') {
  return omslag('Aanmelden', `<div class="aanmelden">
<h1>Aanmelden</h1>
<p>Dit deel van de site is alleen voor Waakzaam zelf.</p>
${productie ? '' : `<p><strong>Dit is een testversie.</strong> Het wachtwoord is hier: ${TESTWACHTWOORD}</p>\n`}${fout ? `<p class="fout" role="alert">${fout}</p>\n` : ''}<form method="post" action="${DASHBOARD}">
<div class="veld"><label for="wachtwoord">Wachtwoord</label><input id="wachtwoord" name="wachtwoord" type="password" autocomplete="current-password" maxlength="200" required></div>
<button class="knop" type="submit">Aanmelden</button>
</form>
</div>
`);
}

const bytes = (t) => new TextEncoder().encode(t);

async function gelijk(a, b) {
  const [x, y] = await Promise.all([a, b].map(async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(t)))));
  return x.reduce((verschil, byte, i) => verschil | (byte ^ y[i]), 0) === 0;
}

/** Handtekening met het wachtwoord als sleutel: een nieuw wachtwoord meldt dus iedereen af. */
async function handtekening(tekst, wachtwoord) {
  const sleutel = await crypto.subtle.importKey('raw', bytes(`dashboard:${wachtwoord}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', sleutel, bytes(tekst)));
  return [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function isAangemeld(request, wachtwoord) {
  const koekjes = (request.headers.get('Cookie') || '').split(/;\s*/);
  const waarde = koekjes.find((k) => k.startsWith(`${KOEKJE}=`))?.slice(KOEKJE.length + 1) || '';
  const [tot, teken] = waarde.split('.');
  if (!/^\d{13}$/.test(tot) || !teken || Number(tot) < Date.now()) return false;
  return gelijk(teken, await handtekening(tot, wachtwoord));
}

const koekje = (waarde, seconden) => `${KOEKJE}=${waarde}; Path=/; Max-Age=${seconden}; HttpOnly; Secure; SameSite=Strict`;

function antwoord(html, status = 200, extra = {}) {
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', ...extra },
  });
}

const naar = (cookie) => antwoord(null, 303, { Location: DASHBOARD, 'Set-Cookie': cookie });

async function meldAan(request, env, wachtwoord, productie) {
  // Rem op raden: hoogstens 5 pogingen per minuut per adres. Cloudflare onthoudt dat adres alleen even.
  if (env.AANMELDREM) {
    const { success } = await env.AANMELDREM.limit({ key: request.headers.get('CF-Connecting-IP') || 'onbekend' });
    if (!success) return antwoord(aanmeldpagina(productie, 'Te veel pogingen. Wacht een minuut en probeer het opnieuw.'), 429);
  }
  if (Number(request.headers.get('Content-Length') || 0) > 2000) return antwoord(aanmeldpagina(productie), 413);
  let ingevuld = '';
  try {
    ingevuld = String((await request.formData()).get('wachtwoord') || '');
  } catch {
    // Geen geldig formulier: behandelen als een leeg wachtwoord.
  }
  if (!(await gelijk(ingevuld, wachtwoord))) {
    return antwoord(aanmeldpagina(productie, 'Dat wachtwoord klopt niet. Probeer het opnieuw.'), 403);
  }
  const seconden = DAGEN_AANGEMELD * 86400;
  const tot = String(Date.now() + seconden * 1000);
  return naar(koekje(`${tot}.${await handtekening(tot, wachtwoord)}`, seconden));
}

export async function dashboard(request, env, productie) {
  const url = new URL(request.url);
  // Testversies hebben een vast testwachtwoord: daar staan alleen testcijfers. Dat geldt enkel als de omgeving zelf
  // een testversie is (geen PRODUCTIE_HOSTS), nooit omdat het adres onbekend is.
  const wachtwoord = env.PRODUCTIE_HOSTS ? env.DASHBOARD_WACHTWOORD : TESTWACHTWOORD;
  if (!wachtwoord || wachtwoord.length < MIN_LENGTE) {
    return antwoord(omslag('Dashboard', `<h1>Nog niet ingesteld</h1>\n<p>Stel in Cloudflare eerst een wachtwoord van minstens ${MIN_LENGTE} tekens in.</p>\n`), 503);
  }

  if (request.method === 'POST') {
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) return antwoord(aanmeldpagina(productie), 403);
    if (url.pathname === `${DASHBOARD}/afmelden`) return naar(koekje('', 0));
    return meldAan(request, env, wachtwoord, productie);
  }
  if (!(await isAangemeld(request, wachtwoord))) return antwoord(aanmeldpagina(productie));
  if (url.pathname !== DASHBOARD) return antwoord(null, 303, { Location: DASHBOARD });

  const gevraagd = Number(url.searchParams.get('dagen'));
  const periode = PERIODES[gevraagd] ? gevraagd : 30;
  try {
    const [rijen, mails] = await Promise.all([leesTelling(env, dagenTerug(dagInBelgie(), periode - 1)), productie ? mailsVandaag(env) : undefined]);
    return antwoord(pagina(rijen, periode, productie, mails));
  } catch {
    console.error('Dashboard: teller werkt niet');
    return antwoord(omslag('Dashboard', '<h1>Even niet beschikbaar</h1>\n<p>De cijfers zijn nu niet beschikbaar. Probeer het straks opnieuw.</p>\n'), 503);
  }
}
