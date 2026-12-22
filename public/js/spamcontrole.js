// Spamcontrole (Cloudflare Turnstile) voor de formulieren.
// Laadt pas als iemand het formulier begint in te vullen en blijft onzichtbaar,
// behalve als Cloudflare twijfelt: dan verschijnt een vakje om aan te vinken.
(function () {
  'use strict';

  // Openbare sleutel voor waakzaam.com. Op testversies gebruiken we de testsleutel van
  // Cloudflare die altijd het vakje toont, zodat je kan zien hoe dat eruitziet.
  var SLEUTEL = location.hostname === 'waakzaam.com'
    ? '0x4AAAAAAG8TInV-T-n9f-kz'
    : '3x00000000000000000000FF';
  var WACHTTIJD = 12000;

  window.maakSpamcontrole = function (form) {
    var vak = form.querySelector('.spamvak');
    var uitleg = form.querySelector('.spamuitleg');
    var token = '';
    var vraagtKlik = false;
    var mislukt = false;
    var widget = null;
    var gestart = false;
    var wachters = [];

    function meld() {
      wachters.splice(0).forEach(function (f) { f(); });
    }

    function vraagKlik(aan) {
      vraagtKlik = aan;
      uitleg.hidden = !aan;
      if (aan) meld();
    }

    function toon() {
      if (!window.turnstile) { mislukt = true; meld(); return; }
      widget = window.turnstile.render(vak, {
        sitekey: SLEUTEL,
        language: 'nl',
        size: 'flexible',
        appearance: 'interaction-only',
        'response-field': false,
        callback: function (t) { token = t; mislukt = false; vraagKlik(false); meld(); },
        'expired-callback': function () { token = ''; },
        'timeout-callback': function () { token = ''; },
        'error-callback': function () { token = ''; mislukt = true; vraagKlik(false); meld(); return true; },
        'unsupported-callback': function () { mislukt = true; meld(); },
        'before-interactive-callback': function () { vraagKlik(true); }
      });
    }

    function start() {
      if (gestart) return;
      gestart = true;
      var s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = toon;
      s.onerror = function () { mislukt = true; meld(); };
      document.head.appendChild(s);
    }

    form.addEventListener('focusin', start);
    form.addEventListener('pointerdown', start);

    return {
      /** Roept klaar(token) op, of klik() als de bezoeker eerst het vakje moet aanvinken. */
      vraag: function (klaar, klik) {
        start();
        var gedaan = false;
        function kijk() {
          if (gedaan) return;
          if (!token && !vraagtKlik && !mislukt) { wachters.push(kijk); return; }
          gedaan = true;
          if (!token && vraagtKlik) klik();
          else klaar(token); // zonder token beslist de server
        }
        kijk();
        setTimeout(function () {
          if (gedaan) return;
          mislukt = true;
          kijk();
        }, WACHTTIJD);
      },
      /** Een token werkt maar één keer: vraag een nieuw na een mislukte poging. */
      opnieuw: function () {
        token = '';
        vraagKlik(false);
        mislukt = widget === null;
        if (widget !== null) window.turnstile.reset(widget);
      }
    };
  };
})();
