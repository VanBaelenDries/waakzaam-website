import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { pagina } from '../src/dashboard.js';
import { mailruimte, vergeet } from '../src/mails.js';

const env = { PRODUCTIE_HOSTS: 'waakzaam.com', BREVO_API_KEY: 'geheime-sleutel' };
async function met(antwoord, werk) {
  const echt = globalThis.fetch;
  const vragen = [];
  globalThis.fetch = async (u, o) => { vragen.push([o?.method || 'GET', String(u)]); return antwoord(); };
  try { return [await werk(), vragen]; } finally { globalThis.fetch = echt; }
}
beforeEach(vergeet);

test('alarm vanaf 200 van de 300 mails, zonder het aantal te tonen', async () => {
  for (const [aantal, status] of [[0, 200], [199, 200], [200, 503], [450, 503]]) {
    vergeet();
    const [r, vragen] = await met(() => Response.json({ requests: aantal }), () => worker.fetch(new Request('https://waakzaam.com/api/mails'), env, {}));
    assert.equal(r.status, status);
    assert.ok(!(await r.text()).includes(String(aantal)));
    assert.deepEqual(vragen, [['GET', 'https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=1']]);
  }
});

test('een aantal dat niet te lezen is, valt ook op', async () => {
  for (const antwoord of [() => new Response('{}', { status: 403 }), () => Response.json({}), () => { throw new Error('weg'); }]) {
    vergeet();
    const [[status, body]] = await met(antwoord, () => mailruimte(env, true));
    assert.deepEqual([status, body.reden], [503, 'aantal niet te lezen']);
  }
});

test('vaak openen belast Brevo niet, en een testversie raakt Brevo nooit aan', async () => {
  const nu = Date.now();
  const tel = () => Response.json({ requests: 1 });
  const [, vragen] = await met(tel, async () => { for (let i = 0; i < 20; i++) await mailruimte(env, true, nu + i * 1000); });
  assert.equal(vragen.length, 1);
  const [[status], test] = await met(tel, () => mailruimte(env, false));
  assert.deepEqual([status, test.length], [200, 0]);
});

test('het dashboard toont het aantal van vandaag', () => {
  assert.match(pagina([], 1, true, 12), /<strong>12<\/strong> van de 300 mails/);
  assert.match(pagina([], 1, true, null), /niet te lezen/);
  assert.ok(!pagina([], 1, false).includes('Mails via Brevo'));
});
