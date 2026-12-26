import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { controleerContact, ONDERWERPEN } from '../src/contact.js';
import worker from '../src/index.js';

const goed = { naam: 'An Peeters', email: 'An@Voorbeeld.be', telefoon: '+32 470 12 34 56',
  onderwerp: 'Cadeau geven', bericht: 'Hallo,\nkan ik dit cadeau geven?', akkoord: true, website: '' };
const assets = { fetch: async () => new Response('pagina', { status: 200 }) };
const post = (url, body, headers = {}) => new Request(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('geldig contactbericht wordt opgeschoond', () => {
  const r = controleerContact({ ...goed, naam: ' An <b>Peeters</b> ' });
  assert.equal(r.ok, true);
  assert.equal(r.bericht.email, 'an@voorbeeld.be');
  assert.equal(r.bericht.naam, 'An bPeeters/b');
  assert.match(r.bericht.bericht, /\n/);
});

test('contact: ontbrekende velden en akkoord worden geweigerd', () => {
  assert.equal(controleerContact({ ...goed, naam: '' }).ok, false);
  assert.equal(controleerContact({ ...goed, email: 'geen-mail' }).ok, false);
  assert.equal(controleerContact({ ...goed, bericht: '' }).ok, false);
  assert.equal(controleerContact({ ...goed, akkoord: false }).ok, false);
  assert.equal(controleerContact({ ...goed, telefoon: 'bel me' }).ok, false);
  assert.equal(controleerContact({ ...goed, onderwerp: 'Hack' }).bericht.onderwerp, 'Iets anders');
});

test('contact: honingpot doet alsof het lukte', () => {
  assert.deepEqual(controleerContact({ ...goed, website: 'spam' }), { ok: true, spam: true });
});

test('contact: testversie verstuurt nooit een mail', async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('mag niet versturen'); };
  try {
    const env = { ASSETS: assets, PRODUCTIE_HOSTS: '', BREVO_API_KEY: 'geheim', CONTACT_NAAR: 'a@b.be', CONTACT_VAN: 'c@d.be' };
    const res = await worker.fetch(post('https://test.workers.dev/api/contact', goed), env);
    assert.deepEqual(await res.json(), { ok: true, testmodus: true });
  } finally { globalThis.fetch = origFetch; }
});

test('contact: productie mailt via Brevo met antwoordadres van de bezoeker', async () => {
  const env = { ASSETS: assets, PRODUCTIE_HOSTS: 'waakzaam.com', BREVO_API_KEY: 'geheim',
    CONTACT_NAAR: 'info@waakzaam.com', CONTACT_VAN: 'website@waakzaam.com', TURNSTILE_SECRET: 's' };
  const origFetch = globalThis.fetch;
  let gezien;
  globalThis.fetch = async (url, opts) => { if (String(url).includes('siteverify')) return Response.json({ success: true }); gezien = { url, opts }; return new Response('{}', { status: 201 }); };
  try {
    const res = await worker.fetch(post('https://waakzaam.com/api/contact', { ...goed, turnstile: 't' }, { Origin: 'https://waakzaam.com' }), env);
    assert.equal(res.status, 200);
    assert.match(gezien.url, /smtp\/email/);
    const body = JSON.parse(gezien.opts.body);
    assert.deepEqual(body.to, [{ email: 'info@waakzaam.com' }]);
    assert.equal(body.replyTo.email, 'an@voorbeeld.be');
    assert.match(body.textContent, /Onderwerp: Cadeau geven/);
  } finally { globalThis.fetch = origFetch; }
});

test('contact: zonder instellingen in productie komt een nette fout', async () => {
  const env = { ASSETS: assets, PRODUCTIE_HOSTS: 'waakzaam.com', TURNSTILE_SECRET: 's' };
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ success: true });
  try {
    const res = await worker.fetch(post('https://waakzaam.com/api/contact', { ...goed, turnstile: 't' }), env);
    assert.equal(res.status, 503);
  } finally { globalThis.fetch = origFetch; }
});

test('alle onderwerpen op de contactpagina zijn bekend bij de controle', async () => {
  const html = await readFile(new URL('../public/contact.html', import.meta.url), 'utf8');
  const gevonden = [...html.matchAll(/name="onderwerp" value="([^"]*)"/g)].map((m) => m[1]);
  assert.equal(gevonden.length, 4);
  for (const w of gevonden) assert.ok(ONDERWERPEN.includes(w), `"${w}" ontbreekt in src/contact.js`);
  for (const naam of ['naam', 'email', 'telefoon', 'bericht', 'akkoord', 'website']) {
    assert.match(html, new RegExp(`name="${naam}"`), `veld ${naam} ontbreekt`);
  }
});
