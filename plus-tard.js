// plus-tard.js — fonctions qui ne servent pas à afficher l'accueil (carnet, amis, soirées, séjour…) : chargées juste après lui (déc. 2026).
// Avant, un premier visiteur attendait leur téléchargement (environ 110 Ko compressés) avant de voir la moindre sortie.
//  - l'ordre des fichiers est celui qu'ils avaient dans index.html, il est respecté ;
//  - lien d'invitation, de souvenir, vers une fiche, vers une page précise… : tout est chargé tout de suite, comme avant ;
//  - un toucher sur « Carnet » ou « Amis » pendant ces quelques instants n'est pas perdu : l'écran s'ouvre dès que son fichier est là.
// Pour tout annuler : remettre ces fichiers en <script defer src="…"> dans index.html (avant push-notifications.js) et retirer plus-tard.js.
(function () {
  "use strict";
  var FICHIERS = ["https://www.gstatic.com/firebasejs/10.7.1/firebase-storage-compat.js", "mes-chiffres.js", "halloween.js", "souvenirs.js", "carnet-note.js", "friends.js", "carnet-profile.js",
    "soirees.js", "propose-outing.js", "profile-photo.js", "recap.js", "guided-quest.js", "sejour.js", "creer-evenement.js"];
  var ECRANS = ["__renderSouvenirsScreen", "__renderFriendsScreen", "__renderPassportScreen", "__openAddSouvenirModal", "__wzOpenSoirees", "__wzSoireeStartCreate", "openSejour"];
  var parti = false, fini, pret = new Promise(function (ok) { fini = ok; });

  function charger() {
    if (parti) return; parti = true;
    var reste = FICHIERS.length, suivant = function () { if (!--reste) fini(); };   // un fichier en échec n'empêche pas les autres
    FICHIERS.forEach(function (f) {
      var s = document.createElement("script"); s.src = f; s.async = false;   // async = false : exécutés dans l'ordre
      s.onload = s.onerror = suivant; document.body.appendChild(s);
    });
  }
  window.__wzPlusTard = function () { charger(); return pret; };

  // en attendant : l'écran demandé s'ouvrira de lui-même (le vrai fichier remplace ces fonctions en arrivant)
  ECRANS.forEach(function (n) {
    if (window[n]) return;
    var attente = window[n] = function () {
      var a = arguments; charger();
      return pret.then(function () { if (window[n] !== attente) return window[n].apply(window, a); });
    };
  });

  // tout de suite si l'adresse demande autre chose que l'accueil d'une ville
  var direct = location.hash.length > 1;
  try { new URLSearchParams(location.search).forEach(function (v, k) { if (!/^(ville|page|utm_\w+|fbclid|gclid)$/.test(k) || (k === "page" && v !== "accueil")) direct = true; }); } catch (e) { direct = true; }
  try { if (localStorage.getItem("wz_pending_soiree")) direct = true; } catch (e) {}   // invitation à une soirée en attente
  if (direct) return void document.addEventListener("DOMContentLoaded", charger);
  // sinon dès que l'accueil est affiché, ou au premier toucher (12 s au plus)
  document.addEventListener("pointerdown", charger, { once: true, capture: true, passive: true });
  var essais = 0;
  (function voir() {
    if (!document.documentElement.classList.contains("wz-boot") || ++essais > 60) return void setTimeout(charger, 300);
    setTimeout(voir, 200);
  })();
})();
