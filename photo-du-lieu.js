// ---- Vraies photos pour les bars et pour les événements (22 déc. 2026) ----
// Complète photo-verifiee.js, sans le modifier ni toucher aux données des robots :
//  1. BARS : photo officielle (offices de tourisme, DATAtourisme) regardée une par une, voir photos-lieux-plus.json ;
//  2. ÉVÉNEMENTS qui n'ont qu'une illustration : si l'événement a lieu dans un endroit dont la vraie photo a déjà été
//     contrôlée à l'œil (photos-controlees/), même nom et à moins de 400 m, on montre cet endroit ;
//  3. SALLES : photo de la salle regardée une par une, voir « salles » dans photos-lieux-plus.json ;
//  4. QUARTIER : à la place d'un dessin, une place, un jardin ou un pont contrôlé à l'œil à moins de 500 m, annoncé « Quartier : … » (28 déc. 2026).
// Une vraie affiche d'événement n'est jamais remplacée. La source est toujours indiquée.
// À placer juste après photo-verifiee.js. POUR ANNULER : retirer la ligne <script src="photo-du-lieu.js"> dans index.html.
(function () {
  "use strict";
  var R = window.WzPhotoRegles;
  if (!R || !window.fetch || window.__wzPhotoDuLieu) return;
  window.__wzPhotoDuLieu = true;
  var avant = window.fetch, RE = /\/data\/(events|bars)(?:-vite)?\/([^\/]+?)(\.soon)?\.json$/;
  var plusP = null, lieuxP = {};
  function lire(u) {   // __wzListes : listes partagées avec photo-verifiee.js, demandées une seule fois
    var L = window.__wzListes = window.__wzListes || {};
    return L[u] || (L[u] = avant.call(window, u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }));
  }
  function prete(v) { return window.__wzPhotosPretes ? window.__wzPhotosPretes(v) : Promise.resolve(null); }   // le petit fichier de la ville (photos-pretes.js), ou null
  function plus(v) {
    return prete(v).then(function (d) {
      if (d) { var b = {}, s = {}; b[v] = d.b; s[v] = d.s; return { bars: b, salles: s }; }
      return plusP || (plusP = lire("/photos-lieux-plus.json").then(function (x) { return x || {}; }));
    });
  }
  function cle(t) {
    return R.fold(t).replace(/œ/g, "oe").replace(/\bst\b/g, "saint").replace(/\bste\b/g, "sainte").split(/[^a-z0-9]+/)
      .filter(function (w) { return w && !/^(le|la|les|l|de|du|des|d|et|a|au|aux|en)$/.test(w); }).join(" ");
  }
  function metres(a, b) {
    var r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((+a.lat + +b.lat) / 2 * r), y = (b.lat - a.lat) * r;
    return Math.sqrt(x * x + y * y) * 6371000;
  }
  // lieux dont la photo a été contrôlée à l'œil, rangés par nom
  function lieux(v) {
    if (!lieuxP[v]) lieuxP[v] = prete(v).then(function (d) {
      if (d) { var ids = {}; Object.keys(d.v).forEach(function (id) { ids[id] = d.v[id].file; }); return [{ items: d.v }, { valide: ids }]; }
      return Promise.all([lire("/data/photos-verifiees/" + encodeURIComponent(v) + ".json"), lire("/photos-controlees/" + encodeURIComponent(v) + ".json")]);
    }).then(function (x) {
        var it = (x[0] && x[0].items) || {}, ok = (x[1] && x[1].valide) || {}, m = {};
        Object.keys(ok).forEach(function (id) {
          var p = it[id]; if (!p || !p.u || p.file !== ok[id] || !isFinite(p.lat)) return;
          p.id = id.replace("ess-wd-", "");
          var k = cle(p.titre); if (k) (m[k] = m[k] || []).push(p);
        });
        return m;
      });
    return lieuxP[v];
  }
  function credit(p) {
    var s = [p.auteur, p.licence].filter(Boolean).join(", "), h = p.how || "", f = p.file || "";
    return "Photo du lieu : " + (s ? s + " · " : "") + (/mapillary/i.test(h) ? "Mapillary" : /datatourisme/i.test(h) ? "DATAtourisme" : /^idf:/.test(f) ? "Région Île-de-France" : "Wikimedia Commons");
  }
  function poser(ev, u, c, page) {
    ev.photo = u; ev.photoCredit = c; ev.photoPage = page || ""; ev.photoVenue = true; ev.__wzPh = 1;
    delete ev.photoGeneric; delete ev.photoAmbiance; delete ev.photoNeutral; delete ev.photoCommune;
  }
  function illustre(ev) { return !ev.photo || ev.photoGeneric || ev.photoAmbiance || ev.photoNeutral; }
  // « 2 rue Antoine Martin Musée Crozatier, Le Puy » : l'adresse passe avant le nom du lieu. On cherche le nom complet
  // d'un lieu contrôlé dans l'adresse (déc. 2026). Refusés : « rue du Château X » (c'est la rue, pas le château), et une
  // place ou un quai, sauf pour ce qui se passe dehors (le Musée de Valence n'est pas la place des Ormeaux).
  var VOIE = /^(place|rue|quai|cours|square|esplanade|avenue|boulevard|pont|allee|allees|promenade|parvis|port|quartier)\b/;
  var AVANT = /\b(rue|avenue|boulevard|chemin|route|impasse|allee|allees|parking|place|quai|square|montee|passage|cote|pres|face|devant|derriere)$/;
  function nomDansAdresse(ev, m) {
    var dehors = /^(Marché|Brocante|Festival)$/.test(ev.category), bouts = String(ev.place || "").split(",").map(cle), best = null;
    Object.keys(m).forEach(function (k) {
      if (k.indexOf(" ") < 0 || (VOIE.test(k) && !dehors)) return;
      var ici = bouts.some(function (b) { var i = (" " + b + " ").indexOf(" " + k + " "); return i >= 0 && !AVANT.test(b.slice(0, i).trim()); });
      if (!ici || (best && best.k.length >= k.length)) return;
      m[k].forEach(function (p) { var x = metres(ev, p); if (x < 400 && (!best || best.k !== k || x < best.x)) best = { x: x, p: p, k: k }; });
    });
    return best;
  }
  // Ni l'événement ni sa salle : la fiche le dit, l'image porte « Quartier : <nom> », et la photo compte toujours comme une illustration.
  // Seulement des endroits où l'on passe à pied, sur Wikimedia Commons (auteur et licence connus). Un des trois plus proches, toujours le même pour un même événement.
  var DEHORS = /^(place|placette|square|jardin|parc|pont|port|vieux port|quai|fontaine|cathedrale|basilique|esplanade|promenade|plage|phare|tour|porte|remparts|cours|beffroi)\b/, PAS_DEHORS = /\b(musee|cimetiere|centre commercial|parking|gare)\b/;
  // photos justes mais laides, vides ou trop étirées pour illustrer un quartier (parking, rond-point, travaux…), ou pas encore regardées (28/12/2026)
  var LAIDES = " Q107751641 Q19407182 Q105734780 Q14629222 Q97782675 Q125765588 Q116143981 Q3390418 Q105106677 Q114853219 Q139741852 Q3390335 Q110958473 Q22976829 Q65155752 Q105732097 Q108428270 Q66232791 Q105962256 Q108433053 Q125546226 Q3390499 Q116143991 Q61455064 Q105106671 Q105106669 Q65096269 Q58030906 Q57840803 Q141534863 Q97066194 Q75205256 Q39075635 Q57415551 Q1810430 Q105734008 Q21795323 Q3396554 Q3390246 Q22934157 Q17355461 Q18221741 Q109660329 Q14629239 Q3390323 Q20127530 Q113474406 Q105950459 dt-place-d6adca48-8a13-3910-ba23-48cf6f99f1c5 Q130475916 Q3396916 Q116503667 Q61986949 Q3390183 Q141566497 Q125953313 Q127869704 Q60617610 Q136379146 Q118495411 Q116144052 Q3389920 Q3397218 ";
  // position douteuse : « divers lieux », aucune adresse (« Béziers, Béziers », « En Côte-d'Or, Dijon »), ou un point que 3 rues ou plus de la ville se partagent (centre par défaut).
  // On ne sait pas dans quel quartier c'est : le dessin reste.
  function rue(p) {
    var x = R.fold(p).match(/\b(rue|avenue|boulevard|bd|place|quai|allees?|cours|chemin|impasse|promenade|square|route|esplanade|passage)\s+(.*)$/);
    return x ? x[2].replace(/[^a-z ]/g, " ").split(/\s+/).filter(function (w) { return w.length > 3; }).slice(0, 2).join(" ") : "";
  }
  function pointsPartages(liste) {
    var g = {};
    liste.forEach(function (e) { var r = e && !e.isPlace && rue(e.place); if (r) { var k = e.lat + "," + e.lng; (g[k] = g[k] || {})[r] = 1; } });
    return function (e) { return Object.keys(g[e.lat + "," + e.lng] || {}).length >= 3; };
  }
  function vague(p) {
    var b = String(p || "").replace(/,\s*France\s*$/i, "").split(",").map(function (x) { return cle(x.replace(/\b\d{5}\b/, "")); }).filter(Boolean);
    return !b.length || /^\s*(en|dans) /i.test(p) || /\b(divers|differents|plusieurs) (lieux|sites|endroits)\b/.test(R.fold(p)) || b.every(function (x) { return x === b[b.length - 1]; });
  }
  // les endroits possibles d'une ville, triés une seule fois : les relire pour chaque sortie marquait un à-coup au premier défilement
  var DEHORS_DE = new Map();
  function dehors(m) {
    var l = DEHORS_DE.get(m); if (l) return l;
    l = [];
    Object.keys(m).forEach(function (k) {
      m[k].forEach(function (p) {
        var t = R.fold(p.titre);
        if (!DEHORS.test(t) || PAS_DEHORS.test(t) || !/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(p.u) || !p.auteur || !p.licence || /int(%C3%A9|e)rieur|interior|[_-]nef[_-]|crypt/i.test(p.u) || LAIDES.indexOf(" " + p.id + " ") >= 0) return;
        l.push(p);
      });
    });
    DEHORS_DE.set(m, l); return l;
  }
  // Marché, brocante, exposition : l'image d'ambiance est la halle ou le musée d'une AUTRE ville ; une place contrôlée tout près est plus juste (30/12/2026).
  // Sport, soirée ou concert : seulement si l'ambiance ne correspond pas (R.ambianceJuste), jamais une image choisie par l'organisateur.
  function halleDAilleurs(ev) { return !!ev.photoAmbiance && !R.ambianceJuste(ev) && (!/^(Sport|Soirée|Musique)$/.test(ev.category) || /^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(ev.photo)); }
  function quartier(ev, m) {
    var l = [];
    dehors(m).forEach(function (p) { var x = metres(ev, p); if (x <= 500) l.push({ x: x, p: p }); });
    if (!l.length) return false;
    l = l.sort(function (a, b) { return a.x - b.x; }).slice(0, 3);
    var n = 0; String(ev.title || ev.id).split("").forEach(function (c) { n = (n * 31 + c.charCodeAt(0)) >>> 0; });
    var p = l[n % l.length].p;
    ev.photo = p.u + (p.u.indexOf("?") < 0 ? "?" : "&") + "wz=quartier";   // adresse à part : la fiche de la place elle-même garde sa photo sans cette mention
    ev.photoCredit = "Photo du quartier (" + p.titre + "), pas de l'événement · " + p.auteur + ", " + p.licence + " · Wikimedia Commons";
    ev.photoPage = p.page || ""; ev.photoGeneric = true; ev.photoQuartier = true; delete ev.photoNeutral; delete ev.photoAmbiance;
    if (window.__wzMentionPhoto) window.__wzMentionPhoto(ev.photo, "Quartier : " + p.titre);
    return true;
  }
  function appliquer(liste, genre, v, d, m) {
    var bars = (d.bars && d.bars[v]) || {}, salles = (d.salles && d.salles[v]) || [], partage = genre === "events" ? pointsPartages(liste) : null;
    liste.forEach(function (ev) {
      if (!ev || !illustre(ev)) return;
      if (genre === "bars") {
        var b = bars[ev.id];
        if (b) { poser(ev, b.u, "Photo : " + [b.a, b.s].filter(Boolean).join(" · ") + " (DATAtourisme)"); delete ev.photoVenue; }
        return;
      }
      if (ev.isPlace || !isFinite(ev.lat) || !ev.lat) return;
      var k = cle(String(ev.place || "").split(",")[0]), best = null;
      (m[k] || []).forEach(function (p) { var x = metres(ev, p); if (x < 400 && (!best || x < best.x)) best = { x: x, p: p }; });
      if (!best) best = nomDansAdresse(ev, m);
      if (best) { poser(ev, best.p.u, credit(best.p), best.p.page); return; }
      for (var i = 0; i < salles.length; i++) {
        var s = salles[i];
        if (metres(ev, s) > (s.r || 60)) continue;
        if (s.m && cle(ev.place).indexOf(s.m) < 0) continue;     // plusieurs lieux à la même adresse : le nom doit y être
        poser(ev, s.u, "Photo du lieu : " + s.c, s.p); return;
      }
      if ((ev.photoNeutral || halleDAilleurs(ev)) && !vague(ev.place) && !partage(ev)) quartier(ev, m);
    });
  }
  window.fetch = function (input) {
    var url = typeof input === "string" ? input : (input && input.url) || "", c = "";
    try { var U = new URL(url, location.href); if (U.origin === location.origin) c = U.pathname; } catch (e) {}
    var p = avant.apply(window, arguments), t = c.match(RE);
    if (!t) return p;
    var v = decodeURIComponent(t[2]), pret = Promise.all([plus(v), t[1] === "events" ? lieux(v) : {}]);
    return p.then(function (r) {
      try {
        var j = r.json.bind(r);
        r.json = function () { return Promise.all([j(), pret]).then(function (a) { try { if (Array.isArray(a[0])) appliquer(a[0], t[1], v, a[1][0], a[1][1]); } catch (e) {} return a[0]; }); };
      } catch (e) {}
      return r;
    });
  };
})();
