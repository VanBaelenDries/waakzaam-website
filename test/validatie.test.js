import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controleer } from '../src/validatie.js';
import worker, { isProductie } from '../src/index.js';

const goed = { email: 'Jan@Voorbeeld.be', akkoord: true, voornaam: 'Jan', postcode: '9000',
  voorwie: 'Voor mezelf', kanalen: ['E-mail', 'Telefoon', 'Hack'], formule: 'Compleet', website: '' };

test('geldige inschrijving wordt opgeschoond', () => {
  const r = controleer(goed);
  assert.equal(r.ok, true);
  assert.equal(r.inschrijving.email, 'jan@voorbeeld.be');
  assert.deepEqual(r.inschrijving.kanalen, ['E-mail', 'Telefoon']);
});

test('zonder akkoord wordt geweigerd', () => {
  assert.equal(controleer({ ...goed, akkoord: false }).ok, false);
});

test('ongeldig e-mailadres wordt geweigerd', () => {
  for (const email of ['', 'jan', 'jan@', 'jan@voorbeeld', 'jan @voorbeeld.be']) {
    assert.equal(controleer({ ...goed, email }).ok, false, email);
  }
});

test('ongeldige postcode wordt geweigerd, lege mag', () => {
  assert.equal(controleer({ ...goed, postcode: '123' }).ok, false);
  assert.equal(controleer({ ...goed, postcode: '' }).ok, true);
});

test('onbekende keuzes worden leeggemaakt', () => {
  const r = controleer({ ...goed, voorwie: 'iets', formule: '<script>' });
  assert.equal(r.inschrijving.voorwie, '');
  assert.equal(r.inschrijving.formule, '');
});

test('een oude pagina die nog Thuis doorstuurt, geeft geen fout', () => {
  const r = controleer({ ...goed, formule: 'Thuis' });
  assert.equal(r.ok, true);
  assert.equal(r.inschrijving.formule, 'Thuis');
});

test('gewone voornamen blijven staan', () => {
  for (const v of ['Jan', 'Marie-Thérèse', "D'Arcy", 'J.P.', 'An en Luc']) {
    assert.equal(controleer({ ...goed, voornaam: v }).inschrijving.voornaam, v);
  }
});

test('HTML, links en cijfers in voornaam worden geweigerd', () => {
  for (const v of ['<b>Jan</b>', 'klik op slecht.com', 'https://slecht.com', 'bel 0470123456', '{{ x }}']) {
    const r = controleer({ ...goed, voornaam: v });
    assert.equal(r.ok, true);
    assert.equal(r.inschrijving.voornaam, '');
  }
});

test('ingevuld verborgen veld = spam, niets bewaren', () => {
  assert.deepEqual(controleer({ ...goed, website: 'http://spam' }), { ok: true, spam: true });
});

test('productie alleen op het echte domein', () => {
  const env = { PRODUCTIE_HOSTS: 'waakzaam.com' };
  assert.equal(isProductie(new URL('https://waakzaam.com/'), env), true);
  assert.equal(isProductie(new URL('https://abc-waakzaam-website.x.workers.dev/'), env), false);
});

function post(url, body, headers = {}) {
  return new Request(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
}
const assets = { fetch: async () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }) };

test('testversie zonder testlijst stuurt niets naar Brevo', async () => {
  const env = { ASSETS: assets, PRODUCTIE_HOSTS: 'waakzaam.com', BREVO_API_KEY: 'x', BREVO_LIJST_ID: '2', BREVO_DOI_TEMPLATE_ID: '1' };
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('mag niet naar buiten'); };
  try {
    const res = await worker.fetch(post('https://test.workers.dev/api/wachtlijst', goed), env);
    assert.deepEqual(await res.json(), { ok: true, testmodus: true });
  } finally { globalThis.fetch = origFetch; }
});

test('productie stuurt naar Brevo met double opt-in', async () => {
  const env = { ASSETS: assets, PRODUCTIE_HOSTS: 'waakzaam.com', BREVO_API_KEY: 'geheim', BREVO_LIJST_ID: '2', BREVO_DOI_TEMPLATE_ID: '7', TURNSTILE_SECRET: 's' };
  const origFetch = globalThis.fetch;
  let gezien;
  globalThis.fetch = async (url, opts) => { if (String(url).includes('siteverify')) return Response.json({ success: true }); gezien = { url, opts }; return new Response(null, { status: 201 }); };
  try {
    const res = await worker.fetch(post('https://waakzaam.com/api/wachtlijst', { ...goed, turnstile: 't' }, { Origin: 'https://waakzaam.com' }), env);
    assert.equal(res.status, 200);
    assert.match(gezien.url, /doubleOptinConfirmation/);
    const body = JSON.parse(gezien.opts.body);
    assert.deepEqual(body.includeListIds, [2]);
    assert.equal(body.templateId, 7);
    assert.equal(body.redirectionUrl, 'https://waakzaam.com/bevestigd');
    assert.equal(gezien.opts.headers['api-key'], 'geheim');
  } finally { globalThis.fetch = origFetch; }
});

test('andere herkomst wordt geweigerd', async () => {
  const env = { ASSETS: assets, PRODUCTIE_HOSTS: 'waakzaam.com' };
  const res = await worker.fetch(post('https://waakzaam.com/api/wachtlijst', goed, { Origin: 'https://kwaad.example' }), env);
  assert.equal(res.status, 403);
});

test('www wordt doorgestuurd en pagina krijgt beveiligingsheaders', async () => {
  const env = { ASSETS: assets, PRODUCTIE_HOSTS: 'waakzaam.com' };
  const r1 = await worker.fetch(new Request('https://www.waakzaam.com/privacy'), env);
  assert.equal(r1.status, 301);
  assert.equal(r1.headers.get('Location'), 'https://waakzaam.com/privacy');
  const r2 = await worker.fetch(new Request('https://waakzaam.com/'), env);
  assert.match(r2.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.equal(r2.headers.get('X-Robots-Tag'), null);
  const r3 = await worker.fetch(new Request('https://test.workers.dev/'), env);
  assert.equal(r3.headers.get('X-Robots-Tag'), 'noindex, nofollow');
});

test('alle keuzes in het formulier zijn bekend bij de controle', async () => {
  const { readFile } = await import('node:fs/promises');
  const { VOOR_WIE, KANALEN, FORMULES } = await import('../src/validatie.js');
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const lijsten = { voorwie: VOOR_WIE, kanaal: KANALEN, formule: FORMULES };
  const gevonden = [...html.matchAll(/value="([^"]*)" type="(?:radio|checkbox)" name="(voorwie|kanaal|formule)"/g)];
  assert.ok(gevonden.length >= 9, 'formulierkeuzes niet gevonden');
  for (const [, waarde, naam] of gevonden) {
    assert.ok(lijsten[naam].includes(waarde), `${naam}: "${waarde}" ontbreekt in src/validatie.js`);
  }
});
