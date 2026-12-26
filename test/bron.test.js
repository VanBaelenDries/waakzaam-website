import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controleer } from '../src/validatie.js';
import worker from '../src/index.js';

const basis = { email: 'jan@voorbeeld.be', akkoord: true };
const bron = (b) => controleer({ ...basis, bron: b }).inschrijving.bron;

test('geldige bronnen blijven bewaard', () => {
  for (const b of ['folder', 'poster-bib-zonhoven', 'google/ouders/advertentie-a']) assert.equal(bron(b), b);
});

test('ontbrekende of vreemde bron wordt onbekend, inschrijving gaat door', () => {
  for (const b of [undefined, '', 5, 'jan@voorbeeld.be', '<b>', 'a/b/c/d', 'x'.repeat(41)]) assert.equal(bron(b), 'onbekend');
});

test('bron gaat als BRON naar Brevo', async () => {
  const echt = globalThis.fetch;
  let body;
  globalThis.fetch = async (u, o) => { if (String(u).includes('siteverify')) return Response.json({ success: true }); body = JSON.parse(o.body); return new Response('{}', { status: 201 }); };
  try {
    const res = await worker.fetch(new Request('https://waakzaam.com/api/wachtlijst', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...basis, bron: 'folder', turnstile: 't' }),
    }), { PRODUCTIE_HOSTS: 'waakzaam.com', BREVO_API_KEY: 'x', BREVO_LIJST_ID: '3', BREVO_DOI_TEMPLATE_ID: '1', TURNSTILE_SECRET: 's' });
    assert.equal(res.status, 200);
  } finally { globalThis.fetch = echt; }
  assert.equal(body.attributes.BRON, 'folder');
});
