// Menuknop op smalle schermen: klapt het hoofdmenu open en weer dicht.
// Op een breed scherm is de knop verborgen en staat het menu altijd open (zie site.css).
(function () {
  'use strict';
  var kop = document.querySelector('.kop');
  var knop = document.querySelector('.menuknop');
  var menu = document.getElementById('hoofdmenu');
  if (!kop || !knop || !menu) return;

  function zet(open) {
    kop.classList.toggle('menu-open', open);
    knop.setAttribute('aria-expanded', String(open));
    knop.querySelector('.tekst').textContent = open ? 'Sluiten' : 'Menu';
  }
  function isOpen() { return knop.getAttribute('aria-expanded') === 'true'; }

  knop.addEventListener('click', function () { zet(!isOpen()); });
  // Dicht na een keuze, een tik naast het menu of de Escape-toets.
  document.addEventListener('click', function (e) {
    if (isOpen() && !knop.contains(e.target) && (!menu.contains(e.target) || e.target.closest('a'))) zet(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen()) { zet(false); knop.focus(); }
  });
  // Ook dicht als je met de Tab-toets voorbij het menu gaat, of met de knop Vorige terugkomt.
  kop.addEventListener('focusout', function (e) {
    if (isOpen() && e.relatedTarget && !kop.contains(e.relatedTarget)) zet(false);
  });
  window.addEventListener('pageshow', function () { zet(false); });
})();
