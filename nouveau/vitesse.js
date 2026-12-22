/* Vitesse des grandes villes : la liste complète des sorties (allEvents) était relue, triée et dédoublonnée à chaque appel,
   des dizaines de fois à l'ouverture (8 000 sorties à Paris). Elle est maintenant gardée en mémoire tant que rien n'a changé :
   même jour, même ville, mêmes données reçues. Aucune règle de tri, de photo ou de doublon n'est modifiée.
   À charger AVANT photo-verifiee.js. Pour annuler : retirer <script defer src="nouveau/vitesse.js"> d'index.html. */
(function () {
  "use strict";
  var version = 0;
  // photo-verifiee.js ajoute des lieux et des photos quand ces fichiers arrivent : la liste gardée n'est alors plus bonne
  var avant = window.fetch;
  if (avant) window.fetch = function (input) {
    var p = avant.apply(this, arguments), u = typeof input === "string" ? input : (input && input.url) || "";
    if (!/\/(lieux-essentiels|photos-verifiees|photos-controlees)\/|\/type-photos\.json/.test(u)) return p;
    function change() { version++; setTimeout(function () { version++; }, 0); }
    p.then(function (r) { if (!r.ok) return change(); var j = r.json.bind(r); r.json = function () { var q = j(); q.then(change, change); return q; }; }, change);
    return p;
  };
  var CLES = ["localEvents", "openAgendaEvents", "communityEvents", "brocanteEvents", "dataTourismeEvents", "dataTourismePlaces", "osmBars"];
  function poser() {
    var base = allEvents, garde = null, vu = null, quand = 0;
    function etat() {
      var a = [version, state.city, window.__wzIsoDay(0), SEED_EVENTS.length];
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
