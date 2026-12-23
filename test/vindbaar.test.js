// Bewaakt wat zoekmachines en WhatsApp/Facebook van elke pagina zien.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import worker from '../src/index.js';

const map = new URL('../public/', import.meta.url);
const lees = (naam) => readFileSync(new URL(naam, map), 'utf8');
const NIET_IN_GOOGLE = ['404.html', 'bevestigd.html'];
const paginas = readdirSync(map).filter((n) => n.endsWith('.html') && !NIET_IN_GOOGLE.includes(n));
const adres = (naam) => `https://waakzaam.com/${naam === 'index.html' ? '' : naam.replace('.html', '')}`;
const veld = (html, naam) => html.match(new RegExp(`<meta (?:name|property)="${naam}" content="([^"]*)">`))?.[1];

test('elke pagina heeft een eigen titel, beschrijving, vast adres en deelvoorbeeld', () => {
  const titels = new Set();
  const beschrijvingen = new Set();
  for (const naam of paginas) {
    const html = lees(naam);
    const titel = html.match(/<title>(.*?)<\/title>/)[1];
    const beschrijving = veld(html, 'description');
    assert.ok(titel.length <= 60, `${naam}: titel te lang`);
    assert.ok(beschrijving?.length >= 70 && beschrijving.length <= 160, `${naam}: lengte beschrijving`);
    titels.add(titel);
    beschrijvingen.add(beschrijving);
    assert.ok(html.includes(`<link rel="canonical" href="${adres(naam)}">`), `${naam}: canonical`);
    assert.equal(veld(html, 'og:url'), adres(naam), naam);
    assert.equal(veld(html, 'og:title'), titel, naam);
    assert.equal(veld(html, 'og:description'), beschrijving, naam);
    assert.equal(veld(html, 'robots'), undefined, naam);
    const beeld = new URL(veld(html, 'og:image'));
    assert.ok(existsSync(new URL(`.${beeld.pathname}`, map)), `${naam}: afbeelding ontbreekt`);
  }
  assert.equal(titels.size, paginas.length);
  assert.equal(beschrijvingen.size, paginas.length);
});

test('de sitemap bevat precies de pagina’s die in Google mogen', () => {
  const adressen = [...lees('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(adressen.sort(), paginas.map(adres).sort());
  assert.match(lees('robots.txt'), /^Sitemap: https:\/\/waakzaam\.com\/sitemap\.xml$/m);
  for (const naam of NIET_IN_GOOGLE) assert.equal(veld(lees(naam), 'robots'), 'noindex', naam);
});

test('de gegevens voor Google zijn geldig en staan ook echt op de site', () => {
  const data = JSON.parse(lees('index.html').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const org = data['@graph'].find((d) => d['@type'] === 'Organization');
  assert.ok(existsSync(new URL(`.${new URL(org.logo).pathname}`, map)));
  assert.ok(lees('contact.html').includes(`mailto:${org.email}`));
  assert.ok(lees('contact.html').includes(`tel:${org.telephone}`));
});

test('http en www gaan in één stap naar https://waakzaam.com', async () => {
  const env = { PRODUCTIE_HOSTS: 'waakzaam.com', ASSETS: { fetch: async () => new Response('ok') } };
  for (const van of ['http://waakzaam.com', 'http://www.waakzaam.com', 'https://www.waakzaam.com']) {
    const res = await worker.fetch(new Request(`${van}/datalek?bron=folder`), env);
    assert.equal(res.status, 301, van);
    assert.equal(res.headers.get('Location'), 'https://waakzaam.com/datalek?bron=folder');
  }
  assert.equal((await worker.fetch(new Request('https://waakzaam.com/'), env)).status, 200);
  assert.equal((await worker.fetch(new Request('http://localhost:8787/'), env)).status, 200);
});
