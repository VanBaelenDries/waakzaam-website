// De kop met het menu staat in elke pagina apart. Deze test bewaakt dat ze overal gelijk blijft.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const map = new URL('../public/', import.meta.url);
const paginas = readdirSync(map).filter((naam) => naam.endsWith('.html'));

function kop(naam) {
  const html = readFileSync(new URL(naam, map), 'utf8');
  assert.ok(html.includes('src="/js/menu.js"'), `${naam}: menu.js ontbreekt`);
  return html.match(/<header class="kop">[\s\S]*?<\/header>/)[0]
    .replace(' aria-current="page"', '')
    // De startpagina springt binnen de pagina zelf.
    .replace('href="#top" aria-label="Waakzaam, naar boven"', 'href="/" aria-label="Waakzaam, naar de startpagina"')
    .replace('href="#wachtlijst"', 'href="/#wachtlijst"');
}

test('elke pagina heeft dezelfde kop met menuknop, wachtlijst en knop naar de gratis filmpjes', () => {
  const voorbeeld = kop('index.html');
  assert.match(voorbeeld, /class="menuknop"/);
  assert.match(voorbeeld, /class="knop" href="https:\/\/mijn\.waakzaam\.com\/"/);
  assert.match(voorbeeld, /<a class="alleen-uitklap" href="\/#wachtlijst">Wachtlijst<\/a>/);
  for (const naam of paginas) assert.equal(kop(naam), voorbeeld, naam);
});
