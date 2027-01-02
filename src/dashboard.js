// Het marketing-dashboard: bezoeken en inschrijvingen per kanaal, alleen voor Dries.
// Het adres staat nergens op de site en niet in de sitemap. De echte beveiliging is het wachtwoord,
// want deze code is openbaar.

import { dagInBelgie, dagenTerug } from './bezoek.js';
import { LIMIET, mailsVandaag } from './mails.js';
import { leesStappen, leesTelling } from './teller.js';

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
  'google/gratis-2027/zelf': 'Zelf leren herkennen',
  'google/gratis-2027/ouders': 'Ouders beschermen',
  'google/gratis-2027/cursus': 'Cursus of training',
  'google/gratis-2027/datalek': 'Datalek',
};
const SITELINKS = {
  'google/gratis-2027/sitelink-hoe': 'Extra link: Hoe het werkt',
  'google/gratis-2027/sitelink-formules': 'Extra link: Formules',
  'google/gratis-2027/sitelink-veiligheid': 'Extra link: Veiligheid',
  'google/gratis-2027/sitelink-vragen': 'Extra link: Vragen',
};
// Facebook-advertenties voor de korte test (januari 2027). Ze gaan rechtstreeks naar mijn.waakzaam.com/test?bron=facebook/test-2027/...
const FACEBOOK = {
  'facebook/test-2027/bericht': 'Zou jij hierop klikken?',
  'facebook/test-2027/score': 'Hoe waakzaam ben jij?',
  'facebook/test-2027/adres': 'Zie jij het verschil?',
  'facebook/test-2027/doorsturen': 'Wie is thuis het meest waakzaam?',
  'facebook/test-2027/ai': 'Wie is thuis het meest waakzaam? (beeld van Meta AI)',
};
// De campagne van december 2026, voor de wachtlijst. Ze blijft leesbaar, zodat Dries beide kan vergelijken.
const oud = (namen) => Object.fromEntries(Object.entries(namen).map(([k, v]) => [k.replace('/gratis-2027/', '/wachtlijst-2027/'), `${v} (oud)`]));
const OUDE_CAMPAGNE = { ...oud(GROEPEN), ...oud(SITELINKS) };
const PAGINANAMEN = {
  '/': 'Startpagina', '/hoe-het-werkt': 'Hoe het werkt', '/formules': 'Formules', '/veiligheid': 'Veiligheid',
  '/vragen': 'Vragen', '/contact': 'Contact', '/datalek': 'Datalek',
  '/sms-van-bpost': 'Hulp: sms van bpost', '/valse-link': 'Hulp: valse link', '/mama-nieuw-nummer': 'Hulp: nieuw nummer', '/telefoon-van-je-bank': 'Hulp: telefoon van je bank', '/valse-mail': 'Hulp: valse mail',
  '/privacy': 'Privacyverklaring', '/voorwaarden': 'Voorwaarden', '/gebruiksvoorwaarden': 'Gebruiksvoorwaarden',
};

const veilig = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const getal = (n) => n.toLocaleString('nl-BE');
const datum = (dag) => new Date(`${dag}T12:00:00Z`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export function kanaalnaam(bron) {
  const bekend = ZONDER_LABEL[bron] || GROEPEN[bron] || SITELINKS[bron] || OUDE_CAMPAGNE[bron] || (FACEBOOK[bron] && `Facebook: ${FACEBOOK[bron]}`);
  if (bekend) return bekend;
  if (bron === '~overige') return 'Overige labels';
  if (bron === 'onbekend') return 'Zonder folder of advertentie';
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
.lezen summary { font-weight: 600; padding-block: 12px; cursor: pointer; }
.lezen small { font-size: 16px; }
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

const enkel = (n, een, meer) => `<strong>${getal(n)}</strong> ${n === 1 ? een : meer}`;

/** Gratis accounts op mijn.waakzaam.com. De klantenzone geeft enkel totalen. null = niet te lezen, undefined = testversie. */
export function accountdeel(c, periode) {
  if (c === undefined) return '';
  const kop = '<h2>Gratis accounts</h2>\n';
  if (c === null) return `${kop}<p>De cijfers van mijn.waakzaam.com zijn nu niet te lezen.</p>\n`;
  const som = (veld) => [...c.accounts.reduce((m, r) => m.set(r[veld], (m.get(r[veld]) || 0) + r.aantal), new Map())];
  const nieuw = c.accounts.reduce((n, r) => n + r.aantal, 0);
  const deel = (n, van) => (van ? ` (${Math.round((n / van) * 100)}%)` : '');
  return `${kop}<p>${enkel(nieuw, 'nieuw account', 'nieuwe accounts')} in deze periode.</p>
${nieuw ? tabel('Via', som('bron').sort((a, b) => b[1] - a[1]).map(([b, n]) => [kanaalnaam(b), [n]]), ['Accounts']) : ''}
${nieuw && (periode === 7 || periode === 30) ? `<h3>Per dag</h3>\n${tabel('Dag', som('dag').sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([d, n]) => [datum(d), [n]]), ['Accounts'])}\n` : ''}<h3>Wat doen ze?</h3>
<ul>
<li>${enkel(c.actief, 'persoon bekeek een filmpje of loste een vraag op', 'mensen bekeken een filmpje of losten een vraag op')} in deze periode.</li>
<li>Ze bekeken ${enkel(c.films, 'filmpje', 'filmpjes')} en losten ${enkel(c.vragen, 'testvraag', 'testvragen')} op, met ${enkel(c.reeksen, 'oefenreeks', 'oefenreeksen')}.</li>
<li>Op de wachtlijst via hun account: ${enkel(c.digitaal, 'persoon', 'mensen')} voor Digitaal en ${enkel(c.compleet, 'persoon', 'mensen')} voor Compleet.</li>
</ul>
<h3>Alle accounts samen</h3>
<ul>
<li>Er zijn nu ${enkel(c.totaal, 'account', 'accounts')}.</li>
<li>${enkel(c.metFilm, 'account bekeek', 'accounts bekeken')} minstens één filmpje${deel(c.metFilm, c.totaal)}.</li>
<li>${c.weekOud ? `Van de ${enkel(c.weekOud, 'account', 'accounts')} ouder dan een week ${c.terug === 1 ? 'kwam' : 'kwamen'} er <strong>${getal(c.terug)}</strong> na 7 dagen nog eens terug${deel(c.terug, c.weekOud)}.` : 'Of mensen na 7 dagen terugkomen, zie je zodra de eerste accounts een week oud zijn.'}</li>
</ul>
`;
}

const WEG = [
  ['bezoek', 'Kwam op waakzaam.com'],
  ['bleef', 'Bleef minstens 10 seconden'],
  ['klik', 'Drukte op een knop naar de filmpjes of de test'],
  ['proef', 'Startte een filmpje zonder account'],
  ['proefvraag', 'Beantwoordde daar de testvraag'],
  ['scherm', 'Zag het aanmeldscherm'],
  ['mail', 'Begon een e-mailadres in te vullen'],
  ['code', 'Vroeg een code'],
  ['juist', 'Vulde de juiste code in'],
  ['account', 'Maakte een account'],
  ['film', 'Startte een filmpje met het nieuwe account'],
];
const OP_DE_SITE = 3; // zoveel stappen telt de website zelf
const GENOEG = 30;

// Zelfde vragen en volgorde als KORTE_TEST in de webapp. V-nummers van de vaste lijst, want de teksten staan niet in deze openbare repository.
const TESTVRAGEN = [['x-mail-rekeningnummer', 'V180'], ['x-telefoon-annuleren', 'V181'], ['x-site-kamp-echt', 'V182'], ['x-mail-toestel', 'V183'], ['x-mail-streepje', 'V184']];

/** De korte test "Hoe waakzaam ben jij?": hoeveel mensen deden mee, hoeveel kwamen via een doorgestuurde link, en welke vraag is te makkelijk? */
export function testdeel(site, zone) {
  if (!zone) return '';
  const tel = (stap, past = () => true) => zone.reduce((n, r) => (r.stap === stap && past(r.bron) ? n + r.aantal : n), 0);
  const gedeeld = (bron) => bron.split('/')[0] === 'gedeeld', stappen = [['testzien', 'Opende de test'], ['test', 'Begon eraan'], ['testklaar', 'Deed alle vragen']];
  const site_ = site.reduce((n, r) => (r.stap === 'deel' ? n + r.aantal : n), 0);
  if (!tel('testzien') && !site_) return '';
  const facebook = (bron) => bron.split('/')[0] === 'facebook', is = (b) => (x) => x === b;
  const perAdvertentie = [...new Set(zone.filter((r) => facebook(r.bron) && (r.stap === 'testdeel' || stappen.some(([s]) => s === r.stap))).map((r) => r.bron))]
    .map((b) => [FACEBOOK[b] || kanaalnaam(b), [...stappen.map(([s]) => tel(s, is(b))), tel('testdeel', is(b))]]).sort((a, b) => b[1][2] - a[1][2]);
  const vragen = TESTVRAGEN.map(([id, ref]) => [ref, tel(`goed-${id}`), tel(`fout-${id}`)]).filter(([, g, f]) => g + f);
  return `<h2>Korte test: hoe waakzaam ben jij?</h2>
${tabel('Stap', stappen.map(([s, naam]) => [naam, [tel(s, gedeeld), tel(s)]]), ['Via doorsturen', 'Iedereen'])}
<p>De test werd ${enkel(tel('testdeel') + site_, 'keer', 'keer')} doorgestuurd: <strong>${getal(tel('testdeel'))}</strong> na de test en <strong>${getal(site_)}</strong> vanaf de homepagina.</p>
${perAdvertentie.length ? `<h3>Facebook-advertenties voor de test</h3>\n${tabel('Advertentie', perAdvertentie, ['Opende', 'Begon', 'Deed alles', 'Stuurde door'])}\n` : ''}${vragen.length ? `<h3>Hoe moeilijk zijn de vragen?</h3>\n${tabel('Vraag', vragen.map(([ref, g, f]) => [`${ref}: ${Math.round((g / (g + f)) * 100)}% juist`, [g, f]]), ['Juist', 'Fout'])}\n` : ''}`;
}

/** Hoe ver geraken bezoekers? site en zone: [{ stap, bron, aantal }]. zone null = niet te lezen, undefined = testversie. */
export function wegdeel(site, zone) {
  const alles = [...site, ...(zone || [])];
  const tel = (stap, past = () => true) => alles.reduce((n, r) => (r.stap === stap && past(r.bron) ? n + r.aantal : n), 0);
  const stappen = zone ? WEG : WEG.slice(0, OP_DE_SITE);
  const advertentie = (bron) => bron.split('/')[0] === 'google';
  const cel = (n, van) => `${getal(n)}${van ? `<br><small>${Math.round((n / van) * 100)}%</small>` : ''}`;
  const weg = (kolommen) => `<table>
<thead><tr><th scope="col">Stap</th>${kolommen.map(([k]) => `<th scope="col" class="getal">${k}</th>`).join('')}</tr></thead>
<tbody>
${stappen.map(([stap, naam]) => `<tr><th scope="row">${naam}</th>${kolommen.map(([, past]) => `<td class="getal">${cel(tel(stap, past), stap === 'bezoek' ? 0 : tel('bezoek', past))}</td>`).join('')}</tr>`).join('\n')}
</tbody>
</table>`;
  // Wie snel drukt, blijft geen 10 seconden. Die stap telt dus niet mee in de vergelijking.
  const rij = stappen.filter(([stap]) => stap !== 'bleef').map(([stap, naam]) => [naam, tel(stap)]);
  let grootst = [0];
  for (let i = 1; i < rij.length; i++) if (rij[i - 1][1] - rij[i][1] > grootst[0]) grootst = [rij[i - 1][1] - rij[i][1], rij[i - 1], rij[i]];
  const uitleg = rij[0][1] < GENOEG
    ? `Er zijn nog te weinig bezoeken om iets te besluiten. Wacht tot er minstens ${GENOEG} zijn.`
    : grootst[0] ? `Hier haken de meeste mensen af: van “${grootst[1][0]}” (<strong>${getal(grootst[1][1])}</strong>) naar “${grootst[2][0]}” (<strong>${getal(grootst[2][1])}</strong>).` : 'Er haakt bijna niemand af.';
  const groepen = [...new Set(alles.map((r) => r.bron).filter((b) => advertentie(b) && b !== 'google'))]
    .map((b) => [b, (x) => x === b]).sort((a, b) => tel('bezoek', b[1]) - tel('bezoek', a[1]));
  const spam = tel('spam');
  return `<h2>Waar haken bezoekers af?</h2>
<p>${uitleg}</p>
${weg([['Google Ads', advertentie], ['Iedereen', () => true]])}
<p>Het percentage zegt hoeveel van de bezoekers zo ver geraakten.</p>
${zone === null ? '<p>De stappen op mijn.waakzaam.com zijn nu niet te lezen.</p>\n' : ''}${spam ? `<p>Bij ${enkel(spam, 'bezoeker', 'bezoekers')} laadde de spamcontrole niet. Daar lukt aanmelden dan niet.</p>\n` : ''}<p>Wachtlijst op waakzaam.com: ${enkel(tel('formulier'), 'persoon begon', 'mensen begonnen')} het formulier in te vullen, ${enkel(tel('inschrijving'), 'persoon verstuurde', 'mensen verstuurden')} het.</p>
${groepen.map(([b, past]) => `<details><summary>${veilig(kanaalnaam(b))}</summary>\n${weg([['Aantal', past]])}\n</details>`).join('\n')}
`;
}

export function pagina(rijen, periode, productie, mails, accounts, site = [], zone = undefined) {
  const s = vatSamen(rijen);
  const beide = ['Bezoeken', 'Aanmeldingen'];
  const keuze = Object.entries(PERIODES).map(([d, naam]) => (Number(d) === periode
    ? `<strong aria-current="page">${naam}</strong>` : `<a href="${DASHBOARD}?dagen=${d}">${naam}</a>`)).join(' · ');
  return omslag('Marketing-dashboard', `<h1>Bezoeken en aanmeldingen</h1>
${productie ? '' : '<p><strong>Dit is een testversie.</strong> Ze telt alleen bezoeken aan deze testversie, niet aan waakzaam.com.</p>\n'}<p>Periode: ${keuze}</p>
<p><strong>${getal(s.totaal[0])}</strong> bezoeken en <strong>${getal(s.totaal[1])}</strong> aanmeldingen voor de wachtlijst.</p>
${wegdeel(site, zone)}${testdeel(site, zone)}${accountdeel(accounts, periode)}<h2>Via je folder of een advertentie</h2>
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
<li>Een aanmelding is een ingevuld formulier voor de wachtlijst op waakzaam.com. In Brevo zie je wie zijn inschrijving ook bevestigde.</li>
${accounts === undefined ? '' : `<li>Een account is iemand die zich aanmeldde op mijn.waakzaam.com. We tellen via welke folder of advertentie dat gebeurde sinds 29 december 2026. Je eigen testaccounts tellen ook mee.</li>
`}<li>Bij “Waar haken bezoekers af?” tellen we stappen, geen personen. Wie op een ander toestel verder doet of opnieuw aanmeldt, telt apart. We tellen dit pas sinds eind december 2026.</li>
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

/** Lukt het niet, dan toont het dashboard de rest gewoon wel. */
async function leesZone(env, wat, vanaf) {
  try {
    return await env.KLANTENZONE[wat](vanaf);
  } catch {
    console.error('Dashboard: klantenzone niet te lezen');
    return null;
  }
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
    const vanaf = dagenTerug(dagInBelgie(), periode - 1);
    const [rijen, mails, accounts, site, zone] = await Promise.all([
      leesTelling(env, vanaf), productie ? mailsVandaag(env) : undefined, productie ? leesZone(env, 'sinds', vanaf) : undefined,
      leesStappen(env, vanaf), productie ? leesZone(env, 'trechter', vanaf) : undefined,
    ]);
    return antwoord(pagina(rijen, periode, productie, mails, accounts, site, zone));
  } catch {
    console.error('Dashboard: teller werkt niet');
    return antwoord(omslag('Dashboard', '<h1>Even niet beschikbaar</h1>\n<p>De cijfers zijn nu niet beschikbaar. Probeer het straks opnieuw.</p>\n'), 503);
  }
}
