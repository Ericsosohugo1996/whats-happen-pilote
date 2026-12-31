/* Vitesse, suite : dedupe.js cherche les doublons entre SORTIES en comparant toutes les paires d'un même jour et d'une même ville
   (des secondes sur un téléphone lent), et recommençait dès que des lieux ou des bars s'ajoutaient à la liste.
   On ne lui montre plus que les sorties qui PEUVENT avoir un doublon selon ses propres règles : même jour, même ville, heure
   compatible, une autre sortie à moins de 400 m, et un vrai mot du titre en commun (ou, pour un même robot, un titre contenu dans l'autre). Pour toutes les autres, il répond déjà « non » à chaque paire : même résultat.
   dedupe.js n'est pas modifié, et reste seul à décider. À charger JUSTE AVANT dedupe.js. Pour annuler : retirer sa ligne d'index.html. */
(function () {
  "use strict";
  if (typeof allEvents !== "function") return;
  var tout = allEvents, montre = null, longueur = -1, vus = null, caches = null, R = Math.PI / 180;
  function sortie(e) { return e && !e.isPlace; }
  function cle(e) { return e.source + "|" + e.id; }
  function loin(a, b) {   // un peu plus large que les 400 m de dedupe.js : c'est lui qui tranche
    var y = (a.lat - b.lat) * 111.4, x = (a.lng - b.lng) * 111.4 * Math.cos(a.lat * R); return x * x + y * y > 0.2025;
  }
  // mots qui ne comptent pas : une partie seulement de ceux que dedupe.js ignore déjà
  var VIDE = {}; "le la les de du des l d a au et en un une pour sur avec par the of in to on s".split(" ").forEach(function (w) { VIDE[w] = 1; });
  function titre(x) {
    if (x.m) return; var f = String(x.e.title || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    x.m = f.replace(/[^a-z0-9]+/g, " ").split(" ").filter(function (w) { return w.length > 1 && !VIDE[w]; }); x.c = f.replace(/[^a-z0-9]+/g, "");
  }
  function parents(a, b) {
    titre(a); titre(b);
    if (String(a.e.source) === String(b.e.source)) return !!a.h && a.h === b.h && (a.c.indexOf(b.c) >= 0 || b.c.indexOf(a.c) >= 0);
    return a.m.some(function (w) { return b.m.indexOf(w) >= 0; });
  }
  function possibles(S) {
    var g = new Map(), ok = new Set(), saisies = new Set(typeof SEED_EVENTS !== "undefined" ? SEED_EVENTS : []);   // sorties saisies à la main, sans « source » : dedupe.js les compare aussi
    S.forEach(function (e) {
      if (!e.date || !e.id || (!e.source && !saisies.has(e))) return;
      var k = e.date + "|" + e.city, l = g.get(k); if (l) l.push(e); else g.set(k, [e]);
    });
    g.forEach(function (l) {
      if (l.length < 2 || l.length > 3000) return;   // dedupe.js passe aussi ces groupes
      var t = [];
      l.forEach(function (e) { if (+e.lat && +e.lng === +e.lng) t.push({ e: e, lat: +e.lat, lng: +e.lng, h: (e.time || "").slice(0, 5) }); });
      t.sort(function (a, b) { return a.lat - b.lat; });
      for (var i = 0; i < t.length; i++) for (var j = i + 1; j < t.length && t[j].lat - t[i].lat < 0.0042; j++) {
        var a = t[i], b = t[j];
        if (a.ok && b.ok || a.h && b.h && a.h !== b.h || loin(a, b) || !parents(a, b)) continue;
        if (!a.ok) { a.ok = 1; ok.add(a.e); } if (!b.ok) { b.ok = 1; ok.add(b.e); }
      }
    });
    return S.filter(function (e) { return ok.has(e); });
  }
  allEvents = function () { return montre || tout.apply(this, arguments); }; // eslint-disable-line no-global-assign
  // dedupe.js s'est installé entre-temps au-dessus de la fonction précédente ; photo-verifiee.js ne s'installe qu'après (« load »)
  document.addEventListener("DOMContentLoaded", function () {
    var doublons = allEvents;
    allEvents = function () { // eslint-disable-line no-global-assign
      var L = tout.apply(this, arguments), S = L.filter(sortie);
      if (!vus || vus.length !== S.length || S.some(function (e, i) { return e !== vus[i]; })) {
        var P = possibles(S), G, garde; caches = new Set(); vus = S;
        // dedupe.js ne recalcule que si la LONGUEUR de la liste change : une case vide (qu'il ignore) évite qu'il ressorte un ancien résultat
        if (P.length === longueur) P.push(null); longueur = P.length;
        montre = P; try { G = doublons(); } catch (x) { vus = null; G = P; } finally { montre = null; }
        if (G.length !== P.length) { garde = new Set(G); P.forEach(function (e) { if (e && !garde.has(e)) caches.add(cle(e)); }); }
      }
      if (!caches.size) return L;
      return L.filter(function (e) { return !(sortie(e) && e.id && caches.has(cle(e))); });
    };
  });
})();
