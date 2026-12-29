// Bepaalt of een verzoek een nieuw bezoek is, en via welke weg iemand kwam.
// Hier komt niets uit dat naar een persoon verwijst: geen IP-adres, geen toestel, geen volledig webadres.

const PAGINAS = new Set(['/', '/hoe-het-werkt', '/formules', '/veiligheid', '/vragen', '/contact', '/datalek', '/sms-van-bpost', '/valse-link', '/mama-nieuw-nummer', '/telefoon-van-je-bank', '/valse-mail', '/privacy', '/voorwaarden', '/gebruiksvoorwaarden']);
export const isPagina = (pad) => PAGINAS.has(pad);
export const isBot = (request) => !request.headers.get('User-Agent') || BOTS.test(request.headers.get('User-Agent'));
const BOTS = /bot|crawl|spider|slurp|preview|scan|monitor|headless|lighthouse|facebookexternalhit|whatsapp|curl|wget|python|java\/|go-http|node|axios|https?:/i;

const ZOEKMACHINES = /(^|\.)(google|bing|duckduckgo|ecosia|yahoo|qwant|startpage|brave|yandex)\.[a-z.]+$/;
const SOCIAAL = /(^|\.)(facebook\.com|instagram\.com|messenger\.com|linkedin\.com|lnkd\.in|whatsapp\.com|t\.co|x\.com|twitter\.com|youtube\.com|tiktok\.com|pinterest\.[a-z.]+|reddit\.com)$/;

function schoon(waarde) {
  return (waarde || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

export const schoonLabel = (bron) => (typeof bron === 'string' ? bron.slice(0, 200).split('/').slice(0, 3).map(schoon).filter(Boolean).join('/') : '');

/** Zelfde regels als public/js/bron.js, zodat bezoeken en inschrijvingen dezelfde naam krijgen. */
export function bronUitAdres(p) {
  const delen = p.get('bron')
    ? p.get('bron').split('/').slice(0, 3)
    : p.get('utm_source') ? [p.get('utm_source'), p.get('utm_campaign'), p.get('utm_content')] : [];
  return delen.map(schoon).filter(Boolean).join('/');
}

/** Zonder label: alleen een grove groep. De ~ kan niet in een echt label voorkomen. */
function groep(referer) {
  let host;
  try {
    host = new URL(referer).hostname.toLowerCase();
  } catch {
    return '~rechtstreeks';
  }
  if (ZOEKMACHINES.test(host)) return '~zoekmachine';
  if (SOCIAAL.test(host)) return '~sociaal';
  return '~andere-site';
}

/** Geeft { bron, pagina } bij een nieuw bezoek, anders null (doorklikken, bots, bestanden). */
export function nieuwBezoek(request, status) {
  if (request.method !== 'GET' || (status !== 200 && status !== 304)) return null;
  const url = new URL(request.url);
  if (!PAGINAS.has(url.pathname)) return null;

  const h = (naam) => request.headers.get(naam) || '';
  if (!h('Accept').includes('text/html')) return null;
  if (!h('User-Agent') || BOTS.test(h('User-Agent'))) return null;
  if (/prefetch|prerender/.test(h('Sec-Purpose') + h('Purpose'))) return null;
  // Wie binnen de site doorklikt, telt niet opnieuw mee.
  if (h('Sec-Fetch-Site') === 'same-origin') return null;
  const referer = h('Referer');
  if (referer && URL.canParse(referer) && new URL(referer).host === url.host) return null;

  return { bron: bronUitAdres(url.searchParams) || groep(referer), pagina: url.pathname };
}

/** De dag in België, als 2026-12-23. */
export function dagInBelgie(datum = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(datum);
}

export function dagenTerug(dag, aantal) {
  const d = new Date(`${dag}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - aantal);
  return d.toISOString().slice(0, 10);
}
