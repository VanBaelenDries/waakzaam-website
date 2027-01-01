import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { Teller } from '../src/index.js';
import { dagInBelgie, dagenTerug } from '../src/bezoek.js';
import { telOp } from '../src/teller.js';
import { accountdeel, kanaalnaam, pagina, testdeel, vatSamen, wegdeel } from '../src/dashboard.js';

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
  const o = omgeving({ BREVO_API_KEY: 'x', BREVO_LIJST_ID: '3', BREVO_DOI_TEMPLATE_ID: '1', TURNSTILE_SECRET: 's' });
  const brevo = (status) => async (url) => (String(url).includes('siteverify') ? Response.json({ success: true }) : new Response('{}', { status }));
  const schrijfIn = () => worker.fetch(new Request('https://waakzaam.com/api/wachtlijst', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'jan@voorbeeld.be', akkoord: true, bron: 'folder', turnstile: 't' }),
  }), o.env, o.ctx);
  try {
    globalThis.fetch = brevo(400);
    assert.equal((await schrijfIn()).status, 502);
    globalThis.fetch = brevo(201);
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

const PAD = '/marketing-dashboard';
const meldAan = (o, wachtwoord, headers = {}) => worker.fetch(new Request(`https://waakzaam.com${PAD}`, {
  method: 'POST', body: new URLSearchParams({ wachtwoord }), headers,
}), o.env, o.ctx);

test('het dashboard: aanmelden, cijfers bekijken en afmelden', async () => {
  const o = omgeving({ DASHBOARD_WACHTWOORD: 'zomer:é-123456' });
  await bezoek(o, '/?bron=folder');
  await o.rijen();
  const dicht = await bezoek(o, PAD);
  assert.match(dicht.headers.get('X-Robots-Tag'), /noindex/);
  const tekst = await dicht.text();
  assert.match(tekst, /type="password"/);
  assert.ok(!tekst.includes('QR-code folder') && !tekst.includes('testversie'));

  const fout = await meldAan(o, 'fout');
  assert.equal(fout.status, 403);
  assert.equal(fout.headers.get('Set-Cookie'), null);

  const goed = await meldAan(o, 'zomer:é-123456');
  assert.equal(goed.status, 303);
  const cookie = goed.headers.get('Set-Cookie');
  assert.match(cookie, /HttpOnly; Secure; SameSite=Strict/);
  const open = await bezoek(o, PAD, { Cookie: `a=b; ${cookie.split(';')[0]}` });
  assert.equal(open.headers.get('Cache-Control'), 'no-store');
  assert.match(await open.text(), /QR-code folder<\/th><td class="getal">1</);

  const af = await worker.fetch(new Request(`https://waakzaam.com${PAD}/afmelden`, { method: 'POST' }), o.env, o.ctx);
  assert.match(af.headers.get('Set-Cookie'), /Max-Age=0/);
});

test('het dashboard: de knop Vandaag toont alleen de cijfers van vandaag', async () => {
  const o = omgeving({ DASHBOARD_WACHTWOORD: 'lang-genoeg-wachtwoord' });
  const vandaag = dagInBelgie();
  telOp(o.env, o.ctx, { dag: dagenTerug(vandaag, 1), soort: 'bezoek', bron: 'folder', pagina: '/' });
  telOp(o.env, o.ctx, { dag: vandaag, soort: 'bezoek', bron: 'poster', pagina: '/' });
  await o.rijen();
  const Cookie = (await meldAan(o, 'lang-genoeg-wachtwoord')).headers.get('Set-Cookie').split(';')[0];
  const een = await (await bezoek(o, `${PAD}?dagen=1`, { Cookie })).text();
  assert.match(een, /<strong aria-current="page">Vandaag<\/strong>/);
  assert.match(een, /<strong>1<\/strong> bezoeken/);
  assert.ok(!een.includes('Per week'));
  const week = await (await bezoek(o, `${PAD}?dagen=7`, { Cookie })).text();
  assert.match(week, /<strong>2<\/strong> bezoeken/);
  assert.ok(week.includes('Per week') && week.includes('?dagen=1">Vandaag</a>'));
});

test('het dashboard blijft dicht bij vervalste, verlopen of oude aanmeldingen', async () => {
  const o = omgeving({ DASHBOARD_WACHTWOORD: 'lang-genoeg-wachtwoord' });
  const geldig = (await meldAan(o, 'lang-genoeg-wachtwoord')).headers.get('Set-Cookie').split(';')[0];
  const [tot, teken] = geldig.split('=')[1].split('.');
  const dicht = async (env, waarde) => (await (await bezoek({ ...o, env }, PAD, { Cookie: `__Host-dashboard=${waarde}` })).text()).includes('type="password"');
  assert.equal(await dicht(o.env, `${tot}.${teken}`), false);
  assert.equal(await dicht(o.env, `${Number(tot) + 1}.${teken}`), true);
  assert.equal(await dicht(o.env, `1000000000000.${teken}`), true);
  assert.equal(await dicht(o.env, 'onzin'), true);
  assert.equal(await dicht({ ...o.env, DASHBOARD_WACHTWOORD: 'een-nieuw-wachtwoord' }, `${tot}.${teken}`), true);
  assert.equal((await meldAan(o, 'lang-genoeg-wachtwoord', { Origin: 'https://kwaad.example' })).status, 403);
});

test('het dashboard: zonder (sterk) wachtwoord gesloten, testwachtwoord werkt niet op de echte site, en een rem op raden', async () => {
  assert.equal((await bezoek(omgeving(), PAD)).status, 503);
  assert.equal((await bezoek(omgeving({ DASHBOARD_WACHTWOORD: 'kort' }), PAD)).status, 503);
  assert.equal((await meldAan(omgeving({ DASHBOARD_WACHTWOORD: 'lang-genoeg-wachtwoord' }), 'testversie-2026')).status, 403);
  const rem = omgeving({ DASHBOARD_WACHTWOORD: 'lang-genoeg-wachtwoord', AANMELDREM: { limit: async () => ({ success: false }) } });
  assert.equal((await meldAan(rem, 'lang-genoeg-wachtwoord')).status, 429);
});

test('het testwachtwoord werkt alleen in een echte testversie, nooit op een onbekend adres van de echte site', async () => {
  const via = (o, adres) => worker.fetch(new Request(`${adres}${PAD}`, { method: 'POST', body: new URLSearchParams({ wachtwoord: 'testversie-2026' }) }), o.env, o.ctx);
  const echt = omgeving({ DASHBOARD_WACHTWOORD: 'lang-genoeg-wachtwoord' });
  for (const adres of ['https://waakzaam.com.', 'https://abc-waakzaam-website.vanbaelen-dries.workers.dev']) {
    assert.equal((await via(echt, adres)).headers.get('Set-Cookie'), null, adres);
  }
  const proef = await via(omgeving({ PRODUCTIE_HOSTS: '' }), 'https://abc-waakzaam-website.vanbaelen-dries.workers.dev');
  assert.match(proef.headers.get('Set-Cookie'), /^__Host-dashboard=/);
});

test('het adres van het dashboard staat nergens op de site', () => {
  const map = new URL('../public/', import.meta.url);
  for (const naam of readdirSync(map, { recursive: true })) {
    if (/\.(html|js|xml|txt)$/.test(naam)) assert.ok(!readFileSync(new URL(naam, map), 'utf8').includes('marketing-dashboard'), naam);
  }
});

test('namen, datums en veilige weergave', () => {
  assert.equal(kanaalnaam('folder-hasselt'), 'QR-code folder: hasselt');
  assert.equal(kanaalnaam('google/wachtlijst-2027/ouders'), 'Ouders beschermen (oud)');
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
  assert.equal(s.google.length, 6); // de vier van nu, en de twee oude die bezoekers hadden
  assert.deepEqual(s.google[0], ['google/wachtlijst-2027/ouders', [3, 1]]);
  assert.deepEqual(s.zonder, [5, 1]);
  assert.deepEqual(s.totaal, [10, 2]);
});

const ACCOUNTS = { accounts: [{ dag: '2026-12-29', bron: 'google/gratis-2027/ouders', aantal: 3 }, { dag: '2026-12-29', bron: 'onbekend', aantal: 1 }, { dag: '2026-12-30', bron: 'google/gratis-2027/ouders', aantal: 2 }, { dag: '2026-12-30', bron: '<b>', aantal: 1 }], actief: 5, films: 14, vragen: 11, reeksen: 1, digitaal: 1, compleet: 2, totaal: 7, metFilm: 5, weekOud: 4, terug: 1 };

test('dashboard: gratis accounts per advertentie en per dag, enkel totalen', () => {
  const h = accountdeel(ACCOUNTS, 30).replace(/<\/?strong>/g, '');
  assert.match(h, /7 nieuwe accounts in deze periode/);
  assert.match(h, /Ouders beschermen<\/th><td class="getal">5</); assert.match(h, /Zonder folder of advertentie<\/th><td class="getal">1</);
  assert.match(h, /30 december<\/th><td class="getal">3</); assert.doesNotMatch(accountdeel(ACCOUNTS, 1), /Per dag/); assert.doesNotMatch(h, /<b>/);
  assert.match(h, /1 oefenreeks\./); assert.match(h, /5 accounts bekeken minstens één filmpje \(71%\)/); assert.match(h, /kwam er 1 na 7 dagen nog eens terug \(25%\)/);
  assert.match(accountdeel({ ...ACCOUNTS, accounts: [], weekOud: 0, totaal: 0, metFilm: 0 }, 30), /<strong>0<\/strong> nieuwe accounts/);
  assert.equal(accountdeel(undefined, 30), ''); assert.match(accountdeel(null, 30), /niet te lezen/);
});

test('dashboard: het echte dashboard vraagt de klantenzone om cijfers, een testversie nooit', async () => {
  let vanaf = 0;
  const KLANTENZONE = { trechter: async () => [{ stap: 'scherm', bron: 'onbekend', aantal: 4 }], sinds: async (d) => { vanaf++; assert.match(d, /^\d{4}-\d{2}-\d{2}$/); return ACCOUNTS; } };
  for (const [host, extra, keer] of [['waakzaam.com', { DASHBOARD_WACHTWOORD: 'een-lang-wachtwoord' }, 1], ['test.workers.dev', { PRODUCTIE_HOSTS: '' }, 0]]) {
    vanaf = 0;
    const o = omgeving({ KLANTENZONE, ...extra }), adres = `https://${host}/marketing-dashboard`;
    const aan = await worker.fetch(new Request(adres, { method: 'POST', body: new URLSearchParams({ wachtwoord: extra.DASHBOARD_WACHTWOORD || 'testversie-2026' }), headers: { Origin: `https://${host}` } }), o.env, o.ctx);
    assert.equal(aan.status, 303);
    const r = await worker.fetch(new Request(adres, { headers: { Cookie: aan.headers.get('Set-Cookie').split(';')[0] } }), o.env, o.ctx), h = await r.text();
    assert.equal(r.status, 200); assert.equal(vanaf, keer); assert.equal(h.includes('Gratis accounts'), !!keer); assert.equal(h.includes('Zag het aanmeldscherm'), !!keer); assert.match(h, /Waar haken bezoekers af/);
    // Valt de klantenzone uit, dan blijft de rest van het dashboard werken.
    if (keer) { o.env.KLANTENZONE = undefined; const s = await worker.fetch(new Request(adres, { headers: { Cookie: aan.headers.get('Set-Cookie').split(';')[0] } }), o.env, o.ctx); assert.equal(s.status, 200); assert.match(await s.text(), /nu niet te lezen/); }
  }
});

test('de weg van een bezoeker: enkel bekende stappen, zonder robots, en nooit als bezoek', async () => {
  const o = omgeving(), bron = 'google/gratis-2027/zelf';
  const stuur = async (body, extra = {}) => (await worker.fetch(new Request('https://waakzaam.com/api/stap', { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: 'https://waakzaam.com', 'User-Agent': CHROME, ...extra } }), o.env, o.ctx)).status;
  await bezoek(o, `/?bron=${bron}`);
  assert.equal(await stuur({ stap: 'klik', bron, pagina: '/', mail: 'a@b.be' }), 200); assert.equal(await stuur({ stap: 'bleef', pagina: '/' }), 200);
  assert.equal(await stuur({ stap: 'klik', bron, pagina: '/' }, { 'User-Agent': 'Googlebot' }), 200);
  assert.equal(await stuur({ stap: 'inschrijving', bron, pagina: '/' }), 400); assert.equal(await stuur({ stap: 'klik', pagina: '/geheim' }), 400); assert.equal(await stuur({ stap: 'klik', pagina: '/' }, { Origin: 'https://elders.be' }), 403);
  assert.equal((await o.rijen()).length, 1, 'een stap is geen bezoek');
  assert.deepEqual(o.object.leesStappen('').map((r) => [r.stap, r.bron, r.pagina, r.aantal]), [['bezoek', bron, '/', 1], ['bleef', 'onbekend', '/', 1], ['klik', bron, '/', 1]]);
  o.env.STAPREM = { limit: async () => ({ success: false }) }; assert.equal(await stuur({ stap: 'klik', pagina: '/' }), 429);
});

test('dashboard: waar haken bezoekers af', () => {
  const r = (stap, aantal, bron = 'google/gratis-2027/zelf') => ({ stap, bron, aantal });
  const site = [r('bezoek', 40), r('bezoek', 10, '~rechtstreeks'), r('bleef', 30), r('klik', 25), r('formulier', 3), r('inschrijving', 1)], zone = [r('scherm', 24), r('mail', 6), r('code', 5), r('juist', 4), r('account', 4), r('film', 3), r('spam', 2)];
  const h = wegdeel(site, zone);
  assert.match(h, /“Kwam op waakzaam.com” \(<strong>50<\/strong>\) naar “Drukte op een knop naar de filmpjes of de test” \(<strong>25</); assert.match(h, /Zag het aanmeldscherm<\/th><td class="getal">24<br><small>60%<\/small><\/td><td class="getal">24<br><small>48%/);
  assert.match(h, /<summary>Zelf leren herkennen<\/summary>/); assert.match(h, /<strong>2<\/strong> bezoekers laadde de spamcontrole niet/);
  assert.match(wegdeel([r('bezoek', 5)], []), /te weinig bezoeken/); assert.match(wegdeel(site, null), /nu niet te lezen/); assert.doesNotMatch(wegdeel(site, undefined), /aanmeldscherm/); assert.ok(!wegdeel([r('bezoek', 1, 'google/<b>')], []).includes('<b>'));
});

test('de korte test op het dashboard: via doorsturen, en per vraag hoe moeilijk ze is', () => {
  const r = (stap, aantal, bron = 'alle') => ({ stap, bron, aantal });
  const h = testdeel([r('deel', 2, 'google/<b>')], [r('testzien', 10, 'gedeeld'), r('testzien', 5, 'folder'), r('testklaar', 4, 'gedeeld'), r('testdeel', 3, 'folder'), r('goed-x-site-kamp-echt', 3), r('fout-x-site-kamp-echt', 1)]);
  assert.match(h, /Opende de test<\/th><td class="getal">10<\/td><td class="getal">15</); assert.match(h, /<strong>5<\/strong> keer doorgestuurd/); assert.match(h, /V182: 75% juist/); assert.ok(!h.includes('<b>'));
  assert.ok(!h.includes('Facebook'));
  const f = testdeel([], [r('testzien', 9, 'facebook/test-2027/adres'), r('testklaar', 2, 'facebook/test-2027/adres'), r('testzien', 8, 'facebook/test-2027/score'), r('test', 7, 'facebook/test-2027/score'), r('testklaar', 6, 'facebook/test-2027/score'), r('testdeel', 1, 'facebook/test-2027/score'), r('testzien', 1, 'facebook/<b>')]);
  assert.match(f, /Hoe waakzaam ben jij\?<\/th><td class="getal">8<\/td><td class="getal">7<\/td><td class="getal">6<\/td><td class="getal">1</);
  assert.ok(f.indexOf('ben jij?</th>') < f.indexOf('het verschil?</th>')); assert.ok(!f.includes('<b>'));
  assert.equal(testdeel([], []), ''); assert.equal(testdeel([], undefined), ''); assert.equal(testdeel([], null), '');
});
