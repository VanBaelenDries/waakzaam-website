// Telt hoe ver bezoekers geraken: blijven ze even, drukken ze op de knop naar de filmpjes, beginnen ze aan de wachtlijst?
// Alleen een teller per dag. Geen cookies, niets bewaard op het toestel en geen kenmerk van de bezoeker.
(function () {
  'use strict';

  var ZONE = /^https:\/\/(mijn\.waakzaam\.com|waakzaam-klantenzone-test\.vanbaelen-dries\.workers\.dev)\//;
  var geteld = {};
  function tel(stap) {
    if (geteld[stap]) return;
    geteld[stap] = true;
    try {
      fetch('/api/stap', {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stap: stap, bron: window.waakzaamBron || '', pagina: location.pathname })
      }).catch(function () {});
    } catch (e) { /* tellen mag nooit iets stukmaken */ }
  }

  window.waakzaamTel = tel; // voor deel.js

  // Alleen op de pagina waar iemand binnenkomt, en alleen terwijl ze in beeld staat.
  var intern = document.referrer.indexOf(location.origin + '/') === 0;
  if (!intern) {
    var seconden = 0;
    var klok = setInterval(function () {
      if (document.visibilityState === 'visible') seconden += 1;
      if (seconden >= 10) { clearInterval(klok); tel('bleef'); }
    }, 1000);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && ZONE.test(a.href)) tel('klik');
  });

  var form = document.getElementById('wachtlijst-form');
  if (form) form.addEventListener('input', function () { tel('formulier'); });
})();
