import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker, { Teller } from '../src/index.js';
import { dagInBelgie, dagenTerug } from '../src/bezoek.js';
import { kanaalnaam, pagina, vatSamen } from '../src/overzicht.js';

const CHROME = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36';

function omgeving(extra = {}) {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...w) => { const s = db.prepare(q); return { toArray: () => s.all(...w).map((r) => ({ ...r })), ...(/^\s*SELECT/.test(q) ? {} : s.run(...w)) }; } };
  const object = new Teller({ storage: { sql } });
  const taken = [];
  return {
    env: {
      PRODUCTIE_HOSTS: 'waakzaam.com',
      ASSETS: { fetch: async () => new Response('ok') },
      TELLER: { idFromName: (n) => n, get: () => ({ fetch: (u, o) => object.fetch(new Request(u, o)) }) },
      ...extra,
    },
    ctx: { waitUntil: (p) => taken.push(p) },
    rijen: async () => { await Promise.all(taken); return object.lees(''); },
    object,
  };
}
const bezoek = (o, pad, headers = {}) => worker.fetch(
  new Request(`https://waakzaam.com${pad}`, { headers: { Accept: 'text/html,*/*', 'User-Agent': CHROME, ...headers } }), o.env, o.ctx,
);

test('een scan telt één keer; doorklikken, bots, voorladen en bestanden tellen niet', async () => {
  const o = omgeving();
  await bezoek(o, '/?bron=folder');
  await bezoek(o, '/?bron=folder');
  await bezoek(o, '/formules?bron=folder', { Referer: 'https://waakzaam.com/?bron=folder' });
  await bezoek(o, '/formules?bron=folder', { 'Sec-Fetch-Site': 'same-origin' });
  await bezoek(o, '/?bron=folder', { 'User-Agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)' });
  await bezoek(o, '/?bron=folder', { 'User-Agent': 'WhatsApp/2.24' });
  await bezoek(o, '/?bron=folder', { 'Sec-Purpose': 'prefetch;prerender' });
  await bezoek(o, '/css/site.css');
  await bezoek(o, '/bevestigd');
  assert.deepEqual(await o.rijen(), [{ dag: dagInBelgie(), soort: 'bezoek', bron: 'folder', pagina: '/', aantal: 2 }]);
});

test('kanalen: utm-labels, en zonder label alleen een grove groep', async () => {
  const o = omgeving();
  await bezoek(o, '/datalek?utm_source=google&utm_campaign=Wachtlijst-2027&utm_content=ouders', { Referer: 'https://www.google.be/' });
  await bezoek(o, '/', { Referer: 'https://www.google.be/' });
  await bezoek(o, '/', { Referer: 'https://l.facebook.com/l.php?u=geheim' });
  await bezoek(o, '/', { Referer: 'https://www.zonhoven.be/nieuws/123' });
  await bezoek(o, '/');
  const rijen = await o.rijen();
  assert.deepEqual(rijen.map((r) => r.bron).sort(), ['google/wachtlijst-2027/ouders', '~andere-site', '~rechtstreeks', '~sociaal', '~zoekmachine'].sort());
  assert.ok(!JSON.stringify(rijen).includes('zonhoven'));
});

test('de site blijft werken als de teller uitvalt of ontbreekt', async () => {
  const stuk = omgeving({ TELLER: { idFromName: () => { throw new Error('stuk'); } } });
  assert.equal((await bezoek(stuk, '/')).status, 200);
  const zonder = omgeving({ TELLER: undefined });
  assert.equal((await bezoek(zonder, '/')).status, 200);
});

test('verzonnen labels kunnen de teller niet volschrijven', async () => {
  const o = omgeving();
  for (let i = 0; i < 230; i++) o.object.tel({ dag: '2027-01-04', soort: 'bezoek', bron: `x${i}`, pagina: '/' });
  o.object.tel({ dag: '2027-01-04', soort: 'bezoek', bron: 'x5', pagina: '/' });
  const rijen = o.object.lees('');
  assert.equal(rijen.length, 201);
  assert.equal(rijen.find((r) => r.bron === '~overige').aantal, 30);
  assert.equal(rijen.find((r) => r.bron === 'x5').aantal, 2);
});

test('een aanmelding telt pas als Brevo ze aanneemt, zonder persoonsgegevens', async () => {
  const echt = globalThis.fetch;
  const o = omgeving({ BREVO_API_KEY: 'x', BREVO_LIJST_ID: '3', BREVO_DOI_TEMPLATE_ID: '1' });
  const schrijfIn = () => worker.fetch(new Request('https://waakzaam.com/api/wachtlijst', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'jan@voorbeeld.be', akkoord: true, bron: 'folder' }),
  }), o.env, o.ctx);
  try {
    globalThis.fetch = async () => new Response('{}', { status: 400 });
    assert.equal((await schrijfIn()).status, 502);
    globalThis.fetch = async () => new Response('{}', { status: 201 });
    assert.equal((await schrijfIn()).status, 200);
  } finally { globalThis.fetch = echt; }
  assert.deepEqual(await o.rijen(), [{ dag: dagInBelgie(), soort: 'inschrijving', bron: 'folder', pagina: '', aantal: 1 }]);
});

test('/folder en /poster sturen door met het juiste label', async () => {
  const o = omgeving();
  for (const [van, naar] of [['/folder', 'folder'], ['/Folder/', 'folder'], ['/poster', 'poster']]) {
    const res = await bezoek(o, van);
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('Location'), `https://waakzaam.com/?bron=${naar}`);
  }
  assert.equal((await o.rijen()).length, 0);
});

test('het overzicht staat op de echte site achter een wachtwoord', async () => {
  assert.equal((await bezoek(omgeving(), '/overzicht')).status, 503);
  const o = omgeving({ OVERZICHT_WACHTWOORD: 'zomer:é-123' });
  const met = (w) => bezoek(o, '/overzicht', { Authorization: `Basic ${Buffer.from(`dries:${w}`).toString('base64')}` });
  assert.equal((await bezoek(o, '/overzicht')).status, 401);
  assert.equal((await met('fout')).status, 401);
  assert.equal((await bezoek(o, '/overzicht', { Authorization: 'Basic %%%' })).status, 401);
  await bezoek(o, '/?bron=folder');
  await o.rijen();
  const goed = await met('zomer:é-123');
  assert.equal(goed.status, 200);
  assert.equal(goed.headers.get('Cache-Control'), 'no-store');
  assert.match(await goed.text(), /QR-code folder<\/th><td class="getal">1</);
});

test('namen, datums en veilige weergave', () => {
  assert.equal(kanaalnaam('folder-hasselt'), 'QR-code folder: hasselt');
  assert.equal(kanaalnaam('google/wachtlijst-2027/ouders'), 'Ouders beschermen');
  assert.equal(kanaalnaam('google/zomer/nieuw'), 'zomer, nieuw');
  assert.equal(dagenTerug('2027-01-01', 1), '2026-12-31');
  assert.equal(dagInBelgie(new Date('2027-01-04T23:30:00Z')), '2027-01-05');
  assert.ok(!pagina([{ dag: '2027-01-04', soort: 'bezoek', bron: '<script>', pagina: '/', aantal: 1 }], 30, true).includes('<script>'));
});

test('alle kanalen staan er altijd, en Google-advertenties worden opgeteld', () => {
  const leeg = pagina([], 30, true);
  for (const naam of ['QR-code folder', 'Google-advertenties', 'Gewoon gezocht', 'Direct', 'Sociale media', 'Link op een andere site', 'Zelf leren herkennen', 'Ouders beschermen', 'Cursus of training', 'Datalek']) assert.ok(leeg.includes(naam), naam);
  const r = (soort, bron, aantal) => ({ dag: '2027-01-04', soort, bron, pagina: '/', aantal });
  const s = vatSamen([r('bezoek', 'google/wachtlijst-2027/ouders', 3), r('bezoek', 'google/wachtlijst-2027/cursus', 2), r('bezoek', '~zoekmachine', 4), r('bezoek', '~rechtstreeks', 1), r('inschrijving', 'onbekend', 1), r('inschrijving', 'google/wachtlijst-2027/ouders', 1)]);
  assert.deepEqual(Object.fromEntries(s.metLabel), { google: [5, 1], folder: [0, 0] });
  assert.equal(s.google.length, 4);
  assert.deepEqual(s.google[0], ['google/wachtlijst-2027/ouders', [3, 1]]);
  assert.deepEqual(s.zonder, [5, 1]);
  assert.deepEqual(s.totaal, [10, 2]);
});
