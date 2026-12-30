/* Whazup — Soirées rangées dans l'ordre : par jour, puis par heure (soirée d'abord), avec titres de jour. */
// date du jour à Paris et règle « Ce soir » (lot 2A) : mêmes règles partout, même si ce fichier se charge avant app.js
window.__wzIsoDay = window.__wzIsoDay || function (n) {
  n = n || 0;
  if (typeof window.__wzParisIso === "function") return window.__wzParisIso(n);
  try {
    var p = {};
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return new Date(Date.UTC(+p.year, +p.month - 1, +p.day + n)).toISOString().slice(0, 10);
  } catch (e) { var l = new Date(); return new Date(Date.UTC(l.getFullYear(), l.getMonth(), l.getDate() + n)).toISOString().slice(0, 10); }
};
// « Ce soir » = aujourd'hui (Paris), début à 17 h ou après, ou heure de fin après 18 h (« 14:00-23:00 »).
// Sans heure, ou à « 00:00 » (heure inconnue) : pas dans « Ce soir » (toujours visible dans « Aujourd'hui »).
window.__wzIsTonight = window.__wzIsTonight || function (ev, today) {
  if (!ev || ev.isPlace || ev.date !== (today || window.__wzIsoDay(0))) return false;
  var t = String(ev.time || ""), re = /(\d{1,2})\s*[:h]\s*(\d{2})?/g, m, hm = [];
  while ((m = re.exec(t)) && hm.length < 2) { var h = +m[1], mi = +(m[2] || 0); if (h < 24 && mi < 60) hm.push(h * 60 + mi); }
  if (!hm.length || /^\s*00:00\s*$/.test(t)) return false;
  if (hm[0] >= 17 * 60) return true;
  if (hm.length > 1) { var end = hm[1] <= hm[0] ? hm[1] + 1440 : hm[1]; return end > 18 * 60; }
  return false;
};
(function () {
  "use strict";
  try { if (typeof CATEGORY_LABELS === "object") CATEGORY_LABELS["Soirée"] = "Soirées"; } catch (e) {}

  try { // Soirées juste après Musique
    var ci = CATEGORIES.indexOf("Soirée");
    if (ci > 1) { CATEGORIES.splice(ci, 1); CATEGORIES.splice(CATEGORIES.indexOf("Musique") + 1, 0, "Soirée"); }
  } catch (e) {}

  try { // nouvelle rubrique « Spectacles » et nom clair pour « Expo »
    var si = CATEGORIES.indexOf("Soirée");
    if (CATEGORIES.indexOf("Spectacles") < 0) CATEGORIES.splice(si + 1, 0, "Spectacles");
    CATEGORY_COLORS["Spectacles"] = "#7B4FD6";
    CATEGORY_ICONS["Spectacles"] = "🎭";
    CATEGORY_LABELS["Expo"] = "Expos & visites";
    // « Famille » (enfants, contes, Halloween…) juste après Spectacles ; « Autres sorties » (l'ancien « Divers ») avant « Bons plans »
    if (CATEGORIES.indexOf("Famille") < 0) CATEGORIES.splice(CATEGORIES.indexOf("Spectacles") + 1, 0, "Famille");
    var bp = CATEGORIES.indexOf("Bons plans");
    if (CATEGORIES.indexOf("Divers") < 0) { if (bp < 0) CATEGORIES.push("Divers"); else CATEGORIES.splice(bp, 0, "Divers"); }
    CATEGORY_COLORS["Famille"] = "#F2A93B"; CATEGORY_ICONS["Famille"] = "👨‍👩‍👧";
    CATEGORY_COLORS["Divers"] = "#6E86A6"; CATEGORY_ICONS["Divers"] = "✨"; CATEGORY_LABELS["Divers"] = "Autres sorties";
  } catch (e) {}

  var NIGHT = ["Soirée", "Musique", "Bar"];
  function rank(ev) { // 0 = vraie soirée (20h-5h), 1 = début de soirée, 2 = le reste
    var t = ev.time ? parseInt(String(ev.time).split(":")[0], 10) : NaN;
    if (!isNaN(t) && (t >= 20 || t < 5)) return 0;
    if (!isNaN(t) && t >= 17) return 1;
    return 2;
  }

  function nightKey(t) {
    if (!t) return 200;
    var h = parseInt(String(t).split(":")[0], 10), m = parseInt(String(t).split(":")[1] || "0", 10);
    if (isNaN(h)) return 200;
    var k;
    if (h >= 18) k = h - 18; else if (h < 5) k = h + 6; else k = 100 + h;
    return k * 60 + (isNaN(m) ? 0 : m);
  }
  // marchés et brocantes du matin : après les sorties de la journée et de la soirée
  function dayKey(ev) {
    var k = plainKey(ev.time);
    if ((ev.category === "Marché" || ev.category === "Brocante") && k < 9 * 60) k += 3000;
    return k;
  }
  function plainKey(t) {
    if (!t) return 9999;
    var h = parseInt(String(t).split(":")[0], 10), m = parseInt(String(t).split(":")[1] || "0", 10);
    return isNaN(h) ? 9999 : h * 60 + (isNaN(m) ? 0 : m);
  }

  // qualité de la photo : 0 = vraie photo (affiche, artiste, office de tourisme), 1 = photo du lieu, 2 = illustration ou rien
  function photoTier(ev) {
    if (!ev || ev.isPlace) return 0;
    if (!ev.photo || ev.photoGeneric) return 2;
    return ev.photoVenue ? 1 : 0;
  }
  // lieux (musées, sites à voir) : les plus célèbres d'abord (donc les plus sûrs d'avoir une belle photo), puis ceux qui ont une vraie photo
  var FAMOUS = /louvre|orsay|pompidou|orangerie|rodin|quai branly|picasso|carnavalet|cluny|grand palais|arts decoratifs|palais de tokyo|petit palais|cite des sciences|louis vuitton|invalides|armee|jacquemart|marmottan|guimet|musee de l.homme|arts et metiers|palais de la decouverte|sainte.chapelle|pantheon|arc de triomphe|tour eiffel|notre.dame|sacre.coeur|opera garnier|conciergerie|catacombes|moulin rouge|chateau de versailles|fondation cartier|bourse de commerce|centre pompidou|mucem|fabre|beaux.arts|confluences|cathedrale|basilique|musee d.orsay/;
  var PLIS = new Map();   // titres et lieux sans accents, gardés : le tri les redemande des milliers de fois
  function fold(t) {
    t = String(t || ""); var v = PLIS.get(t);
    if (v === undefined) { if (PLIS.size > 40000) PLIS.clear(); PLIS.set(t, v = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()); }
    return v;
  }
  function fame(ev) { return FAMOUS.test(fold(ev.title)) ? 0 : 1; }
  function placePhoto(ev) { return (!ev.photo || ev.photoGeneric) ? 2 : (ev.photoVenue ? 1 : 0); }
  // moment de la journée : 0 matin, 1 après-midi, 2 soirée, 3 marchés du matin et sans heure (toujours en dernier)
  function dayBucket(ev) {
    var k = dayKey(ev);
    if (k >= 3000) return 3;
    return k < 720 ? 0 : k < 1020 ? 1 : 2;
  }

  // contrôle de cohérence : un événement n'apparaît dans Marché / Expos / Brocante que si son titre colle vraiment
  var CATQ = {
    "Marché": { yes: /\bmarch(e|es)\b|foire|puces|producteur|vide.?grenier|brocante|artisan|noel|bio\b|halles/, no: /marche (nordique|culturelle|sportive|aquatique|active|d.eveil)|photograph|dictionnaire|theatre|guerre des|reseau lux|sport seniors/ },
    "Brocante": { yes: /brocante|vide.?grenier|troc|bourse|puces|vente|braderie|occasion|seconde main|friperie|echange/, no: /exposition|\bexpo\b|atelier/ },
    "Expo": { yes: /expo|visite|musee|galerie|vernissage|parcours|patrimoine|accrochage|collection|retrospective|biennale|photo|peinture|sculpture|art\b|artiste|decouverte|balade|promenade|monument|jardin/, no: /atelier|\bjeux?\b|\bia\b|genealogie|conference|couture|reparation|initiation|yoga|cours\b|stage|resistances/ }
  };
  function catOk(ev, cat) {
    if (!ev || ev.isPlace) return true;
    var q = CATQ[cat]; if (!q) return true;
    var t = fold(ev.title);
    if (q.no && q.no.test(t)) return false;
    return q.yes.test(t);
  }
  window.__wzCatOk = catOk;

  var F = window.__wzF = { when: null, kind: null, free: false };
  var KINDS = {
    club: /\bclub\b|\bdj\b|party|\brave\b|techno|\bhouse\b|electro|clubbing|\bafters?\b|\bnuit\b|night|disco|boiler/i,
    concert: /concert|\blive\b|showcase|\btour\b|acoustic|\bjazz\b|\brock\b|\brap\b|hip.?hop|release party/i,
    bar: /\bbar\b|ap[ée]ro|afterwork|pub\b|karaok|quiz|happy hour|guinguette|cocktail/i
  };
  var SKINDS = {
    humour: /humou?r|one.?man|one.?woman|stand.?up|comedy|humoriste|sketch|\bdr[oô]le|imitat|seul en sc[eè]ne/i,
    theatre: /th[eé][aâ]tre|pi[eè]ce|com[eé]die|moli[eè]re|trag[eé]die|vaudeville|dramatique/i,
    danse: /danse|ballet|chor[eé]graph|flamenco|hip.?hop/i,
    cirque: /cirque|magie|magicien|acrobat|marionnette|cabaret|illusion/i,
    enfants: /enfant|jeune public|famille|petits|\bconte|des \d+ ans|b[eé]b[eé]/i
  };
  function mode() { var c = state.selectedCategories; if (!(c && c.size === 1)) return null; return c.has("Soirée") ? "Soirée" : c.has("Spectacles") ? "Spectacles" : null; }
  function soireeOnly() { return mode() === "Soirée"; }
  function passF(ev) {
    var md = mode();
    if (!md || ev.isPlace) return true;
    var t = window.__wzIsoDay(0), tm = window.__wzIsoDay(1);
    if (F.when === "tonight" && !window.__wzIsTonight(ev, t)) return false;
    if (F.when === "tomorrow" && ev.date !== tm) return false;
    if (F.when === "weekend") {
      var wd = new Date(ev.date + "T12:00:00").getDay(), lim = window.__wzIsoDay(7);
      if (!(ev.date >= t && ev.date <= lim && (wd === 5 || wd === 6 || wd === 0))) return false;
    }
    var txt = (ev.title || "") + " " + (ev.place || "");
    if (md === "Soirée" && F.kind && KINDS[F.kind] && !KINDS[F.kind].test(txt)) return false;
    if (md === "Spectacles" && F.kind && SKINDS[F.kind] && !(ev.kind === F.kind || SKINDS[F.kind].test(txt))) return false;
    if (F.free && typeof eventPriceType === "function" && eventPriceType(ev) !== "free") return false;
    return true;
  }

  // ---- ce qui est fini, ce qui est encore ouvert (22/12/2026) ----
  // Avant : tout ce qui avait commencé depuis plus de 2 h disparaissait de la liste, même une expo ouverte jusqu'à 18 h,
  // et même en regardant « Demain » ou une autre date. La moitié des sorties annoncées manquait l'après-midi.
  var REC = window.WzRecurrence;
  function min(t) { var m = /^(\d{1,2}):(\d{2})/.exec(String(t || "")); return m ? +m[1] * 60 + +m[2] : null; }
  function multi(ev) { try { return !!(REC && !ev.isPlace && (REC.ranges(ev) || REC.jours(ev))); } catch (e) { return false; } }
  // état d'une sortie datée d'aujourd'hui : "" (à venir ou heure inconnue), "ouverte", "commencee", "finie"
  function etat(ev) {
    if (!ev || ev.isPlace || !ev.date || ev.date !== window.__wzIsoDay(0)) return "";
    var h = ev.horaires || {}, d = !ev.time || ev.time === "00:00" ? min(h.debut) : min(ev.time), f = min(h.fin);
    if (f === null) { var m = /\d{1,2}:\d{2}\s*[-–]\s*(\d{1,2}:\d{2})/.exec(String(ev.time || "")); if (m) f = min(m[1]); }
    if (d === null) return "";
    var n = new Date(), now = n.getHours() * 60 + n.getMinutes();
    if (f !== null && f !== d) { if (f > d && f <= now) return "finie"; return d <= now ? "ouverte" : ""; }   // f < d : finit après minuit
    return d < now - 120 ? "finie" : d < now - 15 ? "commencee" : "";
  }
  // jour sous lequel la sortie est montrée pour la période choisie ; null = plus rien à montrer
  function jourAffiche(ev, p) {
    if (!ev || ev.isPlace || !ev.date) return ev && ev.date;
    var auj = window.__wzIsoDay(0), m = multi(ev), j = ev.date, a = null, b = null, r;
    if (p && /^\d{4}-\d{2}-\d{2}$/.test(p)) a = b = p;
    else if (p === "tomorrow") a = b = window.__wzIsoDay(1);
    else if (p === "wz-weekend" && window.__wzWeekend) { var w = window.__wzWeekend(); a = w[0]; b = w[w.length - 1]; }
    else if ((r = /^range:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/.exec(p || ""))) { a = r[1]; b = r[2]; }
    else if (p) return j === auj && etat(ev) === "finie" ? null : j;                 // aujourd'hui, ce soir
    var depart = a && a > j ? a : j;
    if (depart === auj && etat(ev) === "finie") { if (!m) return null; depart = window.__wzIsoDay(1); }
    if (!m) return j;
    try { j = REC.nextOpening(ev, depart); } catch (e) { return ev.date; }
    return j && (!b || j <= b) ? j : null;
  }
  window.__wzJourAffiche = jourAffiche;
  window.__wzSortiesAvant = function (l) {
    var s = [], li = [];
    l.forEach(function (e) { (e && !e.isPlace && e.date ? s : li).push(e); });
    return s.concat(li);
  };
  // nombre de sorties réellement montrées pour une période (boutons « Aujourd'hui », « Ce soir »… et titre de la liste)
  window.__wzCompte = function (events, p) {
    var auj = window.__wzIsoDay(0), cats = state.selectedCategories, c = cats && cats.size === 1 ? Array.from(cats)[0] : "", n = 0;
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (ev.isPlace || !ev.date || ev.date < auj || !matchesPeriod(ev, p) || (c && !catOk(ev, c))) continue;
      if (jourAffiche(ev, p)) n++;
    }
    return n;
  };
  // rang dans la journée : à venir, puis ouvert en ce moment, puis déjà commencé, puis expos longues, puis « Autres sorties »
  function rang(ev, cats) {
    if (ev.isPlace) return 0;
    var e = etat(ev);
    return (ev.category === "Divers" && !(cats && cats.has("Divers")) ? 8 : 0) + (ev.wzLong ? 4 : 0) + (e === "commencee" ? 2 : e === "ouverte" ? 1 : 0);
  }

  function install() {
    // appelé par home-polish.js (après le filtre de période, avant la coupe « Voir plus »)
    window.__wzReorder = function (all) {
      if (!Array.isArray(all)) return all;
      var cats = state.selectedCategories;
      var nightMode = cats && cats.size > 0 && Array.from(cats).every(function (c) { return NIGHT.indexOf(c) >= 0; });
      var loin = window.__nvLoin && (state.selectedPeriod === "today" || state.selectedPeriod === "wz-tonight");
      return all
        .filter(passF)
        .filter(function (ev) { if (cats && cats.size === 1) return catOk(ev, Array.from(cats)[0]); return true; })
        .map(function (ev) {
          // « Autres sorties » : montrées aussi dans « Tout », à la fin de chaque journée (il y a de vraies pièces et expos dedans)
          if (ev.isPlace || !ev.date) return ev;
          var p = state.selectedPeriod, j = jourAffiche(ev, p);
          if (!j) return null;                                              // fini
          if (j === ev.date || (p && p !== "wz-weekend")) return ev;         // jour précis et calendrier : multi-day-dates.js s'en charge
          return Object.assign({}, ev, { date: j, wzLong: true });
        })
        .filter(Boolean)
        .filter(function (ev) { return !(nightMode && !ev.isPlace && !ev.time && ev.source === "paris-opendata"); })
        // chaque critère est calculé une fois par sortie, pas à chaque comparaison (environ 100 000 à Paris)
        .map(function (ev) {
          var lieu = !!ev.isPlace, soir = nightMode;
          return { ev: ev, lieu: lieu, date: !lieu && ev.date ? ev.date : "9999-99-99", fame: lieu && !soir ? fame(ev) : 0, pp: lieu && !soir ? placePhoto(ev) : 0, loin: loin ? window.__nvLoin(ev) : 0, voisine: !!ev.wzVoisine,
            rang: rang(ev, cats), moment: soir ? rank(ev) : dayBucket(ev), photo: photoTier(ev), heure: soir ? nightKey(ev.time) : dayKey(ev), km: ev.distance || 0 };
        })
        .sort(function (a, b) {
          if (a.date !== b.date) return a.date < b.date ? -1 : 1;
          if (a.lieu && b.lieu && !nightMode) {
            if (a.fame !== b.fame) return a.fame - b.fame;
            if (a.pp !== b.pp) return a.pp - b.pp;
          }
          var lo = a.loin - b.loin; if (lo) return lo;   // nouveau/ameliorations.js : tout près d'abord
          if (a.voisine !== b.voisine) return a.voisine ? 1 : -1;   // le même jour, les sorties de la ville avant les concerts de la grande ville proche
          if (!a.lieu && !b.lieu && a.rang !== b.rang) return a.rang - b.rang;
          if (a.moment !== b.moment) return a.moment - b.moment;
          if (a.photo !== b.photo) return a.photo - b.photo;   // à moment égal, les événements avec une vraie photo d'abord
          if (a.heure !== b.heure) return a.heure - b.heure;
          return a.km - b.km;
        })
        .map(function (x) { return x.ev; });
    };
    // séries répétitives (ex. « Les Samedis en Famille · Crèche A / B / C… » avec la même photo) :
    // on en montre 2 par jour et le reste passe en fin de journée, pour ne pas noyer le reste
    var baseReorder = window.__wzReorder;
    // gardés comme les titres sans accents : la liste est refaite plusieurs fois avec les mêmes sorties
    function garde(f) { var m = new Map(); return function (t) { t = String(t || ""); var v = m.get(t); if (v === undefined) { if (m.size > 40000) m.clear(); m.set(t, v = f(fold(t))); } return v; }; }
    var colle = garde(function (t) { return t.replace(/[^a-z0-9]+/g, ""); }), debut = garde(function (t) { return t.split(/ [·\-–:|] /)[0].trim().slice(0, 40); });
    function spread(list) {
      if (!Array.isArray(list)) return list;
      var out = [], keep = [], over = [], curDay = null, c1 = {}, c2 = {};
      function flush() { out.push.apply(out, keep); out.push.apply(out, over); keep = []; over = []; c1 = {}; c2 = {}; }
      var dupSeen = {};
      list.forEach(function (ev) {
        // même événement présent deux fois (même titre, même lieu, même jour, même heure) : une seule carte
        if (!ev.isPlace && ev.date) {
          var dk = colle(ev.title).slice(0, 45) + "|" + colle(ev.place).slice(0, 20) + "|" + ev.date + "|" + (ev.time || "");
          if (dupSeen[dk]) return;
          dupSeen[dk] = 1;
        }
        var day = !ev.isPlace && ev.date ? ev.date : "~";
        if (day !== curDay) { flush(); curDay = day; }
        if (ev.isPlace || !ev.date) {
          var fm = fold(ev.title).match(FAMOUS);
          if (ev.isPlace && fm) { var fk = "F:" + fm[0]; if (c1[fk]) { over.push(ev); return; } c1[fk] = 1; }
          keep.push(ev); return;
        }
        var pre = debut(ev.title);
        var ph = ev.photo ? String(ev.photo).split("?")[0] : "";
        var k1 = pre + "|" + ev.date, k2 = ph ? ph + "|" + ev.date : "";
        c1[k1] = (c1[k1] || 0) + 1; if (k2) c2[k2] = (c2[k2] || 0) + 1;
        if (c1[k1] > 2 || (k2 && c2[k2] > 3)) over.push(ev); else keep.push(ev);
      });
      flush();
      return out;
    }
    window.__wzReorder = function (all) { return spread(baseReorder(all)); };
    setInterval(function () {
      try {
        var ev = allEvents(), has = {};
        ev.forEach(function (e) { has[e.category] = 1; });
        document.querySelectorAll(".quick-cat").forEach(function (b) {
          var t = (b.textContent || "").trim();
          if (/Bons plans/.test(t) && !has["Bons plans"]) b.style.display = "none";
        });
      } catch (e) {}
    }, 1500);
    return true;
  }

  function dayTitle(iso) {
    var now = new Date();
    var t = window.__wzIsoDay(0);
    var tm = window.__wzIsoDay(1);
    if (iso === t) return "Aujourd’hui";
    if (iso === tm) return "Demain";
    var dd = new Date(iso + "T12:00:00"), o = { weekday: "long", day: "numeric", month: "long" };
    if (Math.abs(dd - now) > 150 * 86400000) o.year = "numeric";
    var s = dd.toLocaleDateString("fr-FR", o);
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function addBar() {
    var old = document.getElementById("wz-filters"); if (old) old.remove();
    var md = mode();
    if (!md) return;
    var fe = document.getElementById("event-list-featured"), li = document.getElementById("event-list");
    var anchor = (fe && li) ? ((fe.compareDocumentPosition(li) & 4) ? fe : li) : (fe || li);
    if (!anchor) return;
    var rows = [
      { key: "when", opts: [["tonight", "Ce soir"], ["tomorrow", "Demain"], ["weekend", "Ce week-end"]] },
      { key: "kind", opts: md === "Spectacles"
        ? [["humour", "😂 Humour"], ["theatre", "Théâtre"], ["danse", "Danse"], ["cirque", "Cirque & magie"], ["enfants", "En famille"]]
        : [["club", "Clubs & DJ"], ["bar", "Bars & afters"]] },
      { key: "free", opts: [[true, "Gratuit"]] }
    ];
    var box = document.createElement("div"); box.id = "wz-filters";
    rows.forEach(function (r) {
      var row = document.createElement("div"); row.className = "wz-frow";
      r.opts.forEach(function (o) {
        var b = document.createElement("button"); b.type = "button";
        b.className = "wz-fbtn" + (F[r.key] === o[0] ? " on" : ""); b.textContent = o[1];
        b.onclick = function () { F[r.key] = (F[r.key] === o[0]) ? (r.key === "free" ? false : null) : o[0]; renderDiscover(); };
        row.appendChild(b);
      });
      box.appendChild(row);
    });
    anchor.parentNode.insertBefore(box, anchor);
  }

  var busy = false;
  function addHeaders() {
    var list = document.getElementById("event-list");
    if (!list || busy) return;
    busy = true;
    try { addBar(); } catch (e) {}
    try {
      list.querySelectorAll(".wz-day").forEach(function (n) { n.remove(); });
      var byId = {};
      (typeof allEvents === "function" ? allEvents() : []).forEach(function (e) { byId[e.id] = e; });
      var last = null, n = 0, undatedHdr = false;
      list.querySelectorAll(".event-card").forEach(function (card) {
        var ev = byId[card.dataset.id];
        if (!ev) return;
        // lieux / marchés réguliers (sans date) : leur propre titre, pour ne pas les ranger sous la dernière date
        if (ev.isPlace || !ev.date) {
          if (n > 0 && !undatedHdr) {
            undatedHdr = true;
            var h2 = document.createElement("div");
            h2.className = "wz-day";
            h2.textContent = "Ouvert toute l’année";
            card.parentNode.insertBefore(h2, card);
          }
          return;
        }
        var jour = jourAffiche(ev, state.selectedPeriod) || ev.date;
        if (jour !== last) {
          last = jour; n++;
          var h = document.createElement("div");
          h.className = "wz-day";
          h.textContent = dayTitle(jour);
          card.parentNode.insertBefore(h, card);
        }
      });
    } catch (e) {}
    busy = false;
  }

  var st = document.createElement("style");
  st.textContent = ".wz-day{position:sticky;top:58px;z-index:5;margin:18px 0 8px;padding:7px 12px;border-radius:10px;" +
    "font:700 13px/1.2 system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#fff;" +
    "background:linear-gradient(135deg,#F2864B,#E85D3D);width:fit-content;box-shadow:0 2px 8px rgba(0,0,0,.25)}";
  st.textContent += "html body.wz-v2 #view-discover > #wz-filters{order:7}#wz-filters{display:flex;flex-direction:column;gap:8px;margin:6px 0 10px}.wz-frow{display:flex;gap:8px;flex-wrap:wrap}" +
    ".wz-fbtn{padding:9px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.07);color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer}" +
    ".wz-fbtn.on{border:none;background:linear-gradient(135deg,#F2864B,#E85D3D);font-weight:700}";
  document.head.appendChild(st);

  var cs = document.createElement("style");
  cs.textContent =
    "html body #view-discover .quick-cat.active .quick-cat-circle{border:3px solid #F2864B !important;box-shadow:0 0 0 4px rgba(242,134,75,.28),0 10px 22px -6px rgba(242,134,75,.7) !important;transform:translateY(-3px) scale(1.1) !important}" +
    "html body #view-discover .quick-cat.active .quick-cat-label{color:#fff !important;font-weight:800 !important;border-bottom:3px solid #F2864B;padding-bottom:2px}" +
    "html body #view-discover .home-category-quickbar:has(.quick-cat.active) .quick-cat:not(.active){opacity:.45}" +
    "html body #view-discover .quick-cat.active .quick-cat-circle::after,#category-chips .cat-chip.active .cat-chip-circle::after{content:'✓';position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#F2864B;color:#fff;font:800 11px/18px system-ui;text-align:center;z-index:3}" +
    "html body #category-chips .cat-chip.active .cat-chip-circle{outline:3px solid #F2864B;outline-offset:1px;box-shadow:0 0 0 6px rgba(242,134,75,.28),0 8px 18px -4px rgba(242,134,75,.7) !important;transform:scale(1.12) !important;opacity:1 !important}" +
    "html body #category-chips .cat-chip.active .cat-chip-label{color:#fff !important;font-weight:800 !important;border-bottom:2px solid #F2864B}" +
    "html body #category-chips:has(.cat-chip.active) .cat-chip:not(.active){opacity:.45}";
  document.head.appendChild(cs);

  function boot() {
    install();
    var list = document.getElementById("event-list");
    if (!list) return setTimeout(boot, 500);
    var mo = new MutationObserver(function () { if (!busy) { mo.disconnect(); addHeaders(); mo.observe(list, { childList: true }); } });
    mo.observe(list, { childList: true });
    addHeaders();
    try { if (typeof renderCategoryChips === "function") renderCategoryChips(); } catch (e) {}
    try { if (typeof renderDiscover === "function") renderDiscover(); } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 800); });
  else setTimeout(boot, 800);
})();
