// Kom je via een link als /#wachtlijst van een andere pagina, dan springt de browser al
// naar het blok voor lettertypes en opmaak geladen zijn. Daarna verschuift de pagina nog.
// Daarom springen we opnieuw zodra alles geladen is, zodat het blok precies bovenaan staat.
(function () {
  'use strict';
  if (!location.hash || location.hash.length < 2) return;
  var id = decodeURIComponent(location.hash.slice(1));
  var klaar = false;
  function spring() {
    var el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  // Stop met bijsturen zodra de bezoeker zelf scrolt.
  ['wheel', 'touchstart', 'keydown'].forEach(function (t) {
    window.addEventListener(t, function () { klaar = true; }, { once: true, passive: true });
  });
  function misschien() { if (!klaar) spring(); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(misschien);
  window.addEventListener('load', function () { misschien(); setTimeout(misschien, 300); });
})();
