// Toont ons mailadres en maakt er een gewone maillink van.
// In de HTML staat het adres bewust zonder @ ("info (apenstaart) waakzaam.com"), zodat eenvoudige
// robots het niet kunnen oogsten voor spam. Zonder JavaScript blijft die tekst leesbaar, met een link naar /contact.
(function () {
  'use strict';
  document.querySelectorAll('a.mailadres').forEach(function (a) {
    var adres = a.textContent.replace(/\s*\(apenstaart\)\s*/, String.fromCharCode(64));
    a.textContent = adres;
    a.setAttribute('href', 'mailto:' + adres);
  });
})();
