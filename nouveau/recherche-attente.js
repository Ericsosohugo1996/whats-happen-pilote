// recherche-attente.js — tient la place de nouveau/recherche.js (9 Ko), qui n'arrive qu'après l'accueil ou au premier toucher (plus-tard.js). Janvier 2027.
// D'ici là, une phrase tapée est cherchée mot à mot (free-search.js), puis relue dès que le vrai fichier est là : il remplace ces fonctions dans le même objet.
// Pour annuler : remettre "nouveau/recherche.js" à cette place dans lots.js et le retirer de plus-tard.js.
(function () {
  "use strict";
  if (window.WzRecherche) return;
  window.WzRecherche = {
    attente: true, garde: function () { return true; }, dire: function () { return ""; }, proches: null, sur: function () { return false; },
    lire: function (q) { if (window.__wzPlusTard) window.__wzPlusTard(); return { types: [], gratuit: false, p: null, ville: null, tape: String(q || "").trim().toLowerCase(), reste: "", mots: "", entier: "" }; }
  };
})();
