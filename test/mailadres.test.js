// Spamrobots lezen de broncode en oogsten alles met een @. Bezoekers zien het adres wel, dankzij mail.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const map = new URL('../public/', import.meta.url);
const lees = (naam) => readFileSync(new URL(naam, map), 'utf8');

test('nergens op de site staat een mailadres leesbaar in de code', () => {
  for (const naam of readdirSync(map, { recursive: true })) {
    if (!/\.(html|js|css|svg|xml|txt)$/.test(naam) || naam.startsWith('fonts')) continue;
    assert.doesNotMatch(lees(naam), /@waakzaam|&#(64|x40);|mailto:[a-z]/i, naam);
  }
});

test('elke pagina toont het adres en laadt mail.js, dat er een maillink van maakt', () => {
  for (const naam of readdirSync(map).filter((n) => n.endsWith('.html'))) {
    const html = lees(naam);
    assert.ok(html.includes('src="/js/mail.js"'), naam);
    const teksten = [...html.matchAll(/<a class="mailadres" href="\/contact">([^<]+)<\/a>/g)].map((m) => m[1]);
    assert.ok(teksten.length, naam);
    for (const tekst of teksten) {
      const link = { textContent: tekst, setAttribute(k, w) { this[k] = w; } };
      runInNewContext(lees('js/mail.js'), { document: { querySelectorAll: () => [link] } });
      assert.equal(link.textContent, 'info@waakzaam.com');
      assert.equal(link.href, 'mailto:info@waakzaam.com');
    }
  }
});
