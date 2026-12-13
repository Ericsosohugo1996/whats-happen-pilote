// ---- Photos vérifiées seulement (13 déc. 2026) ----
// Règle : une fiche (lieu, bar, événement) n'affiche une photo que si c'est vraiment SA photo.
// Sinon : une illustration dessinée par Whazup (crédit « Illustration Whazup »), jamais la vraie photo d'un autre endroit.
//
// Ce qui est retiré à l'affichage (les fichiers des robots, eux, ne sont PAS modifiés) :
//  1. les « photos d'illustration » ajoutées par les robots (photoGeneric) : un château d'Alsace pour un château
//     du Var, une halle de Cahors pour un marché de Ramatuelle… ;
//  2. les photos de banque d'images par catégorie (cocktail pour tous les bars, étal pour tous les marchés,
//     galerie couverte pour tous les lieux « À voir ») ;
//  3. pour les lieux : une même photo donnée à plusieurs lieux sans rapport (noms sans mot commun, ou à plus de 3 km).
// Ce qui est gardé, avec son crédit : les affiches des organisateurs, les photos DATAtourisme du lieu, et les
// photos Wikipédia/Wikimedia Commons trouvées par les robots à moins de 100 à 300 m du lieu ET avec le même nom.
//
// À placer AVANT data-loader.js dans index.html (les données sont corrigées dès leur arrivée).
// POUR ANNULER : retirer la ligne <script src="photo-verifiee.js"> dans index.html.
(function () {
  "use strict";
  if (window.__wzPhotoVerifiee) return;
  window.__wzPhotoVerifiee = true;

  var CREDIT = "Illustration Whazup (pas une photo du lieu)";
  var CAT_SCENE = { "Musique": "musique", "Concert": "musique", "Marché": "marche", "Brocante": "marche", "Festival": "festival",
    "Sport": "sport", "Expo": "expo", "Cinéma": "cinema", "Spectacles": "cinema", "Famille": "nature", "Nature": "nature" };
  // dessin de secours (maisons), si les dessins de app.js ne sont pas encore chargés
  var HOUSES = '<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">' +
    '<rect width="200" height="120" fill="#F3E7D6"/><rect y="88" width="200" height="32" fill="#E2CFB4"/>' +
    '<rect x="28" y="52" width="40" height="36" fill="#F8F1E6" stroke="#C9B28E"/><polygon points="24,54 48,34 72,54" fill="#D9805F"/>' +
    '<rect x="80" y="42" width="44" height="46" fill="#FBF5EC" stroke="#C9B28E"/><polygon points="76,44 102,22 128,44" fill="#C8674A"/>' +
    '<rect x="136" y="56" width="38" height="32" fill="#F8F1E6" stroke="#C9B28E"/><polygon points="132,58 155,40 178,58" fill="#D9805F"/>' +
    '<rect x="96" y="66" width="12" height="22" fill="#C9B28E"/><circle cx="170" cy="22" r="10" fill="#F2C869"/></svg>';

  var cache = {};
  function neutral(ev) {
    var key = (ev && (ev.scene || CAT_SCENE[ev.category])) || "village";
    if (cache[key]) return cache[key];
    var svg = HOUSES, real = false;
    try {
      if (typeof window.sceneSVG === "function") { svg = window.sceneSVG(key); real = true; }
    } catch (e) { svg = HOUSES; }
    svg = String(svg).replace(/'/g, '"');
    var uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    if (real) cache[key] = uri; // le dessin de secours n'est pas mémorisé : on prendra le vrai dessin dès qu'il existe
    return uri;
  }
  window.wzNeutralPhoto = neutral;

  // photos de banque d'images par catégorie (app.js : CATEGORY_PHOTOS ; home-v2.js : photos de Paris)
  function isStock(u) {
    u = String(u || "");
    if (/images\.pexels\.com\//i.test(u)) return true;
    if (/^\/?photo-paris-(louvre-reflet|grand-palais-jour|grand-palais-nuit|sainte-chapelle-jour|orsay-nuit|pont-neuf-nuit|bar)\.jpg/i.test(u)) return true;
    try { if (typeof CATEGORY_PHOTOS !== "undefined") for (var k in CATEGORY_PHOTOS) if (CATEGORY_PHOTOS[k] === u) return true; } catch (e) {}
    return false;
  }
  // dessins faits par Whazup (marchés de Noël) : ce sont déjà des illustrations, pas des photos d'un autre lieu
  function isOwnDrawing(u) { return /^\/?noel-marche-\d\.jpg$/i.test(String(u || "")); }

  function setNeutral(ev) {
    ev.photo = neutral(ev);
    ev.photoCredit = CREDIT;
    ev.photoGeneric = true;
    ev.photoNeutral = true;
    delete ev.photoVenue; delete ev.photoArtist; delete ev.photoDt; delete ev.photoOrganizer;
  }

  // une fiche : true si on a remplacé sa photo
  function checkOne(ev) {
    if (!ev || typeof ev !== "object" || ev.photoNeutral) return false;
    if (!ev.title && !ev.isPlace && !ev.isBar) return false;
    var u = ev.photo;
    if (!u || typeof u !== "string") { setNeutral(ev); return true; }
    if (/^data:/i.test(u) || /^blob:/i.test(u)) return false;            // photo mise par la personne elle-même
    if (isOwnDrawing(u)) return false;
    if (ev.photoGeneric || isStock(u) || ev.__wzDup) { delete ev.__wzDup; setNeutral(ev); return true; }
    return false;
  }

  // une liste : on repère d'abord les photos partagées par plusieurs LIEUX sans rapport entre eux
  // (« Château de Compiègne » et « Parc du Château de Compiègne » partagent « compiegne » : c'est le même endroit, on garde ;
  //  « Forum Constantin » et « Place des Lices » n'ont aucun mot en commun : ce n'est la photo d'aucun des deux, on retire)
  var COMMON = /^(chateau|musee|museum|jardin|jardins|parc|domaine|eglise|chapelle|cathedrale|basilique|visite|visites|atelier|famille|escape|maison|place|galerie|espace|centre|theatre|salle|tour|porte|moulin|villa|abbaye|plage|grand|grande|saint|sainte|notre|dame|ancien|ancienne|vieux|vieille|royal|royale|national|nationale|departemental|municipal|municipale|proche)$/;
  function fold(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function cityName(k) { try { return typeof CITIES !== "undefined" && CITIES[k] ? fold(CITIES[k].name) : ""; } catch (e) { return ""; } }
  function words(t) {
    return fold(t).split(/[^a-z0-9]+/)
      .filter(function (w) { return w.length >= 4 && !COMMON.test(w); });
  }
  function km(a, b) {
    var la1 = +a.lat, lo1 = +a.lng, la2 = +b.lat, lo2 = +b.lng;
    if (!isFinite(la1) || !isFinite(lo1) || !isFinite(la2) || !isFinite(lo2)) return 0;
    var r = Math.PI / 180, x = Math.sin((la2 - la1) * r / 2), y = Math.sin((lo2 - lo1) * r / 2);
    return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(la1 * r) * Math.cos(la2 * r) * y * y));
  }
  function checkList(list) {
    if (!Array.isArray(list)) return list;
    var byUrl = {};
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || !e.isPlace || !e.photo || typeof e.photo !== "string" || e.photoNeutral || e.photoGeneric) continue;
      (byUrl[e.photo] = byUrl[e.photo] || []).push(e);
    }
    for (var u in byUrl) {
      var es = byUrl[u]; if (es.length < 2) continue;
      var common = null, far = false;
      for (var k = 0; k < es.length; k++) {
        var w = words(es[k].title);
        common = common === null ? w : common.filter(function (x) { return w.indexOf(x) >= 0; });
        // même photo pour deux lieux à plus de 3 km l'un de l'autre (ex. « Arc de Triomphe » de Paris et de Montpellier)
        if (k > 0 && km(es[0], es[k]) > 3) far = true;
      }
      if (!(far || !common || !common.length)) continue;
      // la photo reste au lieu dont la ville figure dans le nom du fichier (« Paris_Arc_de_Triomphe.jpg » → Paris), si un seul correspond
      var file = fold(decodeURIComponent(String(u).split("?")[0].split("/").pop() || "").replace(/_/g, " "));
      var owners = es.filter(function (e) { var n = cityName(e.city); return n && file.indexOf(n) >= 0; });
      es.forEach(function (e) { if (!(owners.length === 1 && owners[0] === e)) e.__wzDup = true; });
    }
    for (var j = 0; j < list.length; j++) checkOne(list[j]);
    return list;
  }
  window.wzCheckPhotos = checkList;

  // 1) données téléchargées (fichiers par ville, gros fichiers de secours, séjour…) : corrigées dès leur arrivée
  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (origFetch) {
    var DATA_RE = /\/(data\/(events|places|bars)\/[^\/]+\.json|datatourisme-events\.json|datatourisme-places\.json|osm-bars\.json|osm-places\.json)$/;
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      var path = url;
      try { var U = new URL(url, location.href); path = U.origin === location.origin ? U.pathname : ""; } catch (e) {}
      var p = origFetch(input, init);
      if (!path || !DATA_RE.test(path)) return p;
      return p.then(function (r) {
        try {
          var j = r.json.bind(r);
          r.json = function () { return j().then(function (d) { try { checkList(d); } catch (e) {} return d; }); };
        } catch (e) {}
        return r;
      });
    };
  }

  // 2) lieux et événements écrits dans le code (lieux emblématiques, musées, bars…) : vérifiés à la lecture
  function wrapAll() {
    try {
      if (typeof allEvents !== "function" || allEvents.__wzPV) return;
      var orig = allEvents, lastLen = -1;
      var w = function () {
        var list = orig.apply(this, arguments);
        if (Array.isArray(list) && list.length !== lastLen) { lastLen = list.length; try { checkList(list); } catch (e) {} }
        return list;
      };
      w.__wzPV = true;
      allEvents = w; // eslint-disable-line no-global-assign
    } catch (e) {}
  }
  function arrays() {
    try {
      [typeof SEED_EVENTS !== "undefined" && SEED_EVENTS, typeof PLACE_EVENTS !== "undefined" && PLACE_EVENTS,
        typeof MARKET_EVENTS !== "undefined" && MARKET_EVENTS].forEach(function (a) { if (a) checkList(a); });
    } catch (e) {}
  }
  function install() { arrays(); wrapAll(); }
  if (document.readyState === "complete") setTimeout(install, 0);
  else window.addEventListener("load", function () { setTimeout(install, 0); setTimeout(wrapAll, 1500); setTimeout(wrapAll, 5000); });
})();
