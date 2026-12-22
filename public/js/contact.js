// Contactformulier: verstuurt het bericht naar /api/contact.
(function () {
  'use strict';

  var form = document.getElementById('contact-form');
  if (!form) return;

  var foutBox = document.getElementById('ct-fout');
  var formBlok = document.getElementById('ct-formblok');
  var bedankt = document.getElementById('ct-bedankt');
  var knop = form.querySelector('button[type="submit"]');
  var knopTekst = knop ? knop.textContent : '';

  var spam = window.maakSpamcontrole(form);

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

    var payload = {
      naam: String(data.get('naam') || '').trim(),
      telefoon: String(data.get('telefoon') || '').trim(),
      email: String(data.get('email') || '').trim(),
      onderwerp: data.get('onderwerp') || '',
      bericht: String(data.get('bericht') || '').trim(),
      akkoord: !!data.get('akkoord'),
      website: String(data.get('website') || '')
    };
    if (!payload.naam) return toonFout('Vul je naam in.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      return toonFout('Vul een geldig e-mailadres in, bijvoorbeeld naam@voorbeeld.be.');
    }
    if (!payload.bericht) return toonFout('Schrijf je vraag in het berichtvak.');
    if (!payload.akkoord) return toonFout('Vink het vakje aan om akkoord te gaan met de privacyverklaring.');

    knop.disabled = true;
    knop.textContent = 'Even geduld…';

    spam.vraag(function (token) {
      payload.turnstile = token;
      fetch('/api/contact', {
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
          spam.opnieuw();
        })
        .then(function () {
          knop.disabled = false;
          knop.textContent = knopTekst;
        });
    }, function () {
      knop.disabled = false;
      knop.textContent = knopTekst;
      toonFout('Vink eerst het vakje boven de knop aan. Zo weten we dat je geen robot bent.');
    });
  });
})();
