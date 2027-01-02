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
  var LEGERS = ["min/nouveau/recherche.js", "min/surprise-me.js", "min/itinerary-me.js", "min/welcome-tour.js", "min/app-passe.js", "min/arrival-explorer.js", "min/bars-publish.js", "min/bars-inscription.js", "min/decouvrir.js", "min/publier-evenement.js", "min/propose-city.js", "min/propose-place.js", "min/layover-mode.js", "min/connexion-creation.js", "min/show-password.js", "min/onboarding.js", "min/legal-links.js", "min/report-content.js", "min/signaler-photo.js", "min/delete-account.js", "min/route-modes.js"];
  // d'abord les écrans des grands boutons de l'accueil : « Surprends-moi », puis « Mon carnet », « Photo souvenir » et « Mes amis », qui ont besoin des comptes et de la base.
  // Ils arrivaient après tout le reste : 3 à 5 s d'attente au premier toucher sur un téléphone lent (01/01/2027).
  var PREMIERS = ["min/nouveau/surprise.js", FB + "app-compat.js", FB + "auth-compat.js", FB + "firestore-compat.js", FB + "storage-compat.js", "min/souvenirs.js", "min/carnet-note.js", "min/friends.js", "min/carnet-profile.js"];
  var SUITE = [CARTE + ".js", FB + "messaging-compat.js", "min/mes-chiffres.js", "min/halloween.js",
    "min/soirees.js", "min/propose-outing.js", "min/profile-photo.js", "min/recap.js", "min/guided-quest.js", "min/sejour.js", "min/push-notifications.js", "min/creer-evenement.js", "min/nouveau/agenda-tel.js"];
  var ECRANS = ["__renderSouvenirsScreen", "__renderFriendsScreen", "__renderPassportScreen", "__openAddSouvenirModal", "__wzOpenSoirees", "__wzSoireeStartCreate", "openSejour", "__layoverOpen", "__exploreOpen"];
  try { window.__wzDejaVenu = !!localStorage.getItem("wz_last_open_v1"); } catch (e) {}   // avant fast-open.js : pour la visite guidée (welcome-tour.js)
  var parti = false, fini, pret = new Promise(function (ok) { fini = ok; });
  var grands, premiersLa = new Promise(function (ok) { grands = ok; });   // les écrans des grands boutons sont là (souvenirs, amis, comptes) : « Photo souvenir » n'attend pas toute la suite (janvier 2027)

  function charger() {
    if (parti) return; parti = true;
    // l'habillage de la carte passe avant celui du site, qui le complète
    window.__wzFeuille(CARTE + ".css");   // index.html : sans empêcher Safari de dessiner
    var reste = PREMIERS.length + LEGERS.length + SUITE.length, la = 0, legers = false;
    function fait() { if (!--reste) fini(); }   // un fichier en échec n'empêche pas les autres
    function ajouter(f, apres, seul) {
      var s = document.createElement("script"); s.src = f; s.async = !!seul;   // async = false : exécutés dans l'ordre
      s.onload = s.onerror = function (e) {
        var bon = e.type === "load", m;
        if (bon && f === FB + "firestore-compat.js" && window.__wzFirebaseLa) window.__wzFirebaseLa();   // avant l'exécution du fichier suivant
        if (apres) apres();
        fait();
        if (bon && f === CARTE + ".js" && (m = document.getElementById("map-mock")) && !m.classList.contains("hidden")) try { renderDiscover(); } catch (x) {}   // carte ouverte entre-temps
      };
      document.body.appendChild(s);
    }
    // la suite part quand les premiers sont là : demandés ensemble, ils se partageaient le réseau et arrivaient tous tard
    PREMIERS.forEach(function (f) {
      ajouter(f, function () { if (++la < PREMIERS.length) return; grands(); if (!legers) { legers = true; LEGERS.forEach(function (x) { ajouter(x); }); } SUITE.forEach(function (x) { ajouter(x); }); });
    });
    // comptes et base injoignables : le reste du site n'attend pas (un par un, hors de la file des premiers, encore bloquée)
    setTimeout(function () { if (legers) return; legers = true; (function un(i) { if (i < LEGERS.length) ajouter(LEGERS[i], function () { un(i + 1); }, true); })(0); }, 6000);
  }
  window.__wzPlusTard = function () { charger(); return pret; };

  // en attendant : l'écran demandé s'ouvrira de lui-même (le vrai fichier remplace ces fonctions en arrivant)
  ECRANS.forEach(function (n) {
    if (window[n]) return;
    var attente = window[n] = function () {
      var a = arguments; charger();
      return premiersLa.then(function () { return window[n] === attente ? pret : 0; }).then(function () { if (window[n] !== attente) return window[n].apply(window, a); });
    };
  });

  // tout de suite si l'adresse demande autre chose que l'accueil d'une ville
  var direct = location.hash.length > 1, fiche = false;
  try { new URLSearchParams(location.search).forEach(function (v, k) { if (!/^(ville|page|utm_\w+|fbclid|gclid)$/.test(k) || (k === "page" && v !== "accueil")) direct = true; }); } catch (e) { direct = true; }
  try { if (localStorage.getItem("wz_pending_soiree")) direct = true; } catch (e) {}   // invitation à une soirée en attente
  // lien vers une sortie (Google, message d'un ami) : la fiche d'abord. Ces fichiers partageaient le réseau avec les sorties de la ville et la retardaient (janvier 2027)
  try { var lien = new URLSearchParams(location.search); fiche = direct && location.hash.length < 2 && !!lien.get("ev") && !!lien.get("v") && !Array.from(lien.keys()).some(function (k) { return !/^(ev|v|d|utm_\w+|fbclid|gclid)$/.test(k); }) && !localStorage.getItem("wz_pending_soiree"); } catch (e) {}
  if (fiche) {
    document.addEventListener("pointerdown", charger, { once: true, capture: true, passive: true });
    var tours = 0; return void (function voir() {
      var d = document.getElementById("view-detail"), i = d && d.querySelector("#detail-hero img"), vue = d && !d.classList.contains("hidden") && !document.documentElement.classList.contains("wz-boot");
      if ((vue && (!i || i.complete)) || ++tours > 60) return charger();   // fiche et photo affichées, 12 s au plus
      setTimeout(voir, 200);
    })();
  }
  if (direct) return void document.addEventListener("DOMContentLoaded", charger);
  // sinon dès que l'accueil est affiché, ou au premier toucher (18 s au plus)
  document.addEventListener("pointerdown", charger, { once: true, capture: true, passive: true });
  if (window.__wzTouche) return charger();   // déjà touché sur le premier écran écrit dans la page (nouveau/premier-ecran.js), avant que ce fichier soit là
  var essais = 0, affiche = 0;
  (function voir() {
    // l'accueil est affiché et les sorties de la ville sont arrivées (6 s au plus après l'affichage : visiteur qui n'a pas encore choisi de ville)
    var vu = !document.documentElement.classList.contains("wz-boot"); if (vu) affiche = affiche || Date.now();
    if ((vu && (window.__wzSortiesLa || document.body.classList.contains("wz-nocity") || Date.now() - affiche > 6000)) || ++essais > 90) return void setTimeout(charger, 400);
    setTimeout(voir, 200);
  })();
})();
