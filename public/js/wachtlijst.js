// Wachtlijstformulier: verstuurt de inschrijving naar /api/wachtlijst.
(function () {
  'use strict';

  var form = document.getElementById('wachtlijst-form');
  if (!form) return;

  var foutBox = document.getElementById('wl-fout');
  var formBlok = document.getElementById('wl-formblok');
  var bedankt = document.getElementById('wl-bedankt');
  var knop = form.querySelector('button[type="submit"]');
  var knopTekst = knop ? knop.textContent : '';

  // Spambescherming (Cloudflare Turnstile) alleen laden als er een sitekey is ingesteld.
  var turnstileVak = document.getElementById('wl-turnstile');
  var siteKey = turnstileVak && turnstileVak.getAttribute('data-sitekey');
  if (siteKey) {
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = function () {
      if (window.turnstile) window.turnstile.render(turnstileVak, { sitekey: siteKey, language: 'nl' });
    };
    document.head.appendChild(s);
  }

  function toonFout(tekst) {
    foutBox.textContent = tekst;
    foutBox.hidden = false;
    foutBox.setAttribute('tabindex', '-1');
    foutBox.focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    foutBox.hidden = true;

    var data = new FormData(form);
    var email = String(data.get('email') || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toonFout('Vul een geldig e-mailadres in, bijvoorbeeld naam@voorbeeld.be.');
      return;
    }
    var postcode = String(data.get('postcode') || '').trim();
    if (postcode && !/^[0-9]{4}$/.test(postcode)) {
      toonFout('Een Belgische postcode heeft 4 cijfers, bijvoorbeeld 9000.');
      return;
    }
    if (!data.get('akkoord')) {
      toonFout('Vink het vakje aan om akkoord te gaan met de privacyverklaring.');
      return;
    }

    var payload = {
      voornaam: String(data.get('voornaam') || '').trim(),
      postcode: postcode,
      email: email,
      voorwie: data.get('voorwie') || '',
      kanalen: data.getAll('kanaal'),
      formule: data.get('formule') || '',
      akkoord: true,
      website: String(data.get('website') || ''),
      turnstile: String(data.get('cf-turnstile-response') || '')
    };

    knop.disabled = true;
    knop.textContent = 'Even geduld…';

    fetch('/api/wachtlijst', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (!res.ok || !body.ok) throw new Error(body.fout || 'onbekend');
        });
      })
      .then(function () {
        formBlok.hidden = true;
        bedankt.hidden = false;
        bedankt.focus();
      })
      .catch(function (err) {
        var msg = err && err.message && err.message !== 'onbekend' && err.message !== 'Failed to fetch'
          ? err.message
          : 'Er ging iets mis bij het versturen. Probeer het straks opnieuw.';
        toonFout(msg);
        if (window.turnstile && siteKey) window.turnstile.reset();
      })
      .then(function () {
        knop.disabled = false;
        knop.textContent = knopTekst;
      });
  });
})();
