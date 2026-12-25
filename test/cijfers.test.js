import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker, { Teller } from '../src/index.js';
import { ontvangAdvertenties, widgetCijfers } from '../src/cijfers.js';
import { dagInBelgie, dagenTerug } from '../src/bezoek.js';

const GEHEIM = 'alleen-voor-deze-test-0123456789-abcdef';
const AFDRUK = createHash('sha256').update(GEHEIM).digest('hex');
const vandaag = dagInBelgie();

function omgeving(extra = {}) {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...w) => { const s = db.prepare(q); return { toArray: () => s.all(...w).map((r) => ({ ...r })), ...(/^\s*SELECT/.test(q) ? {} : s.run(...w)) }; } };
  const object = new Teller({ storage: { sql } });
  return { object, env: { BREVO_API_KEY: 'x', BREVO_LIJST_ID: '3', TELLER: { idFromName: (n) => n, get: () => ({ fetch: (u, o) => object.fetch(new Request(u, o)) }) }, ...extra } };
}
const lees = (o, productie = true, geheim = GEHEIM) => widgetCijfers(new Request(`https://waakzaam.com/api/widget/${geheim}`), o.env, productie, AFDRUK);
const stuur = (o, body, geheim = GEHEIM) => ontvangAdvertenties(new Request(`https://waakzaam.com/api/advertenties/${geheim}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }), o.env, AFDRUK);
const contact = (dag, i) => ({ id: i, email: `persoon${i}@voorbeeld.be`, createdAt: `${dag}T11:00:00.000Z`, attributes: { FIRSTNAME: 'Jan' } });

async function metBrevo(antwoorden, werk) {
  const echt = globalThis.fetch;
  const adressen = [];
  globalThis.fetch = async (u) => { adressen.push(String(u)); return antwoorden[adressen.length - 1]; };
  try { return [await werk(), adressen]; } finally { globalThis.fetch = echt; }
}

test('de widget krijgt alleen aantallen uit lijst 3, geen gegevens over personen', async () => {
  const o = omgeving();
  const contacten = [contact(vandaag, 1), contact(vandaag, 2), contact(dagenTerug(vandaag, 1), 3)];
  const [[status, body], adressen] = await metBrevo([Response.json({ contacts: contacten, count: 128 })], () => lees(o));
  assert.equal(status, 200);
  assert.deepEqual(body, { datum: vandaag, nieuw: 2, totaal: 128, ads: null });
  assert.equal(adressen.length, 1);
  assert.match(adressen[0], /\/lists\/3\/contacts\?limit=100&offset=0&sort=desc$/);
});

test('een drukke dag: de volgende bladzijde telt mee', async () => {
  const o = omgeving();
  const vol = Array.from({ length: 100 }, (_, i) => contact(vandaag, i));
  const [[, body], adressen] = await metBrevo([Response.json({ contacts: vol, count: 130 }), Response.json({ contacts: vol.slice(0, 7), count: 130 })], () => lees(o));
  assert.equal(body.nieuw, 107);
  assert.match(adressen[1], /offset=100/);
});

test('een fout adres geeft 404 en raakt Brevo niet aan', async () => {
  const o = omgeving({ PRODUCTIE_HOSTS: 'waakzaam.com' });
  const [status, adressen] = await metBrevo([], async () => {
    assert.equal((await lees(o, true, `${GEHEIM}x`))[0], 404);
    assert.equal((await lees(o, true, ''))[0], 404);
    assert.equal((await stuur(o, {}, 'fout'))[0], 404);
    return (await worker.fetch(new Request(`https://waakzaam.com/api/widget/${GEHEIM}`), o.env, {})).status;
  });
  assert.equal(status, 404);
  assert.equal(adressen.length, 0);
});

test('Brevo valt uit of is niet ingesteld: een nette fout', async () => {
  const [[status]] = await metBrevo([new Response('{}', { status: 401 })], () => lees(omgeving()));
  assert.equal(status, 502);
  assert.equal((await lees(omgeving({ BREVO_API_KEY: '' })))[0], 503);
});

test('een testversie gebruikt haar eigen teller en nooit Brevo', async () => {
  const o = omgeving();
  o.object.tel({ dag: vandaag, soort: 'inschrijving', bron: 'folder', pagina: '' });
  o.object.tel({ dag: dagenTerug(vandaag, 3), soort: 'inschrijving', bron: 'google', pagina: '' });
  o.object.tel({ dag: vandaag, soort: 'bezoek', bron: 'folder', pagina: '/' });
  const [[status, body], adressen] = await metBrevo([], () => lees(o, false));
  assert.equal(status, 200);
  assert.deepEqual([body.nieuw, body.totaal, adressen.length], [1, 2, 0]);
});

test('advertentiecijfers: de laatste stand van de dag telt, en niet als bezoek', async () => {
  const o = omgeving();
  assert.equal((await stuur(o, { dag: vandaag, impressies: 100, kliks: 3, kosten: 1.5 }))[0], 200);
  assert.equal((await stuur(o, { dag: vandaag, impressies: 1240, kliks: 38, kosten: 15.961 }))[0], 200);
  const [, body] = await lees(o, false);
  assert.deepEqual(body.ads, { impressies: 1240, kliks: 38, kosten: 15.96 });
  assert.equal(o.object.lees('').length, 0);
});

test('advertentiecijfers: onzin wordt geweigerd', async () => {
  const o = omgeving();
  const goed = { dag: vandaag, impressies: 1, kliks: 1, kosten: 1 };
  for (const fout of ['geen json', 'null', { ...goed, dag: 'vandaag' }, { ...goed, kliks: -1 }, { ...goed, impressies: '5' }, { ...goed, kosten: null }]) {
    assert.equal((await stuur(o, fout))[0], 400);
  }
  assert.equal((await stuur(o, 'x'.repeat(1001)))[0], 413);
});
