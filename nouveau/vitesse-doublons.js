/* Vitesse, suite : dedupe.js cherche les doublons entre SORTIES, mais recommençait tout (des secondes à Paris) dès que des lieux
   ou des bars s'ajoutaient à la liste. On ne lui montre plus que les sorties ; les lieux sont remis ensuite, dans le même ordre.
   dedupe.js n'est pas modifié. À charger JUSTE AVANT dedupe.js. Pour annuler : retirer sa ligne d'index.html. */
(function () {
  "use strict";
  if (typeof allEvents !== "function") return;
  var tout = allEvents, montre = null;
  function sortie(e) { return e && !e.isPlace; }
  allEvents = function () { return montre || tout.apply(this, arguments); }; // eslint-disable-line no-global-assign
  // dedupe.js s'est installé entre-temps au-dessus de la fonction précédente ; photo-verifiee.js ne s'installe qu'après (« load »)
  document.addEventListener("DOMContentLoaded", function () {
    var doublons = allEvents;
    allEvents = function () { // eslint-disable-line no-global-assign
      var L = tout.apply(this, arguments), S = L.filter(sortie), R;
      montre = S; try { R = doublons(); } finally { montre = null; }
      if (R.length === S.length) return L;
      var garde = new Set(R);
      return L.filter(function (e) { return !sortie(e) || garde.has(e); });
    };
  });
})();
