// Cijfers voor de widget op de gsm van Dries: alleen aantallen, nooit namen of e-mailadressen.
//   GET  /api/widget/<geheim deel>       geeft de cijfers van vandaag
//   POST /api/advertenties/<geheim deel> ontvangt de cijfers uit Google Ads (script in dat account)
// Deze code is openbaar. Daarom staat hier alleen de vingerafdruk (SHA-256) van het geheime deel:
// daaruit kan niemand het adres afleiden. Een nieuw adres nodig? Vervang de vingerafdruk.

import { dagInBelgie } from './bezoek.js';
import { bewaarAdvertenties, leesAdvertenties, leesTelling } from './teller.js';

export const LEZEN = '/api/widget/';
export const SCHRIJVEN = '/api/advertenties/';
const VINGERAFDRUK = {
  [LEZEN]: '6024d4b6ff8334a7403b94f6fc0af3dee606a8552bd1a57df27fc1f7d5be1889',
  [SCHRIJVEN]: 'd4ce842ee861594d17cc2d438d2bbc62dd8359b70f7d5d2d16ed5e984c1cfbc0',
};
const PER_KEER = 100;
const MAX_KEREN = 5;

async function juistAdres(pad, begin, vingerafdruk) {
  const geheim = pad.slice(begin.length);
  if (geheim.length < 32 || geheim.length > 100) return false;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(geheim)));
  return [...h].map((b) => b.toString(16).padStart(2, '0')).join('') === vingerafdruk;
}

/** Bevestigde inschrijvingen in Brevo: het totaal, en hoeveel er vandaag bijkwamen. Nieuwste eerst. */
async function uitBrevo(env, vandaag) {
  let nieuw = 0;
  let totaal = 0;
  for (let keer = 0; keer < MAX_KEREN; keer++) {
    const res = await fetch(
      `https://api.brevo.com/v3/contacts/lists/${Number(env.BREVO_LIJST_ID)}/contacts?limit=${PER_KEER}&offset=${keer * PER_KEER}&sort=desc`,
      { headers: { 'api-key': env.BREVO_API_KEY, Accept: 'application/json' } },
    );
    if (!res.ok) throw new Error(`Brevo ${res.status}`);
    const data = await res.json();
    const contacten = Array.isArray(data.contacts) ? data.contacts : [];
    totaal = Number(data.count) || 0;
    const vanVandaag = contacten.filter((c) => dagInBelgie(new Date(c.createdAt)) === vandaag).length;
    nieuw += vanVandaag;
    if (contacten.length < PER_KEER || vanVandaag < contacten.length) break;
  }
  return { nieuw, totaal };
}

/** Testversies raken Brevo nooit aan: ze tonen de aantallen van hun eigen teller. */
async function uitTeller(env, vandaag) {
  const rijen = (await leesTelling(env, '')).filter((r) => r.soort === 'inschrijving');
  const som = (lijst) => lijst.reduce((n, r) => n + r.aantal, 0);
  return { nieuw: som(rijen.filter((r) => r.dag === vandaag)), totaal: som(rijen) };
}

export async function widgetCijfers(request, env, productie, vingerafdruk = VINGERAFDRUK[LEZEN]) {
  if (!(await juistAdres(new URL(request.url).pathname, LEZEN, vingerafdruk))) return [404, { ok: false, fout: 'Niet gevonden.' }];
  if (request.method !== 'GET') return [405, { ok: false, fout: 'Methode niet toegestaan.' }];
  if (productie && (!env.BREVO_API_KEY || !env.BREVO_LIJST_ID)) return [503, { ok: false, fout: 'Brevo is niet ingesteld.' }];
  const datum = dagInBelgie();
  try {
    const aantallen = await (productie ? uitBrevo(env, datum) : uitTeller(env, datum));
    // Zonder advertentiecijfers van vandaag blijft dat deel leeg: de inschrijvingen gaan voor.
    const ads = await leesAdvertenties(env, datum).catch(() => null);
    return [200, { datum, ...aantallen, ads }];
  } catch (fout) {
    console.error('Widget: cijfers niet beschikbaar', fout.message);
    return [502, { ok: false, fout: 'De cijfers zijn nu niet beschikbaar.' }];
  }
}

const isAantal = (n) => Number.isInteger(n) && n >= 0 && n < 1e9;

export async function ontvangAdvertenties(request, env, vingerafdruk = VINGERAFDRUK[SCHRIJVEN]) {
  if (!(await juistAdres(new URL(request.url).pathname, SCHRIJVEN, vingerafdruk))) return [404, { ok: false, fout: 'Niet gevonden.' }];
  if (request.method !== 'POST') return [405, { ok: false, fout: 'Methode niet toegestaan.' }];
  const tekst = await request.text();
  if (tekst.length > 1000) return [413, { ok: false, fout: 'Te veel gegevens.' }];
  let d;
  try {
    d = JSON.parse(tekst);
  } catch {
    d = null;
  }
  const kosten = d?.kosten;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d?.dag) || !isAantal(d.impressies) || !isAantal(d.kliks) || !(typeof kosten === 'number' && kosten >= 0 && kosten < 1e7)) {
    return [400, { ok: false, fout: 'Ongeldige cijfers.' }];
  }
  try {
    await bewaarAdvertenties(env, { dag: d.dag, impressies: d.impressies, kliks: d.kliks, kosten: Math.round(kosten * 100) / 100 });
  } catch {
    console.error('Advertentiecijfers niet bewaard');
    return [503, { ok: false, fout: 'Bewaren lukt nu niet.' }];
  }
  return [200, { ok: true }];
}
