// GET /api/gezond: werkt de site ook achter de schermen? Voor de bewaking (storingsalarm).
// Zegt alleen welk onderdeel hapert. Geen gegevens over personen, geen aantallen, geen instellingen.
// Schrijft niets weg: er vertrekt geen mail en er komt geen inschrijving bij.

import { leesTelling } from './teller.js';
import { dagInBelgie } from './bezoek.js';

// Iedereen mag dit adres openen. Daarom vragen we de diensten hoogstens om de vier minuten iets.
const BEWAAR = 4 * 60_000;
const WACHT = 8_000;
let laatst = null;

async function brevoWerkt(env) {
  if (!env.BREVO_API_KEY || !env.BREVO_LIJST_ID || !env.BREVO_DOI_TEMPLATE_ID) return false;
  const res = await fetch(`https://api.brevo.com/v3/contacts/lists/${Number(env.BREVO_LIJST_ID)}`, {
    headers: { 'api-key': env.BREVO_API_KEY, Accept: 'application/json' },
    signal: AbortSignal.timeout(WACHT),
  });
  await res.body?.cancel();
  return res.ok;
}

/** We sturen bewust een fout antwoord mee. Is ons geheim fout, dan zegt Cloudflare dat eerst. Bij een leeg antwoord kijkt het daar niet naar. */
async function spamcontroleWerkt(env) {
  if (!env.TURNSTILE_SECRET) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', 'bewaking');
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(WACHT) });
  const codes = (await res.json())['error-codes'];
  return Array.isArray(codes) && codes.includes('invalid-input-response') && !codes.some((c) => c.endsWith('-secret') || c === 'internal-error');
}

async function tellerWerkt(env) {
  await leesTelling(env, dagInBelgie());
  return true;
}

export async function gezondheid(env, productie, nu = Date.now()) {
  if (laatst && laatst.productie === productie && nu - laatst.op < BEWAAR) return laatst.antwoord;
  // Een testversie raakt Brevo nooit aan.
  const proeven = productie
    ? { wachtlijst: brevoWerkt, spamcontrole: spamcontroleWerkt, teller: tellerWerkt }
    : { teller: tellerWerkt };
  const uitslag = await Promise.all(Object.entries(proeven).map(async ([naam, proef]) => [naam, await proef(env).catch(() => false)]));
  const stuk = uitslag.filter(([, goed]) => !goed).map(([naam]) => naam);
  if (stuk.length) console.error('Bewaking: werkt niet:', stuk.join(', '));
  const antwoord = [stuk.length ? 503 : 200, { ok: !stuk.length, stuk }];
  laatst = { op: nu, productie, antwoord };
  return antwoord;
}

/** Alleen voor de tests. */
export function vergeet() {
  laatst = null;
}
