// Onthoudt via welke weg iemand op de site kwam (folder, poster of advertentie), zonder cookies
// en zonder iets op het toestel te bewaren: de bron staat alleen in het webadres en gaat mee
// in de links naar onze eigen pagina's en naar de webapp op mijn.waakzaam.com. Ze wordt pas bewaard als iemand zich inschrijft.
//   /?bron=folder-hasselt                               -> folder-hasselt
//   /?utm_source=google&utm_campaign=x&utm_content=y    -> google/x/y
(function () {
  'use strict';

  var ZONE = 'https://mijn.waakzaam.com/';
  // Elke link houdt zijn eigen pagina, bijvoorbeeld les/pakje voor precies dat filmpje.
  var zonelinks = Array.prototype.map.call(document.querySelectorAll('a[href^="' + ZONE + '"]'), function (a) {
    return { a: a, pad: a.getAttribute('href').slice(ZONE.length) };
  });
  // In een testversie van de site gaan de knoppen naar de testversie van de webapp.
  if (/\.workers\.dev$/.test(location.hostname)) {
    ZONE = 'https://waakzaam-klantenzone-test.vanbaelen-dries.workers.dev/';
    zonelinks.forEach(function (l) { l.a.setAttribute('href', ZONE + l.pad); });
  }

  function schoon(waarde) {
    return (waarde || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  }

  var p = new URLSearchParams(location.search);
  var delen = p.get('bron')
    ? p.get('bron').split('/').slice(0, 3)
    : p.get('utm_source') ? [p.get('utm_source'), p.get('utm_campaign'), p.get('utm_content')] : [];
  var bron = delen.map(schoon).filter(Boolean).join('/');
  window.waakzaamBron = bron;
  if (!bron) return;

  document.querySelectorAll('a[href^="/"]').forEach(function (a) {
    var u = new URL(a.getAttribute('href'), location.origin);
    if (u.origin !== location.origin) return;
    a.setAttribute('href', u.pathname + '?bron=' + bron + u.hash);
  });
  zonelinks.forEach(function (l) { l.a.setAttribute('href', ZONE + l.pad + '?bron=' + bron); });
})();
