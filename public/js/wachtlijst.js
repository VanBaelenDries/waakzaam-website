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
      volgen: data.get('volgen') === 'ja',
      bron: window.waakzaamBron || '',
      website: String(data.get('website') || '')
    };

    knop.disabled = true;
    knop.textContent = 'Even geduld…';

    spam.vraag(function (token) {
      payload.turnstile = token;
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
