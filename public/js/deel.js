// De korte test doorsturen vanaf de homepagina. Op een gsm opent het deelvenster van het toestel, anders kies je WhatsApp, mail of kopiëren.
// Geen knoppen of scripts van anderen: er gaat pas iets weg als de bezoeker zelf drukt.
(function () {
  'use strict';
  var knop = document.getElementById('deelknop'), keuze = document.getElementById('deelkeuze'), melding = document.getElementById('deelmelding'), test = document.getElementById('testknop');
  if (!knop || !test) return;
  // bron.js zorgde er al voor dat een testversie van de site naar de testversie van de webapp gaat.
  var link = new URL('/test?bron=gedeeld', test.href).href;
  var tekst = 'Hoe waakzaam ben jij? Vijf berichten, en jij kiest: vals of echt? Ze zijn moeilijk. Doe jij ook mee? Het is gratis en je hebt geen account nodig.';
  var alles = tekst + '\n' + link, gsm = navigator.share && window.matchMedia('(pointer: coarse)').matches;
  function klaar() { if (window.waakzaamTel) window.waakzaamTel('deel'); }
  function toon() { keuze.hidden = false; knop.setAttribute('aria-expanded', 'true'); }

  document.getElementById('deel-whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(alles);
  document.getElementById('deel-mail').href = 'mailto:?subject=' + encodeURIComponent('Hoe waakzaam ben jij?') + '&body=' + encodeURIComponent(alles);
  ['deel-whatsapp', 'deel-mail'].forEach(function (id) { document.getElementById(id).addEventListener('click', klaar); });
  document.getElementById('deel-kopie').addEventListener('click', function () {
    var mislukt = function () { melding.textContent = 'Kopieer deze link: ' + link; };
    if (!navigator.clipboard) return mislukt();
    navigator.clipboard.writeText(alles).then(function () { klaar(); melding.textContent = 'Gekopieerd. Plak het nu in een bericht of een mail.'; }, mislukt);
  });
  if (!gsm) knop.setAttribute('aria-expanded', 'false');
  knop.hidden = false;
  knop.addEventListener('click', function () {
    if (!gsm) return keuze.hidden ? toon() : (keuze.hidden = true, knop.setAttribute('aria-expanded', 'false'));
    navigator.share({ text: tekst, url: link }).then(klaar, function (e) { if (e.name !== 'AbortError') toon(); });
  });
})();
