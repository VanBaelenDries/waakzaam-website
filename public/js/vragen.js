// Zoekveld op de pagina Vragen: toont alleen de vragen waarin alle getypte woorden voorkomen.
(function () {
  'use strict';

  var veld = document.getElementById('zoekvraag');
  if (!veld) return;
  var groepen = Array.prototype.slice.call(document.querySelectorAll('.vragen section'));
  var geen = document.getElementById('geen-vraag');

  // Hoofdletters en accenten tellen niet mee: "domiciliering" vindt ook "domiciliëring".
  function kaal(tekst) {
    return tekst.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  veld.addEventListener('input', function () {
    var woorden = kaal(veld.value).split(/\s+/).filter(Boolean);
    var totaal = 0;
    groepen.forEach(function (groep) {
      var zichtbaar = 0;
      groep.querySelectorAll('details').forEach(function (vraag) {
        var tekst = kaal(vraag.textContent);
        var past = woorden.every(function (w) { return tekst.indexOf(w) !== -1; });
        vraag.hidden = !past;
        if (past) zichtbaar += 1;
      });
      groep.hidden = zichtbaar === 0;
      totaal += zichtbaar;
    });
    geen.hidden = totaal > 0;
  });
})();
