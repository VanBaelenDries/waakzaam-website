import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { gezondheid, vergeet } from '../src/gezond.js';
import { nogLangGenoeg } from '../tools/bewaking.mjs';

const TELLER = { idFromName: (n) => n, get: () => ({ fetch: async () => Response.json([]) }) };
const env = (extra = {}) => ({ PRODUCTIE_HOSTS: 'waakzaam.com', BREVO_API_KEY: 'geheime-sleutel', BREVO_LIJST_ID: '3', BREVO_DOI_TEMPLATE_ID: '1', TURNSTILE_SECRET: 's', TELLER, ...extra });
const GOED = { brevo: () => Response.json({ name: 'Wachtlijst' }), spam: () => Response.json({ success: false, 'error-codes': ['invalid-input-response'] }) };

async function met(diensten, werk) {
  const echt = globalThis.fetch;
  const vragen = [];
  globalThis.fetch = async (u, o) => { vragen.push([o?.method || 'GET', String(u)]); return String(u).includes('brevo') ? diensten.brevo() : diensten.spam(); };
  try { return [await werk(), vragen]; } finally { globalThis.fetch = echt; }
}
beforeEach(vergeet);

test('alles werkt: 200, en er wordt in Brevo alleen gelezen', async () => {
  const [r, vragen] = await met(GOED, () => worker.fetch(new Request('https://waakzaam.com/api/gezond'), env(), {}));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, stuk: [] });
  assert.deepEqual(vragen.filter(([, u]) => u.includes('brevo')), [['GET', 'https://api.brevo.com/v3/contacts/lists/3']]);
});

test('elk onderdeel dat hapert wordt genoemd, zonder details', async () => {
  const gevallen = [
    ['wachtlijst', env(), { ...GOED, brevo: () => new Response('{"code":"unauthorized"}', { status: 401 }) }],
    ['wachtlijst', env(), { ...GOED, brevo: () => { throw new Error('weg'); } }],
    ['wachtlijst', env({ BREVO_API_KEY: '' }), GOED],
    ['spamcontrole', env({ TURNSTILE_SECRET: '' }), GOED],
    ['spamcontrole', env(), { ...GOED, spam: () => Response.json({ success: false, 'error-codes': ['invalid-input-secret'] }) }],
    ['teller', env({ TELLER: { ...TELLER, get: () => ({ fetch: async () => new Response('', { status: 500 }) }) } }), GOED],
  ];
  for (const [naam, e, diensten] of gevallen) {
    vergeet();
    const [[status, body]] = await met(diensten, () => gezondheid(e, true));
    assert.equal(status, 503);
    assert.deepEqual(body, { ok: false, stuk: [naam] });
  }
});

test('vaak openen belast de diensten niet', async () => {
  const nu = Date.now();
  const [, vragen] = await met(GOED, async () => { for (let i = 0; i < 20; i++) await gezondheid(env(), true, nu + i * 1000); });
  assert.equal(vragen.length, 2);
  const [, later] = await met(GOED, () => gezondheid(env(), true, nu + 5 * 60_000));
  assert.equal(later.length, 2);
});

test('een testversie raakt Brevo nooit aan', async () => {
  const [[status], vragen] = await met(GOED, () => gezondheid(env(), false));
  assert.deepEqual([status, vragen.length], [200, 0]);
});

test('vervaldatums: op tijd verwittigen, ook als de datum ontbreekt', () => {
  const nu = Date.parse('2026-12-29');
  assert.equal(nogLangGenoeg('x', '2027-12-29', 30, nu), 'nog 365 dagen');
  assert.throws(() => nogLangGenoeg('x', '2027-01-10', 30, nu), /over 12 dagen/);
  assert.throws(() => nogLangGenoeg('x', undefined, 30, nu), /geen vervaldatum/);
});
