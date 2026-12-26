import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const echteFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = echteFetch; });

const env = {
  PRODUCTIE_HOSTS: 'waakzaam.com', BREVO_API_KEY: 'x', BREVO_LIJST_ID: '3', BREVO_DOI_TEMPLATE_ID: '1',
  CONTACT_NAAR: 'a@waakzaam.com', CONTACT_VAN: 'b@waakzaam.com', TURNSTILE_SECRET: 'geheim',
};
const inschrijving = { email: 'jan@voorbeeld.be', akkoord: true };
const bericht = { naam: 'Jan', email: 'jan@voorbeeld.be', bericht: 'Hallo daar', akkoord: true };

function stuur(pad, body, e = env) {
  return worker.fetch(new Request(`https://waakzaam.com${pad}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }), e);
}
function nepFetch(verify) {
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    if (String(url).includes('siteverify')) return verify();
    return new Response('{}', { status: 201 });
  };
  return urls;
}

for (const [pad, body] of [['/api/wachtlijst', inschrijving], ['/api/contact', bericht]]) {
  test(`${pad}: zonder token geweigerd, niets verstuurd`, async () => {
    const urls = nepFetch(() => Response.json({ success: true }));
    assert.equal((await stuur(pad, body)).status, 400);
    assert.deepEqual(urls, []);
  });
  test(`${pad}: fout token geweigerd, niets naar Brevo`, async () => {
    const urls = nepFetch(() => Response.json({ success: false }));
    assert.equal((await stuur(pad, { ...body, turnstile: 't' })).status, 400);
    assert.ok(!urls.some((u) => u.includes('brevo')));
  });
  test(`${pad}: controle onbereikbaar geeft nette melding`, async () => {
    nepFetch(() => { throw new Error('weg'); });
    const res = await stuur(pad, { ...body, turnstile: 't' });
    assert.equal(res.status, 400);
    assert.match((await res.json()).fout, /info@waakzaam\.com/);
  });
  test(`${pad}: geldig token gaat door`, async () => {
    const urls = nepFetch(() => Response.json({ success: true }));
    assert.equal((await stuur(pad, { ...body, turnstile: 't' })).status, 200);
    assert.ok(urls.some((u) => u.includes('brevo')));
  });
  test(`${pad}: zonder ingesteld geheim verstuurt de echte site niets`, async () => {
    const urls = nepFetch(() => { throw new Error('mag niet'); });
    assert.equal((await stuur(pad, body, { ...env, TURNSTILE_SECRET: undefined })).status, 400);
    assert.deepEqual(urls, []);
  });
  test(`${pad}: te vaak versturen wordt afgeremd, per bezoeker en per e-mailadres`, async () => {
    for (const geremd of ['ip:', 'mail:jan@voorbeeld.be']) {
      const urls = nepFetch(() => Response.json({ success: true }));
      const FORMULIERREM = { limit: async ({ key }) => ({ success: !key.startsWith(geremd) }) };
      const res = await stuur(pad, { ...body, turnstile: 't' }, { ...env, FORMULIERREM });
      assert.equal(res.status, 429);
      assert.deepEqual(urls, []);
    }
  });
  test(`${pad}: een vreemde of ongeldige herkomst wordt netjes geweigerd`, async () => {
    for (const Origin of ['null', 'https://andere-site.be', 'http://waakzaam.com']) {
      const res = await worker.fetch(new Request(`https://waakzaam.com${pad}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin }, body: JSON.stringify(body),
      }), env);
      assert.equal(res.status, 403);
    }
  });
}

test('oud testadres stuurt door naar waakzaam.com', async () => {
  const res = await worker.fetch(new Request('https://waakzaam-website.vanbaelen-dries.workers.dev/contact?x=1'), env);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('Location'), 'https://waakzaam.com/contact?x=1');
});

test('een punt achter het adres brengt je naar het gewone adres, ook bij het dashboard', async () => {
  for (const method of ['GET', 'POST']) {
    const res = await worker.fetch(new Request('https://waakzaam.com./marketing-dashboard', { method }), env);
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('Location'), 'https://waakzaam.com/marketing-dashboard');
  }
});

test('een foutmelding van Brevo komt zonder e-mailadres in de logs', async () => {
  const echt = console.error;
  const regels = [];
  console.error = (...r) => regels.push(r.join(' '));
  globalThis.fetch = async (url) => (String(url).includes('siteverify')
    ? Response.json({ success: true })
    : Response.json({ code: 'invalid_parameter', message: 'jan@voorbeeld.be is fout' }, { status: 400 }));
  try {
    assert.equal((await stuur('/api/wachtlijst', { ...inschrijving, turnstile: 't' })).status, 502);
  } finally {
    console.error = echt;
  }
  assert.deepEqual(regels, ['Brevo-fout 400 invalid_parameter']);
});
