// Cloudflare Worker voor waakzaam.com.
// Statische pagina's komen uit /public. Deze code behandelt alleen /api/*.

import { controleer } from './validatie.js';
import { controleerContact } from './contact.js';
import { dagInBelgie, isBot, isPagina, nieuwBezoek, schoonLabel } from './bezoek.js';
import { telOp } from './teller.js';
import { DASHBOARD, dashboard } from './dashboard.js';
import { LEZEN, SCHRIJVEN, ontvangAdvertenties, widgetCijfers } from './cijfers.js';
import { gezondheid } from './gezond.js';
import { mailruimte } from './mails.js';

export { Teller } from './teller.js';

const OUD_ADRES = 'waakzaam-website.vanbaelen-dries.workers.dev';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

const SPAM_FOUT = 'We konden niet nagaan of je een mens bent. Probeer het opnieuw, of mail naar info@waakzaam.com.';
const REM_FOUT = 'Je hebt net al enkele keren verstuurd. Wacht een minuut en probeer het opnieuw.';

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

async function controleerTurnstile(token, ip, env, productie) {
  if (!env.TURNSTILE_SECRET) {
    // Testversies mogen zonder. Op de echte site weigeren we liever dan dat de deur ongemerkt openstaat.
    if (!productie) return true;
    console.error('Spamcontrole is niet ingesteld');
    return false;
  }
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

async function naarBrevo(inschrijving, lijstId, env, siteUrl) {
  const res = await fetch('https://api.brevo.com/v3/contacts/doubleOptinConfirmation', {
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
      attributes: {
        FIRSTNAME: inschrijving.voornaam,
        POSTCODE: inschrijving.postcode,
        VOOR_WIE: inschrijving.voorwie,
        KANALEN: inschrijving.kanalen.join(', '),
        FORMULE: inschrijving.formule,
        BRON: inschrijving.bron,
      },
    }),
  });
  // 201 = nieuw, 204 = bestond al. Beide zijn goed voor de bezoeker.
  if (res.status === 201 || res.status === 204) return true;
  const fout = await res.json().catch(() => null);
  // Geen persoonsgegevens loggen, alleen de status en de foutcode van Brevo.
  console.error('Brevo-fout', res.status, /^[a-z_]{1,40}$/i.test(fout?.code) ? fout.code : '');
  return false;
}

/** Rem per bezoeker en per e-mailadres, zodat niemand onze formulieren kan gebruiken om iemand mails te blijven sturen. */
async function teVaak(env, ip, email) {
  if (!env.FORMULIERREM) return false;
  const sleutels = [`ip:${ip || 'onbekend'}`, `mail:${email}`];
  const uitslagen = await Promise.all(sleutels.map((key) => env.FORMULIERREM.limit({ key }).catch(() => ({ success: true }))));
  return uitslagen.some((u) => !u.success);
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
  if (origin && origin !== url.origin) {
    return antwoord(403, { ok: false, fout: 'Niet toegestaan.' });
  }
  return null;
}

async function wachtlijst(request, env, ctx) {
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
  const productie = isProductie(url, env);
  if (await teVaak(env, ip, resultaat.inschrijving.email)) return antwoord(429, { ok: false, fout: REM_FOUT });
  if (!(await controleerTurnstile(invoer.turnstile, ip, env, productie))) {
    return antwoord(400, { ok: false, fout: SPAM_FOUT });
  }

  const telling = { dag: dagInBelgie(), soort: 'inschrijving', bron: resultaat.inschrijving.bron, pagina: '' };
  const lijstId = productie ? env.BREVO_LIJST_ID : env.BREVO_TEST_LIJST_ID;

  // Testmodus zonder testlijst: niets versturen, wel doen alsof het lukte.
  if (!productie && !lijstId) {
    telOp(env, ctx, telling);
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
  telOp(env, ctx, telling);
  return antwoord(200, { ok: true });
}

/** Eén stap van een bezoeker (public/js/stap.js). Enkel een teller per dag, zonder iets over de persoon. */
async function stap(request, env, ctx) {
  const url = new URL(request.url);
  const geweigerd = controleerVerzoek(request, url);
  if (geweigerd) return geweigerd;
  const x = await request.json().catch(() => null);
  if (!['bleef', 'klik', 'formulier', 'deel'].includes(x?.stap) || !isPagina(x.pagina)) return antwoord(400, { ok: false, fout: 'Onbekende stap.' });
  if (env.STAPREM && !(await env.STAPREM.limit({ key: request.headers.get('CF-Connecting-IP') || 'onbekend' }).catch(() => ({ success: true }))).success) return antwoord(429, { ok: false, fout: REM_FOUT });
  if (!isBot(request)) telOp(env, ctx, { dag: dagInBelgie(), stap: x.stap, bron: schoonLabel(x.bron) || 'onbekend', pagina: x.pagina }, '/stap');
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
  if (await teVaak(env, ip, resultaat.bericht.email)) return antwoord(429, { ok: false, fout: REM_FOUT });
  if (!(await controleerTurnstile(invoer.turnstile, ip, env, true))) {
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
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Een punt achter het adres (waakzaam.com.) is technisch hetzelfde adres: breng het terug tot de gewone vorm.
    if (url.hostname.endsWith('.')) {
      url.hostname = url.hostname.replace(/\.+$/, '');
      return Response.redirect(url.toString(), 301);
    }

    // www.waakzaam.com -> waakzaam.com (senioren typen vaak www).
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      if (isProductie(url, env)) url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    // Het oude testadres dat eerder gedeeld is: stuur door, zodat niemand zich in de testlijst inschrijft.
    if (url.hostname === OUD_ADRES) {
      return Response.redirect(`https://waakzaam.com${url.pathname}${url.search}`, 302);
    }

    const productie = isProductie(url, env);
    // http:// -> https://, zodat elke pagina één vast en beveiligd adres heeft.
    if (productie && url.protocol === 'http:') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    // Korte adressen voor drukwerk.
    const kort = url.pathname.toLowerCase().match(/^\/(folder|poster)\/?$/);
    if (kort) return Response.redirect(`${url.origin}/?bron=${kort[1]}`, 302);

    let response;
    if (url.pathname === '/api/wachtlijst') response = await wachtlijst(request, env, ctx);
    else if (url.pathname === '/api/stap') response = await stap(request, env, ctx);
    else if (url.pathname === '/api/contact') response = await contact(request, env);
    else if (url.pathname === '/api/gezond') response = antwoord(...await gezondheid(env, productie));
    else if (url.pathname === '/api/mails') response = antwoord(...await mailruimte(env, productie));
    else if (url.pathname.startsWith(LEZEN)) response = antwoord(...await widgetCijfers(request, env, productie));
    else if (url.pathname.startsWith(SCHRIJVEN)) response = antwoord(...await ontvangAdvertenties(request, env));
    else if (url.pathname.startsWith('/api/')) response = antwoord(404, { ok: false, fout: 'Niet gevonden.' });
    else if (url.pathname === DASHBOARD || url.pathname.startsWith(`${DASHBOARD}/`)) response = await dashboard(request, env, productie);
    else {
      response = await env.ASSETS.fetch(request);
      const bezoek = nieuwBezoek(request, response.status);
      if (bezoek) telOp(env, ctx, { dag: dagInBelgie(), soort: 'bezoek', ...bezoek });
    }
    return metHeaders(response, productie, url.pathname);
  },
};
