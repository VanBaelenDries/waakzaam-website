// Hoeveel mails vertrokken er vandaag via Brevo? Gratis mogen er 300 per dag weg, voor alles samen.
//   GET /api/mails: 200 = genoeg over, 503 = de limiet komt dichtbij (of het aantal is niet te lezen). Voor het alarm.
// Het aantal zelf staat alleen op het dashboard. Nieuwsmails (Campaigns) zitten niet in dit aantal.

export const LIMIET = 300;
export const ALARM = 200;
// Iedereen mag /api/mails openen. Daarom vragen we Brevo hoogstens om de vier minuten iets.
const BEWAAR = 4 * 60_000;
let laatst = null;

/** Het aantal van vandaag, of null als Brevo het niet geeft. */
export async function mailsVandaag(env, nu = Date.now()) {
  if (laatst && nu - laatst.op < BEWAAR) return laatst.aantal;
  let aantal = null;
  try {
    if (!env.BREVO_API_KEY) throw new Error('geen sleutel');
    const res = await fetch('https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=1', {
      headers: { 'api-key': env.BREVO_API_KEY, Accept: 'application/json' },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) throw new Error(`Brevo ${res.status}`);
    const { requests } = await res.json();
    if (!Number.isInteger(requests) || requests < 0) throw new Error('geen aantal');
    aantal = requests;
  } catch (fout) {
    console.error('Mails tellen lukt niet:', fout.message);
  }
  laatst = { op: nu, aantal };
  return aantal;
}

export async function mailruimte(env, productie, nu) {
  // Een testversie raakt Brevo nooit aan.
  if (!productie) return [200, { ok: true }];
  const aantal = await mailsVandaag(env, nu);
  if (aantal === null) return [503, { ok: false, reden: 'aantal niet te lezen' }];
  return aantal < ALARM ? [200, { ok: true }] : [503, { ok: false, reden: 'limiet komt dichtbij' }];
}

/** Alleen voor de tests. */
export function vergeet() {
  laatst = null;
}
