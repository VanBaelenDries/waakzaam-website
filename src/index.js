// Cloudflare Worker voor waakzaam.com.
// Statische pagina's komen uit /public. Deze code behandelt alleen /api/*.

import { controleer } from './validatie.js';
import { controleerContact } from './contact.js';

const OUD_ADRES = 'waakzaam-website.vanbaelen-dries.workers.dev';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

const SPAM_FOUT = 'We konden niet nagaan of je een mens bent. Probeer het opnieuw, of mail naar info@waakzaam.com.';

function antwoord(status, body) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

/** Productie = het echte domein. Alles anders (testadressen, workers.dev) is testmodus. */
export function isProductie(url, env) {
  const hosts = String(env.PRODUCTIE_HOSTS || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return hosts.includes(url.hostname.toLowerCase());
}

async function controleerTurnstile(token, ip, env) {
  if (!env.TURNSTILE_SECRET) return true; // nog niet ingesteld
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const data = await res.json();
    if (data.success !== true) console.warn('Spamcontrole geweigerd', (data['error-codes'] || []).join(','));
    return data.success === true;
  } catch {
    console.error('Spamcontrole niet bereikbaar');
    return false;
  }
}

function vraagBevestiging(inschrijving, lijstId, env, siteUrl, extra) {
  return fetch('https://api.brevo.com/v3/contacts/doubleOptinConfirmation', {
    method: 'POST',
    headers: {
      'api-key': env.BREVO_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      email: inschrijving.email,
      includeListIds: [Number(lijstId)],
      templateId: Number(env.BREVO_DOI_TEMPLATE_ID),
      redirectionUrl: `${siteUrl}/bevestigd`,
      // De bevestigingsmail is geen nieuwsmail: daarin volgen we nooit iets.
      contactPixelTrackingConsent: false,
      attributes: {
        FIRSTNAME: inschrijving.voornaam,
        POSTCODE: inschrijving.postcode,
        VOOR_WIE: inschrijving.voorwie,
        KANALEN: inschrijving.kanalen.join(', '),
        FORMULE: inschrijving.formule,
        BRON: inschrijving.bron,
        ...extra,
      },
    }),
  });
}

async function naarBrevo(inschrijving, lijstId, env, siteUrl) {
  // Vast veld van Brevo; Brevo bewaart er zelf de datum bij. Het bestaat alleen als de instelling
  // "Per-contact pixel tracking consent" aanstaat.
  let res = await vraagBevestiging(inschrijving, lijstId, env, siteUrl, { _PIXEL_TRACKING_CONSENT: inschrijving.volgen });
  if (res.status === 400 || res.status === 422) {
    const fout = await res.clone().text().catch(() => '');
    if (/pixel/i.test(fout)) {
      // Een probleem met dit ene veld mag een inschrijving nooit tegenhouden. Zonder veld volgt Brevo niet.
      console.error('Brevo weigert het veld voor mails volgen', res.status);
      res = await vraagBevestiging(inschrijving, lijstId, env, siteUrl, {});
    }
  }
  // 201 = nieuw, 204 = bestond al. Beide zijn goed voor de bezoeker.
  if (res.status === 201 || res.status === 204) return true;
  const fout = await res.text().catch(() => '');
  // Geen persoonsgegevens loggen, alleen de status en de foutcode van Brevo.
  console.error('Brevo-fout', res.status, fout.slice(0, 200));
  return false;
}

/** Controleert methode, formaat, grootte en herkomst. Geeft een foutantwoord terug, of null als alles goed is. */
function controleerVerzoek(request, url) {
  if (request.method !== 'POST') {
    return antwoord(405, { ok: false, fout: 'Methode niet toegestaan.' });
  }
  const type = request.headers.get('Content-Type') || '';
  if (!type.includes('application/json')) {
    return antwoord(415, { ok: false, fout: 'Verkeerd formaat.' });
  }
  const lengte = Number(request.headers.get('Content-Length') || 0);
  if (lengte > 10_000) {
    return antwoord(413, { ok: false, fout: 'Te veel gegevens.' });
  }
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== url.host) {
    return antwoord(403, { ok: false, fout: 'Niet toegestaan.' });
  }
  return null;
}

async function wachtlijst(request, env) {
  const url = new URL(request.url);
  const geweigerd = controleerVerzoek(request, url);
  if (geweigerd) return geweigerd;

  let invoer;
  try {
    invoer = await request.json();
  } catch {
    return antwoord(400, { ok: false, fout: 'Ongeldige inschrijving.' });
  }

  const resultaat = controleer(invoer);
  if (!resultaat.ok) return antwoord(400, resultaat);
  if (resultaat.spam) return antwoord(200, { ok: true });

  const ip = request.headers.get('CF-Connecting-IP');
  if (!(await controleerTurnstile(invoer.turnstile, ip, env))) {
    return antwoord(400, { ok: false, fout: SPAM_FOUT });
  }

  const productie = isProductie(url, env);
  const lijstId = productie ? env.BREVO_LIJST_ID : env.BREVO_TEST_LIJST_ID;

  // Testmodus zonder testlijst: niets versturen, wel doen alsof het lukte.
  if (!productie && !lijstId) {
    return antwoord(200, { ok: true, testmodus: true });
  }
  if (!env.BREVO_API_KEY || !lijstId || !env.BREVO_DOI_TEMPLATE_ID) {
    console.error('Brevo is niet volledig ingesteld');
    return antwoord(503, { ok: false, fout: 'De wachtlijst is nog niet open. Probeer het later opnieuw.' });
  }

  const ok = await naarBrevo(resultaat.inschrijving, lijstId, env, url.origin);
  if (!ok) {
    return antwoord(502, { ok: false, fout: 'Er ging iets mis bij het versturen. Probeer het straks opnieuw.' });
  }
  return antwoord(200, { ok: true });
}

async function contact(request, env) {
  const url = new URL(request.url);
  const geweigerd = controleerVerzoek(request, url);
  if (geweigerd) return geweigerd;

  let invoer;
  try {
    invoer = await request.json();
  } catch {
    return antwoord(400, { ok: false, fout: 'Ongeldig bericht.' });
  }
  const resultaat = controleerContact(invoer);
  if (!resultaat.ok) return antwoord(400, resultaat);
  if (resultaat.spam) return antwoord(200, { ok: true });

  // Testversies versturen nooit een echte mail.
  if (!isProductie(url, env)) return antwoord(200, { ok: true, testmodus: true });

  const ip = request.headers.get('CF-Connecting-IP');
  if (!(await controleerTurnstile(invoer.turnstile, ip, env))) {
    return antwoord(400, { ok: false, fout: SPAM_FOUT });
  }
  if (!env.BREVO_API_KEY || !env.CONTACT_NAAR || !env.CONTACT_VAN) {
    console.error('Contactformulier is niet volledig ingesteld');
    return antwoord(503, { ok: false, fout: 'Versturen lukt nu niet. Mail ons gerust rechtstreeks.' });
  }

  const b = resultaat.bericht;
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Waakzaam website', email: env.CONTACT_VAN },
      to: [{ email: env.CONTACT_NAAR }],
      replyTo: { email: b.email, name: b.naam },
      subject: `Contactformulier: ${b.onderwerp}`,
      textContent: `Naam: ${b.naam}\nE-mail: ${b.email}\nTelefoon: ${b.telefoon || '-'}\nOnderwerp: ${b.onderwerp}\n\n${b.bericht}\n`,
    }),
  });
  if (!res.ok) {
    // Geen persoonsgegevens loggen, alleen de status.
    console.error('Brevo-fout (contact)', res.status);
    return antwoord(502, { ok: false, fout: 'Er ging iets mis bij het versturen. Probeer het straks opnieuw.' });
  }
  return antwoord(200, { ok: true });
}

const BEVEILIGINGSHEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' https://challenges.cloudflare.com",
    "frame-src https://challenges.cloudflare.com",
    "connect-src 'self'",
    "img-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join('; '),
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

function metHeaders(response, productie, pad = '') {
  const r = new Response(response.body, response);
  for (const [k, v] of Object.entries(BEVEILIGINGSHEADERS)) r.headers.set(k, v);
  // Testversies niet in Google laten verschijnen.
  if (!productie) r.headers.set('X-Robots-Tag', 'noindex, nofollow');
  // Lettertypes veranderen nooit: de browser mag ze een jaar bewaren. Zo staat bij elke
  // nieuwe pagina meteen het juiste lettertype, zonder flits van een ander lettertype.
  if (r.ok && /^\/fonts\/[\w-]+\.woff2$/.test(pad)) {
    r.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (r.ok && pad === '/fonts/fonts.css') {
    r.headers.set('Cache-Control', 'public, max-age=86400');
  }
  return r;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // www.waakzaam.com -> waakzaam.com (senioren typen vaak www).
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }

    // Het oude testadres dat eerder gedeeld is: stuur door, zodat niemand zich in de testlijst inschrijft.
    if (url.hostname === OUD_ADRES) {
      return Response.redirect(`https://waakzaam.com${url.pathname}${url.search}`, 302);
    }

    const productie = isProductie(url, env);
    let response;
    if (url.pathname === '/api/wachtlijst') response = await wachtlijst(request, env);
    else if (url.pathname === '/api/contact') response = await contact(request, env);
    else if (url.pathname.startsWith('/api/')) response = antwoord(404, { ok: false, fout: 'Niet gevonden.' });
    else response = await env.ASSETS.fetch(request);
    return metHeaders(response, productie, url.pathname);
  },
};
