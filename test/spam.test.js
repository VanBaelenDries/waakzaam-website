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
  test(`${pad}: werkt nog zolang het geheim niet is ingesteld`, async () => {
    nepFetch(() => { throw new Error('mag niet'); });
    assert.equal((await stuur(pad, body, { ...env, TURNSTILE_SECRET: undefined })).status, 200);
  });
}

test('oud testadres stuurt door naar waakzaam.com', async () => {
  const res = await worker.fetch(new Request('https://waakzaam-website.vanbaelen-dries.workers.dev/contact?x=1'), env);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('Location'), 'https://waakzaam.com/contact?x=1');
});
