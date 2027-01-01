// plus-tard.js — ce qui ne sert pas à afficher l'accueil (les comptes et la base, la carte, le carnet, les amis, les soirées, le séjour, les notifications…) : chargées juste après lui (déc. 2026).
// Avant, un premier visiteur attendait leur téléchargement (environ 310 Ko compressés) avant de voir la moindre sortie.
//  - l'ordre des fichiers est celui qu'ils avaient dans index.html, il est respecté ;
//  - lien d'invitation, de souvenir, vers une fiche, vers une page précise… : tout est chargé tout de suite, comme avant ;
//  - un toucher sur « Carnet » ou « Amis » pendant ces quelques instants n'est pas perdu : l'écran s'ouvre dès que son fichier est là.
// Pour tout annuler : remettre ces fichiers en <script defer src="…"> dans index.html (avant push-notifications.js) et retirer plus-tard.js.
(function () {
  "use strict";
  var CARTE = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min", FB = "https://www.gstatic.com/firebasejs/10.7.1/firebase-";
  // retirés du départ de l'accueil (26 déc. 2026) : fenêtres et liens qu'on n'ouvre qu'en touchant quelque chose. « app-passe.js » : sorties saisies à la main déjà passées (voir alleger.js)
  // janvier 2027 : la lecture des phrases de la recherche (remplacée en attendant par recherche-attente.js), l'ancien panneau de surprise, l'itinéraire, la visite guidée
  var LEGERS = ["min/nouveau/recherche.js", "min/surprise-me.js", "min/itinerary-me.js", "min/welcome-tour.js", "min/app-passe.js", "min/whazupeurs.js", "min/arrival-explorer.js", "min/bars-publish.js", "min/bars-inscription.js", "min/decouvrir.js", "min/publier-evenement.js", "min/propose-city.js", "min/propose-place.js", "min/layover-mode.js", "min/connexion-creation.js", "min/show-password.js", "min/onboarding.js", "min/legal-links.js", "min/report-content.js", "min/signaler-photo.js", "min/delete-account.js", "min/route-modes.js", "min/nouveau/surprise.js"];
  var FICHIERS = LEGERS.concat([FB + "app-compat.js", FB + "auth-compat.js", FB + "firestore-compat.js", CARTE + ".js", FB + "storage-compat.js", FB + "messaging-compat.js", "min/mes-chiffres.js", "min/halloween.js", "min/souvenirs.js", "min/carnet-note.js", "min/friends.js", "min/carnet-profile.js",
    "min/soirees.js", "min/propose-outing.js", "min/profile-photo.js", "min/recap.js", "min/guided-quest.js", "min/sejour.js", "min/push-notifications.js", "min/creer-evenement.js", "min/nouveau/agenda-tel.js"]);
  var ECRANS = ["__renderSouvenirsScreen", "__renderFriendsScreen", "__renderPassportScreen", "__openAddSouvenirModal", "__wzOpenSoirees", "__wzSoireeStartCreate", "openSejour", "__layoverOpen", "__wzWhazupeurs", "__exploreOpen"];
  try { window.__wzDejaVenu = !!localStorage.getItem("wz_last_open_v1"); } catch (e) {}   // avant fast-open.js : pour la visite guidée (welcome-tour.js)
  var parti = false, fini, pret = new Promise(function (ok) { fini = ok; });

  function charger() {
    if (parti) return; parti = true;
    // l'habillage de la carte passe avant celui du site, qui le complète
    window.__wzFeuille(CARTE + ".css");   // index.html : sans empêcher Safari de dessiner
    var reste = FICHIERS.length, suivant = function () { if (!--reste) fini(); };   // un fichier en échec n'empêche pas les autres
    FICHIERS.forEach(function (f) {
      var s = document.createElement("script"); s.src = f; s.async = false;   // async = false : exécutés dans l'ordre
      s.onload = s.onerror = suivant;
      if (f === FB + "firestore-compat.js") s.onload = function () { if (window.__wzFirebaseLa) window.__wzFirebaseLa(); suivant(); };   // avant l'exécution du fichier suivant
      if (f === CARTE + ".js") s.onload = function () { suivant(); var m = document.getElementById("map-mock"); if (m && !m.classList.contains("hidden")) try { renderDiscover(); } catch (e) {} };   // carte ouverte entre-temps
      document.body.appendChild(s);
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
  // sinon dès que l'accueil est affiché, ou au premier toucher (18 s au plus)
  document.addEventListener("pointerdown", charger, { once: true, capture: true, passive: true });
  var essais = 0, affiche = 0;
  (function voir() {
    // l'accueil est affiché et les sorties de la ville sont arrivées (6 s au plus après l'affichage : visiteur qui n'a pas encore choisi de ville)
    var vu = !document.documentElement.classList.contains("wz-boot"); if (vu) affiche = affiche || Date.now();
    if ((vu && (window.__wzSortiesLa || document.body.classList.contains("wz-nocity") || Date.now() - affiche > 6000)) || ++essais > 90) return void setTimeout(charger, 400);
    setTimeout(voir, 200);
  })();
})();
