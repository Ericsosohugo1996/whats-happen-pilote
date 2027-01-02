// ---- chargement des données par ville (à placer AVANT app.js dans index.html) ----
// Avant : l'appli téléchargeait 24 Mo (événements + lieux + bars de toute la France) à chaque ouverture.
// Maintenant : elle ne télécharge que les petits fichiers des villes dont elle a besoin (data/<type>/<ville>.json,
// fabriqués chaque jour par le robot GitHub "Découper les données par ville").
// Si ces fichiers n'existent pas encore (ou en cas de souci), elle retombe sur les gros fichiers comme avant.
// Pour tout annuler : retirer la ligne <script src="data-loader.js"> dans index.html.
(function () {
  "use strict";
  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (!origFetch || typeof Response === "undefined") return;
  var BIG = { "/datatourisme-events.json": "events", "/datatourisme-places.json": "places", "/osm-bars.json": "bars" };
  var STATE_KEY = { events: "dataTourismeEvents", places: "dataTourismePlaces", bars: "osmBars", loin: "dataTourismeEvents" };
  var index = null, indexPromise = null, fallback = false, fallbackDone = false;
  var loaded = {}, inflight = {}, pending = 0;
  window.__wzDataLoading = true;

  // app.js demande les 3 gros fichiers au démarrage : on lui répond tout de suite "vide",
  // les vraies données arrivent ensuite, ville par ville.
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var path = url;
    try { path = new URL(url, location.href).pathname; } catch (e) {}
    if (BIG[path] && !(init && init.__wzReal)) {
      return Promise.resolve(new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } }));
    }
    if (BG_RE.test(url) && !(init && init.__wzNow)) return deferBg(input, init);
    return origFetch(input, init);
  };

  // ---- appels « bonus » du démarrage (brocantes de toutes les villes, OpenAgenda, Paris Data) ----
  // Avant : ~125 demandes partaient d'un coup à l'ouverture et ralentissaient l'affichage des sorties.
  // Maintenant : elles attendent que l'accueil soit affiché, puis partent par petits groupes. Rien n'est supprimé.
  // Pour tout annuler : retirer ce bloc (ou remettre l'ancien data-loader.js).
  var BG_RE = /^https:\/\/(tight-hill-1359\.ericbrunebarbe\.workers\.dev\/\?city=|api\.openagenda\.com\/|opendata\.paris\.fr\/)/;
  var bgQueue = [], bgActive = 0, bgOpen = false, BG_MAX = 6;
  function bgPump() {
    while (bgOpen && bgActive < BG_MAX && bgQueue.length) {
      var j = bgQueue.shift(); bgActive++;
      origFetch(j.input, j.init).then(j.res, j.rej).then(function () { bgActive--; bgPump(); }, function () { bgActive--; bgPump(); });
    }
  }
  function deferBg(input, init) {
    return new Promise(function (res, rej) { bgQueue.push({ input: input, init: init, res: res, rej: rej }); bgPump(); });
  }
  function openBg() { if (bgOpen) return; bgOpen = true; bgPump(); }
  (function () {
    var done = false;
    function go() { if (done) return; done = true; setTimeout(openBg, 1200); }
    if (document.readyState === "complete") go(); else window.addEventListener("load", go);
    setTimeout(openBg, 9000); // filet de sécurité
  })();

  function setLoading() { window.__wzDataLoading = pending > 0 || (!index && !fallbackDone); }
  function getIndex() {
    if (indexPromise) return indexPromise;
    indexPromise = (window.__wzIndexVu || Promise.resolve()).then(function (vu) { return vu || origFetch("/data/index.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }); })   // lien vers une sortie : déjà demandée par index.html
      .catch(function () { return null; })
      .then(function (idx) {
        if (idx && idx.events) index = idx; else fallback = true;
        return idx;
      });
    return indexPromise;
  }

  function rerender() {
    if (window.__wzLienAttendu) return;   // on arrive par le lien d'une sortie : la fiche d'abord, l'accueil est dessiné derrière ensuite (share-event.js)
    try { if (typeof renderDiscover === "function") renderDiscover(); } catch (e) { console.error(e); }
  }

  // secours : on télécharge les gros fichiers comme avant
  function loadEverything() {
    if (fallbackDone) return Promise.resolve();
    fallbackDone = true; pending++; setLoading();
    return Promise.all(Object.keys(BIG).map(function (path) {
      var kind = BIG[path];
      return origFetch(path, { __wzReal: true })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (arr) { if (Array.isArray(arr)) state[STATE_KEY[kind]] = arr; })
        .catch(function (e) { console.error("Chargement de " + path + " impossible", e); });
    })).then(function () { pending--; setLoading(); rerender(); });
  }

  // petites villes (moins de 60 événements) : on y ajoute les événements des grandes villes voisines (moins de 45 km, 3 au plus)
  var nbCache = {};
  window.__wzNeighbors = function (cityKey) {
    try {
      if (nbCache[cityKey]) return nbCache[cityKey];
      if (!index || !index.events || !CITIES[cityKey]) return [];
      if ((index.events[cityKey] || 0) >= 60) return (nbCache[cityKey] = []);
      var me = CITIES[cityKey], list = [];
      Object.keys(CITIES).forEach(function (k) {
        if (k === cityKey || (index.events[k] || 0) < 60) return;
        var d = haversineKm(me.lat, me.lng, CITIES[k].lat, CITIES[k].lng);
        if (d <= 45) list.push({ k: k, d: d });
      });
      list.sort(function (a, b) { return a.d - b.d; });
      return (nbCache[cityKey] = list.slice(0, 3).map(function (x) { return x.k; }));
    } catch (e) { return []; }
  };
  // villes qui ont moins de 10 concerts et soirées dans le mois : on y ajoute les concerts et soirées (rien d'autre) des 2 villes
  // les plus proches qui en ont, à 60 km au plus (Rouen pour Dieppe, Bordeaux pour Arcachon…). La distance est écrite sur la carte.
  // Paris n'est jamais ajouté (fichier trop lourd). Pour tout annuler : remplacer le contenu par « return []; ».
  var caCache = {};
  window.__wzConcertsAutour = function (cityKey) {
    try {
      if (caCache[cityKey]) return caCache[cityKey];
      if (!index || !index.concerts || !CITIES[cityKey]) return [];
      if ((index.concerts[cityKey] || 0) >= 10) return (caCache[cityKey] = []);
      var me = CITIES[cityKey], list = [];
      Object.keys(CITIES).forEach(function (k) {
        if (k === cityKey || (index.concerts[k] || 0) < 5 || (index.events[k] || 0) > 2500) return;
        var d = haversineKm(me.lat, me.lng, CITIES[k].lat, CITIES[k].lng);
        if (d <= 60) list.push({ k: k, d: d });
      });
      list.sort(function (a, b) { return a.d - b.d; });
      return (caCache[cityKey] = list.slice(0, 2).map(function (x) { return x.k; }));
    } catch (e) { return []; }
  };

  // ---- nouveau visiteur : on attend qu'il ait choisi une ville avant de télécharger des sorties ----
  // Nouveau visiteur = aucune ville retenue d'une visite précédente (wz_last_open_v1, comme fast-open.js) et lien
  // sans paramètre (les liens ?ville=…, de partage, d'invitation… gardent le fonctionnement d'avant).
  // Pendant l'écran de démarrage, __hasPickedCity vaut encore « vrai » par défaut : on attend donc qu'il passe à « faux »
  // (écran « Où sors-tu ? »), ou un vrai geste de la personne une fois l'écran de démarrage parti (filet de sécurité).
  // Pour tout annuler : remplacer « waitingForCity() » par « false » dans neededKeys().
  var newVisitor = false, startupDecided = false;
  try {
    var lastOpen = JSON.parse(localStorage.getItem("wz_last_open_v1") || "null");
    var hasStoredCity = !!(lastOpen && typeof lastOpen.city === "string" && lastOpen.city);
    if (/[?&]intro=1/.test(location.search)) hasStoredCity = false;
    newVisitor = !hasStoredCity && !/[?&](?!intro=)[^=&]+=/.test(location.search) && !location.hash.replace("#", "");
  } catch (e) { newVisitor = false; }
  if (newVisitor) {
    ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
      window.addEventListener(ev, function () { if (!document.getElementById("splash-screen")) startupDecided = true; }, true);
    });
  }
  function waitingForCity() {
    if (typeof __hasPickedCity === "undefined") return false;
    if (!__hasPickedCity) { startupDecided = true; return true; }
    return newVisitor && !startupDecided;
  }

  // ---- visiteur qui revient, ou lien direct : la bonne ville tout de suite ----
  // Au démarrage state.city vaut encore la ville par défaut (Paris) ; fast-open.js remet la ville du visiteur un peu après.
  // Avant, toutes les sorties de Paris (1,3 Mo) partaient pour rien et passaient devant celles de sa ville.
  // Pour tout annuler : remplacer « returningCity() » par « "" » dans neededKeys().
  var communeRetour = null;   // le visiteur avait choisi une commune (Die, Loudun…) : elle revient, pas la ville par défaut (avant, il retombait sur Paris)
  window.__wzCommuneRetour = function () { return communeRetour; };
  var backCity = "", defCity = null, backBorn = Date.now();
  try {
    var qs = new URLSearchParams(location.search);   // lien direct vers une ville (?ville=…) ou une sortie (?ev=…&v=…) : la ville du lien d'abord
    backCity = qs.get("ville") || (qs.get("ev") ? qs.get("v") || "" : hasStoredCity ? lastOpen.city : "");
    if (hasStoredCity && !qs.get("ville") && !qs.get("ev") && lastOpen.com && isFinite(lastOpen.com.lat) && isFinite(lastOpen.com.lng) && lastOpen.com.label) { communeRetour = lastOpen.com; backCity = ""; }
  } catch (e) {}
  var villeDepart = backCity;   // backCity s'efface dès que la ville est posée
  window.__wzSansVille = !backCity && !communeRetour;   // personne n'a encore choisi de ville : la liste des photos (28 Ko) attend l'accueil, au lieu de le retarder
  ["pointerdown", "keydown"].forEach(function (ev) { window.addEventListener(ev, function () { if (!document.getElementById("splash-screen")) backCity = ""; }, true); });
  function returningCity() {
    if (!backCity) return "";
    if (defCity === null) defCity = state.city;
    if (!CITIES[backCity] || state.userPos || state.city === backCity || state.city !== defCity || Date.now() - backBorn > 20000) { backCity = ""; return ""; }
    return backCity;
  }

  // déc. 2026 : la ville du visiteur est posée dès le premier affichage (event-links.js). Avant, Paris était dessiné d'abord, et un
  // téléphone lent le montrait ~2 s avant la bonne ville. Si l'écran « Où sors-tu ? » passe en attendant fast-open.js, le voile reste (20 s au plus).
  // Pour annuler : retirer __wzVilleRetour ici et dans event-links.js.
  var retour = communeRetour || hasStoredCity && backCity && backCity === lastOpen.city ? lastOpen.city : "";
  window.__wzVilleRetour = function () { try { return retour && CITIES[retour] ? retour : ""; } catch (e) { return ""; } };
  window.__wzCityPending = function () { try { return !!returningCity() || document.body.classList.contains("wz-nocity") && !!window.__wzVilleRetour() && !window.__wzVillePosee && Date.now() - backBorn < 20000; } catch (e) { return false; } };   // lu par le voile de démarrage (index.html)

  function neededKeys() {
    var keys = [];
    try {
      // déc. 2026 : visiteur qui n'a encore choisi ni ville ni position (écran « Où sors-tu ? ») : on ne charge rien.
      // Avant, la ville par défaut (Paris) était téléchargée (1,5 Mo) puis triée, ce qui bloquait un téléphone lent
      // pendant des dizaines de secondes. Dès qu'une ville, une commune ou la position est choisie, tout se charge comme avant.
      if (!state.userPos && waitingForCity()) return keys;
      var here = returningCity() || state.city;
      if (!state.userPos) { keys.push(here); (window.__wzNeighbors(here) || []).concat(window.__wzConcertsAutour(here)).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); }
      else {
        var r = (state.radiusKm || 20) + 45, list = [];
        Object.keys(CITIES).forEach(function (k) {
          var c = CITIES[k];
          var d = haversineKm(state.userPos.lat, state.userPos.lng, c.lat, c.lng);
          if (d <= r) list.push({ k: k, d: d });
        });
        list.sort(function (a, b) { return a.d - b.d; });
        keys = list.slice(0, 12).map(function (x) { return x.k; });
      }
    } catch (e) {}
    return keys.filter(Boolean);
  }

  // ---- sorties loin de nos villes (Royan, Montluçon, Chamonix… : tourisme-loin.js, data/events-loin/) ----
  // Demandées seulement autour d'une commune ou de « autour de moi », si le visiteur est dans la zone du fichier ; et pour un lien
  // partagé vers une sortie, dont la fiche peut être là. Jamais pour une ville : son affichage ne change pas.
  // Pour tout annuler : remplacer le contenu par « return []; ».
  var lienVille = "", lienId = ""; try { var qe = new URLSearchParams(location.search); lienId = qe.get("ev") || ""; lienVille = lienId ? qe.get("v") || "" : ""; } catch (e) {}
  function loinKeys() {
    try {
      var L = (index && index.loin) || {}, p = state.userPos;
      if (!p) return lienVille && L[lienVille] && state.city === lienVille ? [lienVille] : [];
      var r = Math.min(state.radiusKm || 20, 50);
      return Object.keys(L).filter(function (k) {   // L[k] = [nombre, lat mini, lng mini, lat maxi, lng maxi] : distance au bord de la zone
        var z = L[k], la = Math.min(Math.max(p.lat, z[1]), z[3]), lo = Math.min(Math.max(p.lng, z[2]), z[4]);
        return haversineKm(p.lat, p.lng, la, lo) <= r;
      });
    } catch (e) { return []; }
  }
  // elles appartiennent à leur commune : dans la liste d'une ville, on ne garde que celle du lien partagé
  function duLien(e) { return !!lienId && (e.id === lienId || (Array.isArray(e.anciensIds) && e.anciensIds.indexOf(lienId) >= 0)); }
  function oterLoin() {   // retour à une ville après une commune : elles sortent de la liste (relues sans attente si on y revient)
    try {
      if (state.userPos || !state.dataTourismeEvents.some(function (e) { return e.loin && !duLien(e); })) return;
      state.dataTourismeEvents = state.dataTourismeEvents.filter(function (e) { return !e.loin || duLien(e); });
      Object.keys(loaded).forEach(function (id) { if (id.indexOf("loin/") === 0) loaded[id] = "lien"; });
    } catch (e) { console.error(e); }
  }
  var recu = {};   // fichiers complets déjà arrivés

  // ---- lien vers une sortie (?ev=…&v=…) : sa ville part tout de suite ----
  // Avant : ses sorties n'étaient demandées qu'une fois toute la page chargée. Pas pour l'accueil d'une ville : réessayé le 27/12/2026,
  // sur whazup.fr et téléphone lent, les sorties passent devant app.js et Paris s'affiche 1,5 s plus TARD (0,4 s avec le premier paquet). Ne pas refaire.
  // Pour un lien vers une sortie lointaine (?d=AAAA-MM-JJ, ou date dans l'identifiant),
  // le fichier complet part directement : le petit paquet des prochains jours ne la contient pas.
  // Pour tout annuler : retirer ce bloc, « lointain » et prendre() dans loadKey().
  var avance = {}, lointain = "", depart = Date.now();
  try {
    var ql = new URLSearchParams(location.search), jour = (ql.get("ev") && (ql.get("d") || (/(\d{4}-\d{2}-\d{2})$/.exec(ql.get("ev")) || [])[1])) || "";
    // le petit paquet couvre 10 jours (split-data.js), 11 par prudence : on ne le saute que si la sortie est sûrement après
    if (/^\d{4}-\d{2}-\d{2}$/.test(jour) && Date.parse(jour) > Date.now() + 11 * 864e5) lointain = ql.get("v") || "";
  } catch (e) {}
  // Ce qui peut attendre la première photo : idea.js, la liste des photos gardées chez nous (Paris). Sur un téléphone lent, ces fichiers lui prenaient
  // la moitié du réseau. Partent dès que l'accueil est montré avec sa première photo, au premier toucher, ou une seconde et demie après l'accueil.
  var apres = [], parti = false;
  function partir() { if (parti) return; parti = true; apres.splice(0).forEach(function (f) { try { f(); } catch (e) {} }); }
  window.__wzApresPhoto = function (f) { if (parti) f(); else apres.push(f); };
  document.addEventListener("pointerdown", partir, { once: true, capture: true, passive: true });
  (function voirPhoto(vu) {
    if (parti) return;
    var ici = !document.documentElement.classList.contains("wz-boot"), im = ici && document.querySelector("#nv-mq .nv-min[data-ev] img"); if (ici) vu = vu || Date.now();
    if (im && im.complete || vu && Date.now() - vu > 1500 || Date.now() - depart > 8000) return partir();
    setTimeout(function () { voirPhoto(vu); }, 60);
  })(0);
  // ---- Les cartes « À ne pas manquer », choisies à l'avance par le robot : Paris (premieres-cartes.js, 6 Ko), autres villes (premieres-villes.js, 1 à 2 Ko) ----
  // Demandées tout de suite avec leurs deux premières photos ; nouveau/nouveau.js les montre jusqu'à l'arrivée du calendrier complet.
  // Pour annuler : retirer ce bloc.
  try {
    var vt = backCity; if (/^[a-z0-9]+$/.test(vt) && !new URLSearchParams(location.search).get("ev") && !window.__wzTete && (window.__wzParisTete = true)) origFetch("/data/premieres/" + vt + ".json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var jour = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });   // AAAA-MM-JJ : app.js, et son calcul du jour, ne sont pas encore là
      var creneaux = d && d.j && d.j[jour]; if (!creneaux || !creneaux.length) return;
      var h = function (moins) { return new Date(Date.now() - moins * 6e4).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }); }, mn = +h(0).slice(0, 2) * 60 + +h(0).slice(3), now = mn < 20 ? "00:00" : h(20), ici = creneaux[0];
      creneaux.forEach(function (c) { if (c[0] <= h(0)) ici = c; });
      // une sortie commencée ou bientôt finie n'est jamais montrée : « lim », calculé par le robot avec la règle de nouveau/selection.js
      var l = ici[1].map(function (i) { return d.e[i]; }).filter(function (e) { return e && (e.date > jour || (e.lim ? mn <= e.lim : !(e.time < now))); });
      if (l.length < 2) return;
      window.__wzTete = { ville: vt, p: ici[2] || "wz-tonight", b: ici[3], jour: jour, l: l, quand: Date.now() };
      l.slice(2).forEach(function (e) { window.__wzAdressePhoto(e.photo, e.local); });
      l.slice(0, 2).forEach(function (e, i) { var p = document.createElement("link"); p.rel = "preload"; p.as = "image"; p.referrerPolicy = "no-referrer"; p.fetchPriority = i ? "auto" : "high"; p.href = window.__wzAdressePhoto(e.photo, e.local); document.head.appendChild(p); });   // l'adresse que la carte affichera : demander l'originale la téléchargeait pour rien
      if (window.__nvTete) window.__nvTete();
    }).catch(function () {}).then(function () { if (!window.__wzTete) partir(); });   // pas de cartes prêtes (petit fichier absent, plus rien ce soir) : rien ne doit attendre
  } catch (e) {}
  // les photos des deux premières cartes sont demandées dès que les cartes existent, sans attendre le calcul de la page
  function premieresPhotos() {
    [].slice.call(document.querySelectorAll("#event-list .event-card img"), 0, 2).forEach(function (i) { i.fetchPriority = "high"; i.loading = "eager"; });
  }
  function lire(path) { return origFetch(path).then(function (r) { return r.ok ? r.json() : null; }); }
  function prendre(path) {   // la réponse déjà en route si elle existe (une seule fois), sinon une demande normale
    var p = avance[path]; delete avance[path];
    return p ? p.then(function (d) { return d || lire(path); }, function () { return lire(path); }) : lire(path);
  }
  function partirEnAvance() {
    var v = ""; try { v = ql.get("ev") ? ql.get("v") || "" : ""; } catch (e) {}
    if (!v || v !== villeDepart || !index || !index.events[v]) return;
    var path = "/data/events/" + v + (index.soon && index.soon[v] && lointain !== v ? ".soon" : "") + ".json";
    avance[path] = lire(path); avance[path].catch(function () {});
  }
  // Ville connue dès l'ouverture (hors Paris, qui a ses cartes prêtes) : ses sorties sont demandées dès que les scripts de la page ont tourné, sans attendre
  // la fin de l'affichage. Sur un téléphone lent, la première photo arrivait près de 2 s après l'accueil (mesuré à Lyon, janv. 2027). Pour annuler : retirer ce bloc.
  document.addEventListener("DOMContentLoaded", function () {
    var v = villeDepart; if (!v || v === "paris" || lointain) return;
    getIndex().then(function () {
      if (!index || !index.soon || !index.soon[v] || loaded["events/" + v] || inflight["events/" + v]) return;
      var path = "/data/events/" + v + ".soon.json"; if (avance[path]) return;
      avance[path] = lire(path); avance[path].catch(function () {});
    });
  });

  // ville choisie dont les sorties ne sont pas encore arrivées : pas de nombre ni de cartes provisoires (Paris affichait « Aujourd'hui 5 » en quittant Sens)
  var essaye = {};
  window.__wzEnRoute = function (key) {
    try { if (state.userPos) return !!(window.__wzLocal && window.__wzLocal.attend && window.__wzLocal.lat === state.userPos.lat && window.__wzLocal.lng === state.userPos.lng);   // commune : le rayon n'est pas encore choisi (local-areas.js)
      if (!index && !fallbackDone) return true; var id = "events/" + key; return !!(index && index.events && index.events[key] && !state.userPos && !loaded[id] && !essaye[id]); } catch (e) { return false; }
  };
  function loadKey(kind, key) {
    var id = kind + "/" + key;
    if (loaded[id] || inflight[id]) return inflight[id] || Promise.resolve();
    if (!index[kind] || !index[kind][key]) { loaded[id] = true; return Promise.resolve(); }
    var sk = STATE_KEY[kind];
    var hasSoon = kind === "events" && index.soon && index.soon[key] && lointain !== key;
    pending++; setLoading();
    function addFull(soonItems) {
      // chargement complet en arrière-plan : il remplace le petit paquet, sans rien perdre
      return prendre("/data/" + (kind === "loin" ? "events-loin" : kind) + "/" + key + ".json")
        .then(function (arr) {
          recu[id] = 1;
          var toutLa = recu["events/" + key] && (key !== lienVille || !(index.loin && index.loin[key]) || recu["loin/" + key]);   // lien partagé : attendre aussi le fichier « loin »
          if (toutLa) (window.__wzComplet = window.__wzComplet || {})[key] = 1;   // toutes les sorties de la ville sont là (lu par share-event.js)
          if (!Array.isArray(arr) || !arr.length) return;
          if (kind === "loin") {
            if (!state.userPos) arr = arr.filter(duLien);
            state[sk] = state[sk].filter(function (e) { return !(e.loin && e.city === key); });
          }
          if (soonItems && soonItems.length) {
            var set = new Set(soonItems);
            state[sk] = state[sk].filter(function (e) { return !set.has(e); });
          }
          state[sk] = state[sk].concat(arr);
        });
    }
    var job;
    if (hasSoon) {
      // Paris : d'abord quelques centaines de sorties, les meilleures (premier-paquet.js), remplacées par le petit paquet dès qu'il est là
      var premieres = null, tete = index.vite && index.vite[key] && !lointain && !avance["/data/events/" + key + ".soon.json"] ? (window.__wzParisTete && key === "paris" ? new Promise(window.__wzApresPhoto) : Promise.resolve()).then(function () { return lire("/data/events-vite/" + key + ".json"); }).catch(function () { return null; }).then(function (l) {
        if (!Array.isArray(l) || !l.length) return;
        premieres = new Set(l); state[sk] = state[sk].concat(l); window.__wzPremieres = key;
        rerender();
      }) : Promise.resolve();
      job = tete.then(function () { return prendre("/data/events/" + key + ".soon.json"); })
        .catch(function () { return null; })
        .then(function (soon) {
          if (premieres) { state[sk] = state[sk].filter(function (e) { return !premieres.has(e); }); window.__wzPremieres = ""; }
          if (Array.isArray(soon) && soon.length) {
            state[sk] = state[sk].concat(soon);
            loaded[id] = true;
            rerender(); // les événements des prochains jours s'affichent tout de suite
            premieresPhotos();
            window.__wzSortiesLa = true;   // plus-tard.js et bar-tri.js attendent ce signal pour charger le reste
            // le reste arrive en arrière-plan puis on redessine
            // on laisse d'abord le site respirer (affichage, photos) : le gros fichier arrive ~4 s plus tard
            // sauf si on arrive par le lien d'une sortie plus lointaine (?ev=…), absente du petit paquet : le reste tout de suite
            var vise = ""; try { vise = new URLSearchParams(location.search).get("ev") || ""; } catch (e) {}
            var absente = vise && !soon.some(function (e) { return e.id === vise || (e.anciensIds || []).indexOf(vise) >= 0; });
            var later = function (f) { setTimeout(f, absente ? 0 : 4000); };
            later(function () {
              addFull(soon).catch(function (e) { console.error("Chargement complet de " + id + " impossible", e); })
                .then(function () { window.__wzCalendrier = key; rerender(); });
            });
          } else {
            return addFull(null).then(function () { loaded[id] = true; });
          }
        });
    } else {
      job = addFull(null).then(function () { loaded[id] = kind === "loin" && !state.userPos ? "lien" : true; });   // « lien » : lu, mais une seule sortie gardée
    }
    inflight[id] = job
      .catch(function (e) { console.error("Chargement de " + id + " impossible", e); })
      .then(function () { delete inflight[id]; essaye[id] = 1; pending--; setLoading(); });
    return inflight[id];
  }

  // charge ce qu'il faut pour la ville / la position actuelle ; renvoie une promesse
  function ensure() {
    return getIndex().then(function () {
      try { if (window.__wzBonusVilles) window.__wzBonusVilles(neededKeys()); } catch (e) { console.error(e); }   // brocantes et agendas en direct de ces villes (app.js)
      if (fallback) return loadEverything();
      var jobs = [];
      neededKeys().forEach(function (k) {
        var fresh = ["events", "places", "bars"].some(function (kind) { return !loaded[kind + "/" + k]; });
        if (!fresh) { ["events", "places", "bars"].forEach(function (kind) { if (inflight[kind + "/" + k]) jobs.push(inflight[kind + "/" + k]); }); return; }
        if (index.soon && index.soon[k]) {
          // grande ville : les événements d'abord (petit paquet), puis les lieux et les bars
          // lieux et bars après la première photo de l'accueil (50 Ko qui lui prenaient la moitié du réseau) : voir __wzApresPhoto plus bas
          jobs.push(loadKey("events", k).then(function () { return new Promise(function (ok) { if (window.__wzApresPhoto) window.__wzApresPhoto(ok); else ok(); }); }).then(function () { return Promise.all([loadKey("places", k), loadKey("bars", k)]); }));
        } else {
          ["events", "places", "bars"].forEach(function (kind) { jobs.push(loadKey(kind, k)); });
        }
      });
      loinKeys().forEach(function (k) {
        var id = "loin/" + k; if (loaded[id] === "lien" && state.userPos) loaded[id] = false;
        if (!loaded[id]) jobs.push(loadKey("loin", k));
      });
      return Promise.all(jobs).then(function () { return jobs.length; });
    });
  }
  window.__wzEnsureData = ensure;

  // un seul dessin pour toutes les demandes arrivées ensemble. Avant, chaque dessin fait pendant un téléchargement en réclamait un autre
  // à l'arrivée : à Paris, une dizaine de dessins de suite, soit un écran bloqué près de 3 s sur un téléphone lent.
  var dessinPrevu = false;
  function rerenderUneFois() {
    if (dessinPrevu) return;
    dessinPrevu = true;
    setTimeout(function () { dessinPrevu = false; rerender(); }, 0);
  }
  function ensureThenRender() {
    ensure().then(function (n) { if (n) rerenderUneFois(); setLoading(); if (!waitingForCity()) window.__wzSortiesLa = true; });
  }

  function install() {
    // à chaque redessin, on vérifie que les données de la ville affichée sont là
    if (typeof renderDiscover === "function") {
      var origRender = renderDiscover;
      renderDiscover = function () {
        oterLoin();
        var r = origRender.apply(this, arguments);
        try { ensureThenRender(); } catch (e) {}
        return r;
      };
    }
    // les écrans "Autour de moi" / "Explorer" lisent les données tout de suite : on les retarde le temps de les avoir
    ["__arrivalShow", "__arrivalShowCityView", "__nearMeShow"].forEach(function (name) {
      var orig = window[name];
      if (typeof orig !== "function") return;
      window[name] = function () {
        var self = this, args = arguments, done = false, demande = window.__wzDemandeDe || Date.now();
        function go() { if (done) return; done = true; window.__wzDemande = demande; orig.apply(self, args); }   // __wzDemande : voir goHome, home-v2.js
        var t = setTimeout(go, 4000); // sécurité : on n'attend jamais plus de 4 s
        ensure().then(function () { clearTimeout(t); go(); }, function () { clearTimeout(t); go(); });
      };
    });
    ensureThenRender();
  }
  // déc. 2026 : dès que les scripts de la page ont tourné (« DOMContentLoaded »). Avant, on attendait « load », donc aussi toutes les images
  // de l'accueil : les vraies sorties n'étaient demandées que 2 à 3 s après l'affichage sur un téléphone lent.
  if (document.readyState === "complete") setTimeout(install, 0);
  else document.addEventListener("DOMContentLoaded", function () { setTimeout(install, 0); });
  getIndex().then(partirEnAvance);
})();

// ---- photos fiables : copie hébergée chez nous → image réduite → image d'origine → nouvel essai → illustration (dernier recours) ----
(function () {
  var PROXY = "https://wsrv.nl/?url=";
  var SKIP = /wsrv\.nl|whazup\.fr|github|pexels\.com|google|gstatic|firebase|openstreetmap|flagcdn|tile|^data:|^blob:/i;
  var dites = {};   // hébergées chez nous d'après le robot (premieres-cartes.js), connues avant l'arrivée de la liste
  function chezNous(h) { return !!(local || dites)[h]; }
  var local = null; // liste des photos hébergées chez nous (photos-local/index.json)
  function hash(s) { var x = 0x811c9dc5; for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return ("00000000" + x.toString(16)).slice(-8); }
  function eligible(u) { return /^https?:\/\//i.test(u) && !SKIP.test(u); }
  function prox(u, w, extra) { return PROXY + encodeURIComponent(u) + "&w=" + w + "&output=webp&q=75" + (extra || ""); }
  function width(img) { return (img.closest && img.closest("#detail-hero")) ? 1000 : 640; }
  // Wikimedia refuse les images en taille d'origine (« use thumbnail images ») : la fiche restait bleue (capture d'Eric, 28/12, musée Hèbre).
  // On demande d'abord sa taille réduite de 500 px ; l'original reste en secours pour une image plus petite.
  function reduite(u) {
    var m = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f]\/[0-9a-f]{2})\/([^\/?#]+\.(?:jpe?g|png))(?:[?#].*)?$/i.exec(u);
    return m ? "https://thumb.wikimedia.org/wikipedia/commons/thumb/" + m[1] + "/" + m[2] + "/500px-" + m[2] : "";
  }
  window.__wzPhotoReduite = reduite;   // aussi pour Surprends-moi (nouveau/surprise.js)
  function candidates(img, u) {
    var c = [], w = width(img), h = hash(u);
    if (chezNous(h)) c.push("photos-local/" + h + ".webp");
    var r = reduite(u); if (r) c.push(prox(r, w), r);
    c.push(prox(u, w), u, prox(u, w, "&r=" + Date.now()), bust(u));
    return c;
  }
  // l'adresse demandée en premier par une carte, pour la préparer en avance (cartes de Paris, plus haut)
  window.__wzAdressePhoto = function (u, heberge) { if (!eligible(u)) return u; if (heberge) dites[hash(u)] = 1; return candidates({}, u)[0]; };
  // même adresse avec un petit paramètre en plus : le navigateur ne réutilise pas un échec gardé en mémoire
  function bust(u) { return u + (u.indexOf("?") < 0 ? "?" : "&") + "wz=" + Date.now(); }
  // dernier recours affiché (illustration) : on retente discrètement plus tard (4 s, 12 s, 30 s) et on remet la vraie photo dès qu'elle répond
  function rescue(img) {
    try {
      var p = img.parentNode, z = img._wz; if (!p || !z) return;
      var idx = Array.prototype.indexOf.call(p.childNodes, img);
      var keep = {}; ["alt", "style", "referrerpolicy", "data-scene"].forEach(function (a) { if (img.hasAttribute(a)) keep[a] = img.getAttribute(a); });
      var cls = String(img.className || "").replace(/\bwz-ld\b/g, "").trim(), w = width(img);
      var delays = [4000, 12000, 30000];
      function put(url) {
        var cur = p.childNodes[idx];
        if (!cur || !p.isConnected || (cur.tagName === "IMG" && cur.complete && cur.naturalWidth)) return;
        var ni = document.createElement("img");
        for (var a in keep) ni.setAttribute(a, keep[a]);
        ni.className = (cls + " wz-in").trim();
        ni._wz = { o: z.o, c: [url], i: 0, h: z.h, L: true, ok: true };
        ni.src = url;
        p.replaceChild(ni, cur);
      }
      function attempt(k) {
        if (k >= delays.length) return;
        setTimeout(function () {
          if (!p.isConnected) return;
          var u1 = (local && local[z.h]) ? "photos-local/" + z.h + ".webp" : prox(z.o, w, "&r=" + Date.now());
          var t = new Image(); t.referrerPolicy = "no-referrer";
          t.onload = function () { put(u1); };
          t.onerror = function () {
            var u2 = bust(z.o), t2 = new Image(); t2.referrerPolicy = "no-referrer";
            t2.onload = function () { put(u2); };
            t2.onerror = function () { attempt(k + 1); };
            t2.src = u2;
          };
          t.src = u1;
        }, delays[k]);
      }
      attempt(0);
    } catch (e) {}
  }
  // pendant le chargement : le bleu nuit des cartes, avec un léger reflet, puis la photo apparaît en fondu
  // (avant, un gris presque blanc : en défilant vite, les cartes semblaient vides ; vidéo d'Eric, 28/12)
  try {
    var st = document.createElement("style");
    st.textContent = "img.wz-ld{background:linear-gradient(100deg,#1A1E45 30%,#262B5C 50%,#1A1E45 70%) 0 0/300% 100%;animation:wzsh 1.3s linear 12;color:transparent;font-size:0}" +
      "@keyframes wzsh{0%{background-position:100% 0}100%{background-position:0 0}}img.wz-in{animation:wzfade .35s ease}@keyframes wzfade{from{opacity:0}to{opacity:1}}";
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}
  // La liste est refaite à chaque arrivée de sorties (jusqu'à 8 fois à l'ouverture de Paris) : une photo déjà chargée repartait du gris, même
  // pendant que le visiteur défilait. L'image déjà affichée est maintenant remise à sa place, sans rechargement ni fondu.
  // Pour annuler : retirer reprendre(), « pretes » et leurs deux appels.
  var pretes = new Map();
  function done(img) {
    var z = img._wz; img.classList.remove("wz-ld"); if (!z || !z.vue) img.classList.add("wz-in");   // le fondu, une seule fois par image
    if (!z || !z.k) return; z.vue = true;
    // la même photo peut servir à plusieurs endroits (sélection, liste, bandeau) : jusqu'à 4 images gardées par photo, 80 photos au plus
    var l = (pretes.get(z.k) || []).filter(function (x) { return x !== img; }); l.push(img); if (l.length > 4) l.shift();
    pretes.delete(z.k); pretes.set(z.k, l); if (pretes.size > 80) pretes.delete(pretes.keys().next().value);
  }
  function reprendre(img, k) {
    var v = (pretes.get(k) || []).filter(function (x) { return !x.isConnected && x.complete && x.naturalWidth; })[0], i, a; if (!v || !img.parentNode) return false;
    // seulement les attributs qui changent : réécrire « referrerpolicy », même identique, fait relire la photo
    for (i = v.attributes.length - 1; i >= 0; i--) { a = v.attributes[i].name; if (a !== "src" && !img.hasAttribute(a)) v.removeAttribute(a); }
    for (i = 0; i < img.attributes.length; i++) { a = img.attributes[i]; if (a.name !== "src" && a.name !== "loading" && v.getAttribute(a.name) !== a.value) v.setAttribute(a.name, a.value); }
    img.parentNode.replaceChild(v, img);
    return true;
  }
  // défilement rapide : les photos de la liste partent environ trois écrans avant d'arriver sous les yeux (le téléphone, seul, les demande trop tard).
  // Seulement après le premier défilement : dès l'ouverture, elles retardaient la première photo de Paris de 0,5 s
  var avance = null, defile = false;
  function preparer(c) { if (avance && !c._wzPrete) { c._wzPrete = 1; avance.observe(c); } }
  try { if (window.IntersectionObserver && !(navigator.connection && navigator.connection.saveData)) avance = new IntersectionObserver(function (l) {
    l.forEach(function (x) { if (x.isIntersecting) { avance.unobserve(x.target); x.target.querySelectorAll('img[loading="lazy"]').forEach(function (i) { i.loading = "eager"; }); } });
  }, { rootMargin: "2400px 0px" }); } catch (e) {}
  function prep(img) {
    try {
      if (!img || img.tagName !== "IMG" || img._wz || img.hasAttribute("data-prive")) return;   // data-prive : photo personnelle (carnet), jamais envoyée au service d'images
      var u = img.getAttribute("src");
      if (!u || !eligible(u)) return;
      var cle = width(img) + "|" + u; if (reprendre(img, cle)) return;
      var c = candidates(img, u), h = hash(u);
      img._wz = { o: u, k: cle, c: c, i: 0, h: h, L: chezNous(h) };
      if (!(img.complete && img.naturalWidth)) img.classList.add("wz-ld");
      img.addEventListener("load", function () { done(img); });
      img.setAttribute("src", c[0]);
      var carte = defile && img.closest("#event-list .event-card"); if (carte) preparer(carte);
      if (tot && !defile && img.closest("#event-list")) { clearTimeout(tot); tot = setTimeout(premieres, 300); }
    } catch (e) {}
  }
  // premier coup de pouce : les trois premières cartes de la liste attendaient ce moment-là pour demander leur photo (fond bleu 0,4 s, vidéo d'Eric,
  // 31/12/2026). Elles sont demandées un peu avant, une fois la première photo montrée et les sorties de la ville arrivées. Pour annuler : retirer tot et premieres()
  var tot = 0;
  function premieres() { if (!defile) [].slice.call(document.querySelectorAll("#event-list .event-card"), 0, 3).forEach(function (c) { if (avance) c.querySelectorAll('img[loading="lazy"]').forEach(function (i) { i.loading = "eager"; }); }); }
  window.__wzApresPhoto(function () { var n = 0; (function voir() { if (!window.__wzSortiesLa && n++ < 20) return setTimeout(voir, 500); tot = setTimeout(premieres, 700); })(); });
  window.addEventListener("scroll", function () { defile = true; document.querySelectorAll("#event-list .event-card").forEach(preparer); }, { once: true, passive: true });
  function scan(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.tagName === "IMG") prep(node);
    else if (node.querySelectorAll) { var l = node.querySelectorAll("img"); for (var i = 0; i < l.length; i++) prep(l[i]); }
  }
  // en phase de capture : on intercepte l'erreur avant que l'appli n'affiche l'illustration
  document.addEventListener("error", function (e) {
    var img = e.target;
    if (!img || img.tagName !== "IMG" || !img._wz) return;
    var z = img._wz;
    // la liste des copies hébergées chez nous est arrivée entre-temps : on essaie la copie avant d'abandonner
    if (!z.L && local && local[z.h]) { z.L = true; z.c.splice(z.i + 1, 0, "photos-local/" + z.h + ".webp"); }
    var n = z.i + 1;
    if (n >= z.c.length) { if (!local && !z.W) { z.W = true; e.stopImmediatePropagation(); localReady.then(function () { if (local && local[z.h]) { z.L = true; z.c.push("photos-local/" + z.h + ".webp"); z.i = z.c.length - 1; img.src = z.c[z.i]; } else { rescue(img); if (img.onerror) img.onerror(); } }); return; } if (!z.ok) rescue(img); return; } // tout a échoué : l'appli affiche son illustration (et on retente plus tard)
    e.stopImmediatePropagation();
    z.i = n;
    var go = function () { img.src = z.c[n]; };
    if (n >= z.c.length - 2) setTimeout(go, n === z.c.length - 1 ? 3000 : 1500); else go();
  }, true);
  try {
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var a = ms[i].addedNodes; for (var j = 0; j < a.length; j++) scan(a[j]); }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
  scan(document.documentElement);
  var localReady = Promise.resolve();
  try {
    localReady = (window.__wzParisTete || window.__wzSansVille ? new Promise(function (ok) { window.__wzApresPhoto(ok); }) : localReady).then(function () { return fetch("photos-local/index.json", { priority: "low" }); }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.h) return; var m = {}; for (var i = 0; i < j.h.length; i++) m[j.h[i]] = 1; local = m;
    }).catch(function () {});
  } catch (e) {}
})();
