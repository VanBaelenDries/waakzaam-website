import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const env = { PRODUCTIE_HOSTS: 'waakzaam.com', BREVO_API_KEY: 'x', BREVO_LIJST_ID: '3', BREVO_DOI_TEMPLATE_ID: '1' };

/** Schrijft in met een nagebootste Brevo en geeft de status en alle verzoeken aan Brevo terug. */
async function schrijfIn(velden, brevo = () => new Response('{}', { status: 201 })) {
  const echt = globalThis.fetch;
  const verzoeken = [];
  globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); verzoeken.push(b); return brevo(b); };
  try {
    const res = await worker.fetch(new Request('https://waakzaam.com/api/wachtlijst', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'jan@voorbeeld.be', akkoord: true, ...velden }),
    }), env);
    return { status: res.status, verzoeken };
  } finally { globalThis.fetch = echt; }
}

test('alleen een echt aangevinkt vakje geeft toestemming om mails te volgen', async () => {
  for (const [volgen, verwacht] of [[true, true], [false, false], [undefined, false], ['ja', false], [1, false]]) {
    const { status, verzoeken } = await schrijfIn({ volgen });
    assert.equal(status, 200);
    assert.equal(verzoeken[0].attributes._PIXEL_TRACKING_CONSENT, verwacht);
  }
});

test('de bevestigingsmail zelf wordt nooit gevolgd', async () => {
  const { verzoeken } = await schrijfIn({ volgen: true });
  assert.equal(verzoeken[0].contactPixelTrackingConsent, false);
});

test('weigert Brevo het toestemmingsveld, dan gaat de inschrijving toch door zonder dat veld', async () => {
  const { status, verzoeken } = await schrijfIn({ volgen: true }, (b) => ('_PIXEL_TRACKING_CONSENT' in b.attributes
    ? new Response('{"message":"_PIXEL_TRACKING_CONSENT is invalid"}', { status: 400 })
    : new Response('{}', { status: 201 })));
  assert.equal(status, 200);
  assert.equal(verzoeken.length, 2);
  assert.ok(!('_PIXEL_TRACKING_CONSENT' in verzoeken[1].attributes));
});

test('een andere fout van Brevo wordt niet opnieuw geprobeerd', async () => {
  const { status, verzoeken } = await schrijfIn({}, () => new Response('{"message":"iets anders"}', { status: 400 }));
  assert.equal(status, 502);
  assert.equal(verzoeken.length, 1);
});
