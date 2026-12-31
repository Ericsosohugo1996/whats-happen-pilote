/* Vitesse des grandes villes : la liste complète des sorties (allEvents) était relue, triée et dédoublonnée à chaque appel,
   des dizaines de fois à l'ouverture (8 000 sorties à Paris). Elle est maintenant gardée en mémoire tant que rien n'a changé :
   même jour, même ville, mêmes données reçues. Aucune règle de tri, de photo ou de doublon n'est modifiée.
   À charger AVANT photo-verifiee.js. Pour annuler : retirer <script defer src="nouveau/vitesse.js"> d'index.html. */
(function () {
  "use strict";
  var version = 0;
  // petit paquet de Paris rangé en colonnes par colonnes.js (un quart de moins à télécharger) : on refait la liste ordinaire
  function lireColonnes(d) {
    if (!d || Array.isArray(d) || !d.c || !(d.n > 0)) return d;
    var liste = [];
    for (var i = 0; i < d.n; i++) liste.push({});
    Object.keys(d.c).forEach(function (k) {
      var x = d.c[k], plein = Array.isArray(x), v = plein ? x : x.v;
      for (var j = 0; j < v.length; j++) liste[plein ? j : x.i[j]][k] = v[j];
    });
    return liste;
  }
  // le calendrier complet de Paris, refait avec le petit paquet déjà reçu et sa suite (colonnes.js) : rien n'est téléchargé deux fois
  var paquets = {};
  function completer(p, t) {
    var proches = lireColonnes(p), reste = t.r.n ? lireColonnes(t.r) : [], a = 0, b = 0, d = t.d, plein = Array.isArray(d);
    for (var j = 0, v = plein ? d : d.v; j < v.length; j++) proches[plein ? j : d.i[j]].description = v[j];
    var liste = t.o.split("").map(function (x) { return x === "1" ? proches[a++] : reste[b++]; });
    if (a !== p.n || a !== proches.length || b !== reste.length || b !== t.r.n) throw new Error("suite incomplète");
    return liste;
  }
  // photo-verifiee.js ajoute des lieux et des photos quand ces fichiers arrivent : la liste gardée n'est alors plus bonne
  var avant = window.fetch;
  function ville(u) { return (/\/data\/events\/([^\/.]+)(?:\.soon)?\.json$/.exec(u) || [])[1] || ""; }
  function complet(v, args) {
    var p = paquets[v]; delete paquets[v];
    return avant.call(window, "/data/events-suite/" + v + ".json").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (t) {
      if (t.s !== p.s) throw 0;   // l'un des deux fichiers est plus récent que l'autre
      var liste = completer(p, t), r = new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
      r.json = function () { return Promise.resolve(liste); }; return r;
    }).catch(function () { return avant.apply(window, args); });   // au moindre doute : le fichier complet, comme avant
  }
  if (avant) window.fetch = function (input) {
    var u = typeof input === "string" ? input : (input && input.url) || "";
    if (paquets[ville(u)] && !/\.soon\.json$/.test(u)) return complet(ville(u), arguments);
    var p = avant.apply(this, arguments);
    if (/\.soon\.json(\?|$)/.test(u)) return p.then(function (r) { var j = r.json.bind(r); r.json = function () { return j().then(function (d) { if (d && d.s && r.ok) paquets[ville(u)] = d; return lireColonnes(d); }); }; return r; });
    if (!/\/(lieux-essentiels|photos-verifiees|photos-controlees|photos-pretes)\/|\/type-photos\.json/.test(u)) return p;
    function change() { version++; setTimeout(function () { version++; }, 0); }
    p.then(function (r) { if (!r.ok) return change(); var j = r.json.bind(r); r.json = function () { var q = j(); q.then(change, change); return q; }; }, change);
    return p;
  };
  var CLES = ["localEvents", "openAgendaEvents", "communityEvents", "brocanteEvents", "dataTourismeEvents", "dataTourismePlaces", "osmBars"];
  function poser() {
    var base = allEvents, garde = null, vu = null, quand = 0;
    function etat() {
      var a = [version, state.city, window.__wzIsoDay(0), SEED_EVENTS.length, PLACE_EVENTS.length + MARKET_EVENTS.length,   // les autres villes arrivent après l'accueil (min/app-villes.js)
       
        state.communityEvents.filter(function (x) { return x.loin; }).map(communeVisible).join()];   // sorties proposées loin de nos villes : visibles seulement autour d'elles
      CLES.forEach(function (k) { a.push(state[k], state[k] ? state[k].length : 0); });
      return a;
    }
    var w = function () {
      var e; try { e = etat(); } catch (x) { return base.apply(this, arguments); }
      // refaite de toute façon au bout de 30 s, par sécurité
      if (!garde || Date.now() - quand > 30000 || e.some(function (v, i) { return v !== vu[i]; })) {
        garde = base.apply(this, arguments); vu = e; quand = Date.now();
      }
      return garde.slice();   // une copie : celui qui la trie ou y ajoute ne touche pas à l'original
    };
    w.__wzPV = true;   // photo-verifiee.js est déjà en dessous : qu'il ne s'ajoute pas une deuxième fois
    allEvents = w; // eslint-disable-line no-global-assign
  }
  var n = 0;
  function attendre() {
    if (typeof allEvents === "function" && allEvents.__wzPV) return poser();
    if (n++ < 400) setTimeout(attendre, 25);
  }
  if (document.readyState === "complete") attendre(); else window.addEventListener("load", function () { setTimeout(attendre, 0); });
})();
/* Mentions des images (« Photo d'illustration, pas le lieu », « Illustration Whazup ») : photo-verifiee.js les pose une par une, et le
   navigateur recalculait toute la page à chaque fois (près de 2 s sur un téléphone lent). On pose ici les mêmes, mais toutes d'un coup,
   juste avant lui : il les trouve en place. Il garde la main (retrait, changement de texte) et complète ce qui manquerait.
   Pour annuler : retirer ce bloc. */
(function () {
  "use strict";
  var t = null, amb = new Set(), liste = 0, quand = 0;
  function ambiance() {   // les photos d'ambiance, marquées par photo-verifiee.js sur les sorties et les lieux
    try {
      if (typeof allEvents !== "function" || !allEvents.__wzPV) return;
      var l = allEvents(); if (l.length === liste && Date.now() - quand < 5000) return; liste = l.length; quand = Date.now();
      [l, typeof SEED_EVENTS !== "undefined" && SEED_EVENTS, typeof PLACE_EVENTS !== "undefined" && PLACE_EVENTS, typeof MARKET_EVENTS !== "undefined" && MARKET_EVENTS].forEach(function (x) {
        if (x) x.forEach(function (e) { if (e && e.photoAmbiance && e.photo) amb.add(e.photo); });
      });
    } catch (e) {}
  }
  function adresse(el) {
    if (el.tagName === "IMG") return el.getAttribute("src") || "";
    var m = String(el.style.backgroundImage || "").match(/url\(["']?([^"')]+)/); return m ? m[1] : "";
  }
  function texte(s) {
    if (s.indexOf("data:image/svg+xml") === 0) return s.indexOf("Illustration%20Whazup") > 0 ? "Illustration Whazup" : "";
    var m = amb.has(s) ? null : s.match(/[?&]url=([^&]+)/); try { return amb.has(m ? decodeURIComponent(m[1]) : s) ? "Photo d'illustration, pas le lieu" : ""; } catch (e) { return ""; }
  }
  function poser() {
    t = null; var l = []; ambiance();
    document.querySelectorAll("img, [style*='background-image']").forEach(function (el) {
      var h = el.tagName === "IMG" ? el.parentElement : el, x; if (!h || h.querySelector(":scope > .wz-amb-tag") || h.closest("#detail-hero")) return;
      if ((x = texte(adresse(el)))) l.push([h, x]);
    });
    l.forEach(function (a) { a[2] = getComputedStyle(a[0]).position === "static"; });   // on lit tout…
    l.forEach(function (a) {                                                             // … puis on écrit tout
      if (a[0].querySelector(":scope > .wz-amb-tag")) return;
      if (a[2]) a[0].style.position = "relative";
      var s = document.createElement("span"); s.className = "wz-amb-tag"; s.textContent = a[1]; a[0].appendChild(s);
    });
  }
  function bientot() { if (!t) t = setTimeout(poser, 60); }
  function go() { try { new MutationObserver(bientot).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "style"] }); bientot(); } catch (e) {} }
  if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
})();
