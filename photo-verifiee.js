// ---- Photos : vraies photos vérifiées d'abord, jamais la photo d'un autre lieu touristique (13 déc. 2026) ----
// Ordre, pour chaque fiche (les fichiers des autres robots ne sont PAS modifiés : tout se fait à l'affichage) :
//  1. photo VÉRIFIÉE trouvée par le robot « Photos vérifiées » (data/photos-verifiees/<ville>.json) : affichée avec
//     son auteur, sa licence et sa source ;
//  2. LIEUX TOURISTIQUES (monuments, châteaux, églises, musées, places, plages, jardins, sites naturels…) : leur photo
//     est gardée seulement si c'est la leur (affiche, DATAtourisme, Wikipédia/Commons proche et au même nom).
//     Jamais une photo d'illustration, de banque d'images, ni une photo partagée avec un autre lieu sans rapport :
//     à la place, un DESSIN Whazup (plusieurs variantes par type de lieu, toujours le même pour un lieu donné) ;
//  3. BARS, RESTAURANTS, MARCHÉS, BROCANTES et événements : une photo d'ambiance de la bonne catégorie est permise,
//     avec la mention bien visible « Photo d'illustration, pas le lieu ». Une photo d'un vrai monument d'ailleurs
//     (château, église, musée…) n'est jamais utilisée comme ambiance : dessin à la place.
//  4. ÉVÉNEMENTS qui n'auraient qu'un dessin : la vraie photo de leur COMMUNE quand on l'a (photos-communes/<ville>.json,
//     Wikimedia Commons, regardées une par une), avec la mention « Photo : <commune> ». Ce n'est ni l'affiche ni la salle :
//     la fiche garde donc photoGeneric (elle ne passe devant aucune sortie qui a sa propre photo).
// À placer AVANT data-loader.js, après photo-regles.js et dessins-whazup.js.
// POUR ANNULER : retirer la ligne <script src="photo-verifiee.js"> dans index.html.
(function () {
  "use strict";
  if (window.__wzPhotoVerifiee) return;
  window.__wzPhotoVerifiee = true;
  var R = window.WzPhotoRegles;
  if (!R) return;

  var CREDIT_DESSIN = "Illustration Whazup (pas une photo du lieu)";
  var MENTION = "Photo d'illustration, pas le lieu";
  // catégories qui peuvent recevoir la photo d'ambiance de app.js (CATEGORY_PHOTOS) quand elles n'ont rien
  var AMB_CATS = { "Bar": 1, "Marché": 1, "Brocante": 1, "Musique": 1, "Festival": 1, "Sport": 1, "Soirée": 1 };
  var AMB = new Set();          // adresses des photos d'ambiance affichées (pour poser la mention dessus)

  function dessin(ev) {
    try { if (typeof window.WzDessin === "function") return window.WzDessin(ev); } catch (e) {}
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="120" fill="#F3E7D6"/></svg>');
  }
  window.wzNeutralPhoto = dessin;

  function stockUrls() {
    var s = {};
    try { if (typeof CATEGORY_PHOTOS !== "undefined") for (var k in CATEGORY_PHOTOS) s[CATEGORY_PHOTOS[k]] = k; } catch (e) {}
    return s;
  }
  function isStock(u) {
    u = String(u || "");
    if (/images\.pexels\.com\//i.test(u)) return true;
    if (/^\/?photo-paris-(louvre-reflet|grand-palais-jour|grand-palais-nuit|sainte-chapelle-jour|orsay-nuit|pont-neuf-nuit|bar)\.jpg/i.test(u)) return true;
    return !!stockUrls()[u];
  }
  function isOwnDrawing(u) { return /^\/?noel-marche-\d\.jpg$/i.test(String(u || "")); }

  // ---- photos d'illustration des robots : à quel groupe appartiennent-elles ? (type-photos.json) ----
  // ---- déc. 2026 : tout ce qui sert à une ville, en un seul petit fichier (photos-pretes.js) ; absent : null, et on lit les cinq listes comme avant ----
  var pretP = {};
  function prete(city, f) {
    if (!city) return Promise.resolve(null);
    return pretP[city] || (pretP[city] = (window.__wzTete && window.__wzTete.ville === city || city === "paris" && window.__wzParisTete ? new Promise(window.__wzApresPhoto) : Promise.resolve()).then(function () { return f("/data/photos-pretes/" + encodeURIComponent(city) + ".json"); }).then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; }).then(function (d) { return d && d.v && d.g ? d : null; }));
  }
  window.__wzPhotosPretes = function (city) { return origFetch ? prete(city, origFetch) : Promise.resolve(null); };   // photo-du-lieu.js
  function groupes(city, f) {   // les groupes des photos d'illustration de cette ville
    return prete(city, f).then(function (d) {
      if (!d) return loadPools(f);
      POOL = POOL || {}; Object.keys(d.g).forEach(function (k) { d.g[k].forEach(function (u) { POOL[u] = k; }); });
    });
  }
  var POOL = null, poolP = null;
  function loadPools(f) {
    if (poolP) return poolP;
    poolP = f("/type-photos.json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (d) {
      POOL = POOL || {};
      Object.keys(d || {}).forEach(function (k) { if (Array.isArray(d[k])) d[k].forEach(function (x) { if (x && x.u) POOL[x.u] = k; }); });
      return POOL;
    });
    return poolP;
  }

  // ---- photos vérifiées par le robot, ville par ville ----
  var VER = {}, verP = {};
  function loadVer(city, f) {
    if (!city) return Promise.resolve();
    if (verP[city]) return verP[city];
    // CONTRÔLE HUMAIN (14 déc. 2026) : une photo trouvée par le robot ne s'affiche que si elle a été contrôlée à l'œil
    // (photos-controlees/<ville>.json : { valide: { id: fichier } }) ; sinon le lieu garde son dessin Whazup.
    // __wzListes : ces deux listes servent aussi à photo-du-lieu.js, une seule demande pour les deux (72 Ko de moins à Paris)
    var L = window.__wzListes = window.__wzListes || {};
    var get = function (u) { return L[u] || (L[u] = f(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })); };
    verP[city] = prete(city, f).then(function (d) {
      if (d) { VER[city] = d.v; return; }
      return Promise.all([get("/data/photos-verifiees/" + encodeURIComponent(city) + ".json"), get("/photos-controlees/" + encodeURIComponent(city) + ".json")]).then(function (x) {
        var items = (x[0] && x[0].items) || {}, ok = (x[1] && x[1].valide) || {}, out = {};
        Object.keys(items).forEach(function (id) { var v = items[id]; if (v && v.u && v.file && ok[id] === v.file) out[id] = v; });
        VER[city] = out;
      });
    });
    return verP[city];
  }
  // ---- lieux essentiels (plages, places, ports, parcs, sites naturels…) collectés par le même robot ----
  var ESS = {}, essP = {};
  function loadEss(city, f) {
    if (!city) return Promise.resolve();
    if (essP[city]) return essP[city];
    essP[city] = f("/data/lieux-essentiels/" + encodeURIComponent(city) + ".json").then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; }).then(function (d) { ESS[city] = Array.isArray(d) ? d.filter(function (p) { return p && p.id && p.title; }) : []; });
    return essP[city];
  }
  // noms simplifiés gardés en mémoire : addEss repasse sur toutes les sorties à chaque lecture de la liste (plusieurs fois par geste)
  var PLIS = new Map(), MOTS = new Map();
  function garde(m, t, f) { t = String(t || ""); var v = m.get(t); if (v === undefined) { if (m.size > 30000) m.clear(); v = f(t); m.set(t, v); } return v; }
  function pli(t) { return garde(PLIS, t, R.fold); }
  function mots(t) { return garde(MOTS, t, function (x) { return R.words(x, ""); }); }
  // Appelée à chaque remise à neuf de la liste (11 500 sorties et lieux à Paris) : on cherche seulement les quelques noms et numéros
  // des lieux essentiels, au lieu de ranger toute la liste ; les comparaisons de lieux sont gardées tant que les lieux sont les mêmes.
  var VOULUS = {}, DERNIER = null;
  // Ouvrir une fiche relit la liste entière plusieurs fois : tant que ce sont les mêmes sorties et les mêmes lieux essentiels,
  // les ajouts sont les mêmes (Paris, téléphone lent : les trois quarts de l'attente au toucher, 28/12)
  function pareil(d, list, cles) {
    if (!d || d.list.length !== list.length || d.cles.length !== cles.length) return false;
    for (var k = 0; k < cles.length; k++) if (d.arrs[k] !== ESS[cles[k]] || d.nb[k] !== (ESS[cles[k]] || []).length || d.cles[k] !== cles[k]) return false;
    for (var i = 0; i < list.length; i++) if (d.list[i] !== list[i]) return false;
    return true;
  }
  function addEss(list) {
    var cles = Object.keys(ESS);
    if (!pareil(DERNIER, list, cles)) DERNIER = { list: list.slice(), cles: cles, arrs: cles.map(function (c) { return ESS[c]; }), nb: cles.map(function (c) { return (ESS[c] || []).length; }), add: aAjouter(list) };
    return DERNIER.add.length ? list.concat(DERNIER.add) : list;
  }
  function aAjouter(list) {
    var add = [];
    Object.keys(ESS).forEach(function (c) {
      var arr = ESS[c]; if (!arr || !arr.length) return;
      var v = VOULUS[c];
      if (!v || v.arr !== arr || v.n !== arr.length) v = VOULUS[c] = { arr: arr, n: arr.length, ids: new Set(arr.map(function (p) { return p.id; })), noms: new Set(arr.map(function (p) { return pli(p.title); })), near: [], meme: new Map() };
      var ids = new Set(), noms = new Set(), near = [];
      for (var i = 0; i < list.length; i++) {
        var e = list[i]; if (!e) continue;
        if (v.ids.has(e.id)) ids.add(e.id);
        if (e.city === c) { var t = pli(e.title); if (v.noms.has(t)) noms.add(t); if (e.isPlace) near.push(e); }
      }
      if (near.length !== v.near.length || near.some(function (e, i) { return e !== v.near[i]; })) { v.near = near; v.meme = new Map(); }
      arr.forEach(function (p) {
        if (ids.has(p.id) || noms.has(pli(p.title))) return;
        var m = v.meme.get(p); if (m === undefined) { m = !!memeLieu(p, near); v.meme.set(p, m); }
        if (!m) add.push(p);
      });
    });
    return add;
  }
  function verified(ev) {
    var m = ev && VER[ev.city]; if (!m) return null;
    var v = m[ev.id]; return v && v.u ? v : null;
  }
  function creditOf(v) {
    var s = [v.auteur, v.licence].filter(Boolean).join(", ");
    var src = /mapillary/i.test(v.how || "") ? "Mapillary" : /datatourisme/i.test(v.how || "") ? "DATAtourisme" : /^idf:/.test(v.file || "") ? "Région Île-de-France" : "Wikimedia Commons";
    return "Photo : " + (s ? s + " · " : "") + src;
  }

  // ---- photo de la commune, pour les événements sans photo ----
  var COM = {}, comP = {}, COM_URL = {};
  function loadCom(city, f) {
    if (!city) return Promise.resolve();
    if (!comP[city]) comP[city] = prete(city, f).then(function (d) { return d ? d.c : f("/photos-communes/" + encodeURIComponent(city) + ".json").then(function (r) { return r.ok ? r.json() : {}; }); })
      .catch(function () { return {}; }).then(function (d) { COM[city] = d || {}; });
    return comP[city];
  }
  window.__wzMentionPhoto = function (u, texte) { COM_URL[u] = texte; };   // photo-du-lieu.js : « Quartier : place du Forum »
  function cleCommune(place) {
    return R.fold(String(place || "").replace(/,\s*France\s*$/i, "").split(",").pop()).replace(/^.*\b\d{5}\b/, "").replace(/\bcedex\b.*$/, "").replace(/\d+(er|e|eme)? arr.*$/, "").replace(/œ/g, "oe")
      .replace(/\bst\b/g, "saint").replace(/\bste\b/g, "sainte").replace(/[^a-z0-9]+/g, " ").trim().replace(/^(le|la|les|l) /, "");
  }
  function setCommune(ev) {
    var m = ev && !ev.isPlace && COM[ev.city], c = m && m[cleCommune(ev.place)];
    if (!c || !(km(ev, { lat: c.lat, lng: c.lng }) < 12) || !+ev.lat) return false;   // même nom et tout près : jamais une commune homonyme
    ev.photo = c.u; ev.photoCredit = "Photo de la commune (" + c.n + "), pas de l'événement · " + [c.a, c.l].filter(Boolean).join(", ") + " · Wikimedia Commons";
    ev.photoPage = c.p || ""; ev.photoGeneric = true; ev.photoCommune = true;
    delete ev.photoNeutral; delete ev.photoAmbiance; delete ev.photoVenue; delete ev.photoArtist; delete ev.photoDt; delete ev.photoOrganizer;
    COM_URL[c.u] = "Photo : " + c.n;
    return true;
  }

  function setDessin(ev) {
    ev.photo = dessin(ev); ev.photoCredit = CREDIT_DESSIN;
    ev.photoGeneric = true; ev.photoNeutral = true; delete ev.photoAmbiance;
    delete ev.photoVenue; delete ev.photoArtist; delete ev.photoDt; delete ev.photoOrganizer;
  }
  // marché, brocante, festival, exposition… sans photo : la vraie photo de SA commune plutôt que la halle d'une autre ville (27/12/2026).
  // Un concert rock, un réveillon ou un bar gardent l'image de leur ambiance ; un loto, une randonnée ou un concert d'église, non (R.ambianceJuste). Dans la ville de la page elle-même aussi :
  // sinon tous ses marchés montreraient la même photo.
  function communeDabord(ev) {
    if (ev.category === "Bar" || ev.isPlace || R.isBarOrResto(ev) || (/^(Musique|Soirée)$/.test(ev.category) && R.ambianceJuste(ev))) return false;
    if (cleCommune(ev.place).replace(/ /g, "").replace(/^sainte?(?=.)/, "st") === String(ev.city || "").replace(/^sainte?(?=.)/, "st")) return false;
    return setCommune(ev);
  }
  function setAmbiance(ev, u, credit) {
    var c = String(credit || "").replace(/^Illustration\s*·\s*/i, "");
    ev.photo = u; ev.photoCredit = MENTION + (c && !/Whazup/i.test(c) ? " · " + c : "");
    ev.photoGeneric = true; ev.photoAmbiance = true; delete ev.photoNeutral;
    delete ev.photoVenue; delete ev.photoArtist; delete ev.photoDt; delete ev.photoOrganizer;
    AMB.add(u);
  }

  function checkOne(ev) {
    if (!ev || typeof ev !== "object") return;
    if (!ev.title && !ev.isPlace && !ev.isBar) return;
    // 1. photo vérifiée par le robot (même si la fiche a déjà été traitée : elle arrive parfois après)
    var v = verified(ev);
    if (v && ev.photo !== v.u) {
      ev.photo = v.u; ev.photoCredit = creditOf(v); ev.photoVerified = true; ev.photoPage = v.page || "";
      delete ev.photoGeneric; delete ev.photoNeutral; delete ev.photoAmbiance; ev.__wzPh = 1; return;
    }
    if (ev.__wzPh) return;
    ev.__wzPh = 1;
    // illustration reprise d'un lieu voisin et présentée comme « photo du lieu » : c'est une illustration
    if (!ev.photoGeneric && /^Illustration\s*·/i.test(String(ev.photoCredit || ""))) { ev.photoGeneric = true; delete ev.photoVenue; }
    var u = ev.photo;
    if (u && typeof u === "string" && (/^(data|blob):/i.test(u) || isOwnDrawing(u))) return;
    var tourist = R.isTourist(ev), dup = ev.__wzDup; delete ev.__wzDup;
    if (tourist) {
      // 2. lieu touristique : sa vraie photo, sinon un dessin
      if (!u || typeof u !== "string" || ev.photoGeneric || isStock(u) || dup) setDessin(ev);
      return;
    }
    // 3. bars, restaurants, marchés, brocantes, événements : photo d'ambiance permise, avec la mention
    if ((!u || typeof u !== "string" || ev.photoGeneric || isStock(u)) && communeDabord(ev)) return;
    if (!u || typeof u !== "string") {
      var st = R.isBarOrResto(ev) ? stockFor("Bar") : AMB_CATS[ev.category] ? stockFor(ev.category) : "";
      if (st) setAmbiance(ev, st, ""); else if (!setCommune(ev)) setDessin(ev);
      return;
    }
    if (isStock(u)) { setAmbiance(ev, u, ""); return; }
    // banque d'images : gardée, mais annoncée comme illustration ; photo-du-lieu.js met la vraie photo du lieu à la place quand on l'a
    if (!ev.photoGeneric && R.banque(ev) && /^(Marché|Brocante|Expo|Festival)$/.test(ev.category) && communeDabord(ev)) return;   // un étal ou un tableau de banque d'images : sa commune d'abord (30/12/2026)
    if (!ev.photoGeneric && R.banque(ev)) { setAmbiance(ev, u, String(ev.photoCredit || "").replace(/^(Photo|Image)\s*:\s*/i, "")); return; }
    if (ev.photoGeneric) {
      var pool = POOL && POOL[u];
      if (pool ? R.AMBIANCE_POOLS[pool] : (R.isBarOrResto(ev) || R.isMarketLike(ev))) setAmbiance(ev, u, ev.photoCredit);
      else if (!setCommune(ev)) setDessin(ev);   // photo d'un vrai monument d'ailleurs : jamais comme ambiance
    }
  }
  // même lieu déjà présent sous un autre nom, à moins de 200 m (« jardin botanique privé L'Hardy-Denonain » et
  // « Jardin remarquable L'Hardy-Denonain ») : au moins 2 mots distinctifs en commun → une seule fiche (14 déc. 2026)
  function memeLieu(p, near) {
    var wp = mots(p.title); if (wp.length < 2) return false;
    return near.some(function (e) {
      if (Math.abs(e.lat - p.lat) > 0.002 && isFinite(+e.lng) && isFinite(+p.lng)) return false;   // déjà plus de 220 m du nord au sud : inutile de calculer la distance
      if (!isFinite(+e.lat) || !isFinite(+p.lat) || km(p, e) > 0.2) return false;
      var we = mots(e.title); return wp.filter(function (x) { return we.indexOf(x) >= 0; }).length >= 2;
    });
  }
  function stockFor(cat) { try { return (typeof CATEGORY_PHOTOS !== "undefined" && CATEGORY_PHOTOS[cat]) || ""; } catch (e) { return ""; } }

  // une liste : photos partagées par plusieurs lieux TOURISTIQUES sans rapport (noms sans mot commun, ou à plus de 3 km)
  function km(a, b) {
    var la1 = +a.lat, lo1 = +a.lng, la2 = +b.lat, lo2 = +b.lng;
    if (!isFinite(la1) || !isFinite(lo1) || !isFinite(la2) || !isFinite(lo2)) return 0;
    var r = Math.PI / 180, x = Math.sin((la2 - la1) * r / 2), y = Math.sin((lo2 - lo1) * r / 2);
    return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(la1 * r) * Math.cos(la2 * r) * y * y));
  }
  function cityName(k) { try { return typeof CITIES !== "undefined" && CITIES[k] ? R.fold(CITIES[k].name) : ""; } catch (e) { return ""; } }
  function checkList(list) {
    if (!Array.isArray(list)) return list;
    var byUrl = {};
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || e.__wzPh || !e.photo || typeof e.photo !== "string" || e.photoGeneric || verified(e) || !R.isTourist(e)) continue;
      (byUrl[e.photo] = byUrl[e.photo] || []).push(e);
    }
    for (var u in byUrl) {
      var es = byUrl[u]; if (es.length < 2) continue;
      var common = null, far = false;
      for (var k = 0; k < es.length; k++) {
        var w = R.words(es[k].title, "");
        common = common === null ? w : common.filter(function (x) { return w.indexOf(x) >= 0; });
        if (k > 0 && km(es[0], es[k]) > 3) far = true;
      }
      if (!(far || !common || !common.length)) continue;
      // la photo reste au lieu dont la ville figure dans le nom du fichier (« Paris_Arc_de_Triomphe.jpg » → Paris), si un seul correspond
      var file = R.fold(decodeURIComponent(String(u).split("?")[0].split("/").pop() || "").replace(/_/g, " "));
      var owners = es.filter(function (e) { var n = cityName(e.city); return n && file.indexOf(n) >= 0; });
      es.forEach(function (e) { if (!(owners.length === 1 && owners[0] === e)) e.__wzDup = true; });
    }
    for (var j = 0; j < list.length; j++) checkOne(list[j]);
    return list;
  }
  window.wzCheckPhotos = checkList;
  window.wzPhotoCities = function () { return Object.keys(VER); };

  // ---- 1) données téléchargées : corrigées dès leur arrivée (avec les photos vérifiées de la même ville) ----
  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (origFetch) {
    var DATA_RE = /\/data\/(events|places|bars)(?:-vite)?\/([^\/]+?)(\.soon)?\.json$/, BIG_RE = /\/(datatourisme-events|datatourisme-places|osm-bars|osm-places)\.json$/;
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      var path = "";
      try { var U = new URL(url, location.href); path = U.origin === location.origin ? U.pathname : ""; } catch (e) {}
      var p = origFetch(input, init);
      var m = path && path.match(DATA_RE);
      if (!m && !(path && BIG_RE.test(path))) return p;
      var city = m ? decodeURIComponent(m[2]) : "";
      var ready = Promise.all([city ? groupes(city, origFetch) : loadPools(origFetch), loadVer(city, origFetch), m && m[1] === "events" ? loadCom(city, origFetch) : 0]);
      return p.then(function (r) {
        try {
          var j = r.json.bind(r);
          r.json = function () { return Promise.all([j(), ready]).then(function (a) { try { checkList(a[0]); } catch (e) {} return a[0]; }); };
        } catch (e) {}
        return r;
      });
    };
  }

  // ---- 2) lieux et événements écrits dans le code : vérifiés à la lecture ----
  var rerenderT = null;
  function rerender() { clearTimeout(rerenderT); rerenderT = setTimeout(function () { try { if (typeof renderDiscover === "function") renderDiscover(); } catch (e) {} }, 50); }
  function ensureCity(list) {
    try {
      var c = typeof state !== "undefined" && state.city;
      if (c && !verP[c] && origFetch) loadVer(c, origFetch).then(function () { checkList(list); if (Object.keys(VER[c] || {}).length) rerender(); });
      if (c && !essP[c] && origFetch) Promise.all([loadEss(c, origFetch), loadVer(c, origFetch), groupes(c, origFetch)]).then(function () { checkList(ESS[c] || []); if ((ESS[c] || []).length) rerender(); });
    } catch (e) {}
  }
  function wrapAll() {
    try {
      if (typeof allEvents !== "function" || allEvents.__wzPV) return;
      var orig = allEvents, lastLen = -1, lastVer = 0;
      var w = function () {
        var list = orig.apply(this, arguments);
        if (Array.isArray(list)) list = addEss(list);
        var nv = Object.keys(VER).length + Object.keys(ESS).length;
        if (Array.isArray(list) && (list.length !== lastLen || nv !== lastVer)) { lastLen = list.length; lastVer = nv; try { checkList(list); ensureCity(list); } catch (e) {} }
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

  // ---- 3) la mention « Photo d'illustration, pas le lieu », posée bien visible sur chaque photo d'ambiance ----
  var css = document.createElement("style");
  css.textContent = ".wz-amb-tag{position:absolute;right:8px;top:8px;z-index:4;max-width:calc(100% - 16px);box-sizing:border-box;" +
    "background:rgba(20,33,61,.86);color:#fff;font:700 11px/1.25 system-ui,-apple-system,'Segoe UI',sans-serif;padding:4px 9px;" +
    "border-radius:999px;pointer-events:none;letter-spacing:.1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    "html body .wz-amb-tag.wz-mini:not(#_#_#_#_#_#_){left:0!important;right:0!important;top:auto!important;bottom:0!important;width:auto!important;max-width:none!important;margin:0!important;padding:2px 0!important;border-radius:0!important;text-align:center!important;font-size:9px!important;letter-spacing:0!important;white-space:nowrap!important;text-overflow:clip!important;color:#fff!important;opacity:1!important}";
  (document.head || document.documentElement).appendChild(css);
  function srcOf(el) {
    if (el.tagName === "IMG") return el.getAttribute("src") || "";
    var m = String(el.style && el.style.backgroundImage || "").match(/url\(["']?([^"')]+)/); return m ? m[1] : "";
  }
  function commune(s) {
    if (!s) return "";
    if (COM_URL[s]) return COM_URL[s];
    var m = s.match(/[?&]url=([^&]+)/); if (m) { try { return COM_URL[decodeURIComponent(m[1])] || ""; } catch (e) {} }
    return "";
  }
  function isAmb(s) {
    if (!s || !AMB.size) return false;
    if (AMB.has(s)) return true;
    var m = s.match(/[?&]url=([^&]+)/); if (m) { try { return AMB.has(decodeURIComponent(m[1])); } catch (e) {} }
    return false;
  }
  // dessin Whazup : l'image porte la marque « Illustration Whazup » (voir dessins-whazup.js)
  function isDessin(s) { return !!s && s.indexOf("data:image/svg+xml") === 0 && s.indexOf("Illustration%20Whazup") > 0; }
  window.__wzMentionnee = function (s) { return isDessin(s) || isAmb(s) || !!commune(s); };   // cette image aura une mention (nouveau/nouveau.js)
  function tag(el, text) {
    var host = el.tagName === "IMG" ? el.parentElement : el;
    if (!host) return;
    if (isDessin(srcOf(el)) && host.id === "detail-hero" && document.getElementById("wz-ev-credit")) {   // le crédit de la fiche dit déjà « Illustration Whazup » : une seule mention
      var double = host.querySelector(":scope > .wz-amb-tag"); if (double) double.remove(); return;
    }
    var old = host.querySelector(":scope > .wz-amb-tag");
    if (old) { if (old.title === text && (!old.__wzCache || !host.offsetWidth)) return; if (old.title !== text) old.remove(); }
    if ((text === MENTION || /^(Photo|Quartier) : /.test(text)) && host.closest && host.closest("#detail-hero")) return;   // la fiche affiche déjà la mention dans son crédit
    var t = document.createElement("span"); t.className = "wz-amb-tag"; t.textContent = t.title = text;
    aPoser.push([host, t]);
  }
  // les mentions sont posées toutes ensemble : d'abord on lit les styles, ensuite on écrit
  // (lire puis écrire image par image obligeait le téléphone à recalculer la page à chaque fois)
  var aPoser = [];
  // une image cachée garde sa mention : on la mesure quand elle apparaît, une seule fois. Avant, elle était enlevée et remise
  // à chaque passage, ce qui relançait un passage, sans fin : le téléphone travaillait en permanence (2 janv. 2027)
  var guet = window.ResizeObserver ? new ResizeObserver(function (l) { l.forEach(function (x) { if (x.target.offsetWidth) { guet.unobserve(x.target); later(); } }); }) : null;
  function guetter(h) { if (guet) guet.observe(h); }
  function poser() {
    var l = aPoser; aPoser = [];
    // petite vignette : le nom de la commune n'y tient pas, et il est déjà écrit juste à côté, dans l'adresse
    l = l.filter(function (x) { return x[1].textContent.indexOf("Photo : ") !== 0 || !x[0].offsetWidth || x[0].offsetWidth >= 120; });
    // et les autres mentions y devenaient « P… » : on y écrit « Illustration », en bas de l'image (28/12/2026). Image encore cachée : mesurée à nouveau au passage suivant.
    l.map(function (x) { var w = x[0].offsetWidth; return { fixe: getComputedStyle(x[0]).position === "static", mini: w > 0 && w < 120, cache: !w }; }).forEach(function (m, i) {
      if (m.fixe) l[i][0].style.position = "relative";
      if (m.mini) { l[i][1].className += " wz-mini"; l[i][1].textContent = "Illustration"; }
      l[i][1].__wzCache = m.cache; if (m.cache) guetter(l[i][0]);
      var deja = l[i][0].querySelector(":scope > .wz-amb-tag"); if (deja) deja.remove();   // deux images dans le même cadre : une seule mention
      l[i][0].appendChild(l[i][1]);
    });
  }
  function untag(el) { var host = el.tagName === "IMG" ? el.parentElement : el; var t = host && host.querySelector(":scope > .wz-amb-tag"); if (t) t.remove(); }
  var scanT = null;
  function scan() {
    scanT = null;
    document.querySelectorAll("img, [style*='background-image']").forEach(function (el) {
      var s = srcOf(el);
      if (isDessin(s)) tag(el, "Illustration Whazup");
      else if (isAmb(s)) tag(el, MENTION);
      else if (commune(s)) tag(el, commune(s));
      else if (el.tagName === "IMG") untag(el);
    });
    poser();
  }
  function later() { if (!scanT) scanT = setTimeout(scan, 120); }
  function startObs() {
    try { new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "style"] }); } catch (e) {}
    later();
  }
  if (document.body) startObs(); else document.addEventListener("DOMContentLoaded", startObs);
})();
