// Kijkt van buitenaf of de site werkt. Draait elk uur via GitHub (.github/workflows/bewaking.yml).
// Gaat er iets mis, dan mislukt de taak en stuurt GitHub een mail.
// Deze repository is openbaar: zet hier nooit een adres dat niet openbaar mag zijn.
import { connect } from 'node:tls';
import { fileURLToPath } from 'node:url';

const SITE = 'waakzaam.com';
const DOMEINEN = [
  ['waakzaam.com', 'https://rdap.verisign.com/com/v1/domain/waakzaam.com'],
  ['pakjes-levering.info', 'https://rdap.identitydigital.services/rdap/domain/pakjes-levering.info'],
];
const DAG = 86_400_000;
const POGINGEN = 3;
const vraag = (adres, opties) => fetch(adres, { signal: AbortSignal.timeout(20_000), ...opties });

export const dagenTot = (datum, nu = Date.now()) => Math.floor((new Date(datum).getTime() - nu) / DAG);

/** Fout als de datum ontbreekt of te dichtbij komt. */
export function nogLangGenoeg(wat, datum, minstens, nu) {
  const dagen = dagenTot(datum, nu);
  if (!Number.isFinite(dagen)) throw new Error(`${wat}: geen vervaldatum gevonden`);
  if (dagen < minstens) throw new Error(`${wat} vervalt over ${dagen} dagen`);
  return `nog ${dagen} dagen`;
}

const certificaat = () => new Promise((goed, fout) => {
  const s = connect({ host: SITE, port: 443, servername: SITE, timeout: 20_000 }, () => { goed(s.getPeerCertificate().valid_to); s.end(); });
  s.on('error', fout).on('timeout', () => s.destroy(new Error('geen antwoord')));
});

const CONTROLES = {
  'Website': async () => {
    const r = await vraag(`https://${SITE}/formules`);
    if (r.status !== 200 || !(await r.text()).includes('Waakzaam')) throw new Error(`antwoord ${r.status}`);
  },
  'Adres met www': async () => {
    const r = await vraag(`https://www.${SITE}/`, { redirect: 'manual' });
    if (r.status !== 301 || r.headers.get('location') !== `https://${SITE}/`) throw new Error(`antwoord ${r.status}`);
  },
  'Achter de schermen': async () => {
    const r = await vraag(`https://${SITE}/api/gezond`);
    if (r.status !== 200) throw new Error(`werkt niet: ${(await r.json().catch(() => null))?.stuk?.join(', ') || r.status}`);
  },
  // Cloudflare vernieuwt zelf, ruim op tijd. Minder dan 14 dagen betekent dat dat niet lukt.
  'Certificaat': async () => nogLangGenoeg('Het certificaat', await certificaat(), 14),
  ...Object.fromEntries(DOMEINEN.map(([naam, adres]) => [`Domeinnaam ${naam}`, async () => {
    const r = await vraag(adres);
    if (!r.ok) throw new Error(`register antwoordt ${r.status}`);
    return nogLangGenoeg(naam, (await r.json()).events?.find((e) => e.eventAction === 'expiration')?.eventDate, 30);
  }])),
};

async function probeer(werk) {
  for (let i = 1; ; i++) {
    try { return await werk(); } catch (e) {
      // Eén hapering is nog geen storing.
      if (i === POGINGEN) throw e;
      await new Promise((r) => setTimeout(r, 20_000));
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const uitslag = await Promise.all(Object.entries(CONTROLES).map(async ([naam, werk]) => {
    try { return [true, naam, (await probeer(werk)) || 'in orde']; } catch (e) { return [false, naam, e.cause?.code || e.message]; }
  }));
  for (const [goed, naam, tekst] of uitslag) console.log(`${goed ? 'OK  ' : 'FOUT'} ${naam}: ${tekst}`);
  if (process.env.PROEFALARM === 'true') { console.log('FOUT Proefalarm: dit is een test, de site werkt.'); process.exitCode = 1; }
  if (uitslag.some(([goed]) => !goed)) process.exitCode = 1;
}
