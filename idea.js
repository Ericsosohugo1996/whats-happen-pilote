// « Une idée ? » : une envie, un toucher -> 3 idées classées (pas tirées au hasard).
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
  var WHEN = [["now", "Maintenant"], ["tonight", "Ce soir"], ["tomorrow", "Demain"], ["weekend", "Ce week-end"]];
  // mêmes catégories que « Que se passe-t-il ? » sur l'accueil, Musées en premier
  var WANT = [
    ["musee", "🏛️ Musées", ["À voir"]],
    ["musique", "🎵 Musique", ["Musique"]],
    ["soiree", "🎟️ Soirées", ["Soirée"]],
    ["spectacle", "🎭 Spectacles", ["Spectacles"]],
    ["famille", "👨‍👩‍👧 Famille", ["Famille"]],
    ["marche", "🛍️ Marché", ["Marché"]],
    ["brocante", "🧺 Brocante", ["Brocante"]],
    ["festival", "🎪 Festival", ["Festival"]],
    ["sport", "⚽ Sport", ["Sport"]],
    ["bar", "🍸 Bar", ["Bar"]],
    ["resto", "🍽️ Adresses de caractère", ["Resto"]],
    ["social", "🤝 Rencontrer du monde", []],
    ["expo", "🖼️ Expos & visites", ["Expo"]],
    ["autres", "✨ Autres sorties", ["Divers"]],
    ["any", "🎲 Peu importe", null]
  ];
  var S = { when: null, want: [], zone: "city", offset: 0, ranked: [] };

  function iso(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function today() { return window.__wzIsoDay(0); }
  function plus(n) { return window.__wzIsoDay(n); }
  function mins(t) { var p = String(t || "").split(":"); var h = parseInt(p[0], 10); if (isNaN(h)) return null; return h * 60 + (parseInt(p[1], 10) || 0); }
  function nowMin() { var n = new Date(); return n.getHours() * 60 + n.getMinutes(); }
  function hh(t) { var m = mins(t); if (m == null) return ""; return String(Math.floor(m / 60)).padStart(2, "0") + " h " + String(m % 60).padStart(2, "0"); }
  function weekendDates() {
    var out = [];
    for (var i = 0; i <= 7; i++) { var d = plus(i), w = new Date(d + "T12:00:00").getDay(); if (w === 6 || w === 0) out.push(d); if (out.length === 2 || (w === 0 && out.length >= 1)) break; }
    return out;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  // ---- « Adresses de caractère » : une sélection (pas un annuaire), lue dans data/restos-caractere.json ----
  var restosPromise = null;
  function restosLoad() {
    if (restosPromise) return restosPromise;
    var get = function (u) { return fetch(u, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : []; }).then(function (a) { return Array.isArray(a) ? a : []; }).catch(function () { return []; }); };
    // les « perles » choisies à la main passent avant la sélection automatique
    restosPromise = Promise.all([get("data/perles-paris.json"), get("data/restos-caractere.json"), get("data/bars-caractere.json"), get("data/bars-paris.json"), get("data/perles-france.json")])
      .then(function (r) { window.__wzRestos = r[0].concat(r[4] || [], r[1]); window.__wzBars = (r[2] || []).concat(r[3] || []); return window.__wzRestos; })
      .catch(function () { window.__wzRestos = window.__wzRestos || []; window.__wzBars = window.__wzBars || []; return window.__wzRestos; });
    return restosPromise;
  }
  // « Bars de caractère » : bars à cocktails, caves à vins, bars cachés, péniches, rooftops (sélection lue dans data/bars-caractere.json)
  function barById(id) { return (window.__wzBars || []).filter(function (x) { return x.id === id; })[0]; }
  function barEv(r) {
    return { id: r.id, isPlace: true, category: "Bar", kind: r.k || "Bar de caractère", title: r.t, place: r.c, city: r.c, lat: r.la, lng: r.lo, photo: r.p || "", description: r.d, time: "", date: null,
      credit: r.p ? "Photo : office de tourisme (DATAtourisme)" : "", creditUrl: "", envies: null, sc: r.sc || 0, caractere: true };
  }
  function isRestoId(id) { return /^(resto|perle)-/.test(String(id)); }
  var ENVIE_LABEL = { brunch: "Brunch", dejeuner: "Déjeuner", gouter: "Goûter", diner: "Dîner" };
  // quelles envies correspondent au moment choisi (brunch seulement le week-end)
  function envieSlots(when) {
    var d = new Date(), dow = d.getDay(), h = d.getHours() + d.getMinutes() / 60, wk = dow === 0 || dow === 6, all = ["brunch", "dejeuner", "gouter", "diner"];
    if (when === "now") { if (h < 11.5) return wk ? ["brunch", "dejeuner"] : ["dejeuner"]; if (h < 14.5) return wk ? ["dejeuner", "brunch"] : ["dejeuner"]; if (h < 18) return ["gouter"]; return ["diner"]; }
    if (when === "tonight") return ["diner"];
    if (when === "tomorrow") { var t = (dow + 1) % 7; return t === 0 || t === 6 ? all : ["dejeuner", "gouter", "diner"]; }
    if (when === "weekend") return all;
    return wk ? all : ["dejeuner", "gouter", "diner"];
  }
  function shortDesc(s) {
    s = String(s || "").trim(); var m = s.match(/[^.!?]+[.!?]+/g), o = m ? m.slice(0, 2).join(" ").trim() : "";
    if (!o || o.length > 200) { o = s.slice(0, 180); o = o.replace(/\s+\S*$/, "").replace(/[\s,;:]+$/, "") + "…"; }
    return o;
  }
  function restoEv(r) {
    var perle = /^perle-/.test(String(r.id || ""));
    return { id: r.id, isPlace: true, category: "Resto", kind: r.k || "Adresse de caractère", title: r.t, place: r.c, city: r.c, lat: r.la, lng: r.lo, photo: r.p || "", description: r.d, time: "", date: null,
      credit: r.p ? (r.cr || "Photo : office de tourisme (DATAtourisme)") : "", creditUrl: r.cu || "", envies: perle ? (r.e || []) : null, perle: perle, mystery: !r.p, sc: r.sc || 0 };
  }
  // adresse surprise (perle sans photo, volontaire) : carte typographique au lieu d'une photo
  function phHTML(ev) {
    if (!(ev && ev.mystery)) return eventPhotoHTML(ev);
    return '<div class="wz-mys"><span class="wz-mys-a">ADRESSE CACHÉE</span><span class="wz-mys-k">' + esc(ev.kind || "Adresse de caractère") + '</span><span class="wz-mys-c">' + esc(ev.city || "") + '</span></div>';
  }
  (function () { if (document.getElementById("wz-mys-css")) return; var st = document.createElement("style"); st.id = "wz-mys-css";
    st.textContent = "#wz-idea .wz-mys{width:100%;height:100%;min-height:120px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;gap:4px;padding:14px 18px;background:linear-gradient(135deg,#14213D 0%,#1c2f5a 55%,#E85D3D 140%);color:#fff;text-align:left}#wz-idea .wz-mys-a{font:800 10px/1 system-ui,sans-serif;letter-spacing:.14em;color:#f3b4a4}#wz-idea .wz-mys-k{font:italic 600 24px/1.1 Georgia,serif}#wz-idea .wz-mys-c{font:600 13px/1 system-ui,sans-serif;opacity:.75}";
    document.head.appendChild(st); })();
  function pool() {
    var ref = referencePoint(), out = [], nb = null;
    if (S.want && S.want.indexOf("resto") !== -1 && window.__wzRestos) {
      window.__wzRestos.forEach(function (r) {
        var d = haversineKm(ref.lat, ref.lng, r.la, r.lo);
        if (d > Math.max(state.userPos ? (state.radiusKm || 20) : 25, 25)) return;
        // pas de photo : adresse quand même proposée (« à découvrir », volontairement sans photo)
        var mo = new Date().getMonth(); // guinguettes, cabanes et péniches : saison d'avril à septembre
        if ((r.k === "Guinguette" || r.k === "Cabane" || r.k === "Sur l'eau") && (mo < 3 || mo > 8)) return;
        var o = restoEv(r); o.distance = d; if (S.zone === "near" && d > 2) return; out.push(o);
      });
      if (S.want.length === 1) return out;
    }
    if (S.want && S.want.indexOf("bar") !== -1 && window.__wzBars) {
      var mb = new Date().getMonth();
      window.__wzBars.forEach(function (r) {
        if (!r.p) return;
        if (r.id === "bar-paris-le-balzac" || /privateaser\.com/i.test(String(r.cu || ""))) return; // photo douteuse (mauvais lieu) ou site tiers de réservation : écartée
        if ((r.k === "Guinguette" || r.k === "Bar sur l'eau" || r.k === "Sur les toits") && (mb < 3 || mb > 8)) return; // lieux d'été
        var d = haversineKm(ref.lat, ref.lng, r.la, r.lo);
        if (d > Math.max(state.userPos ? (state.radiusKm || 20) : 25, 25)) return;
        if (S.zone === "near" && d > 2) return;
        var o = barEv(r); o.distance = d; out.push(o);
      });
    }
    allEvents().forEach(function (ev) {
      if (!ev.lat || !ev.lng) return;
      var vois = !state.userPos && ev.city !== state.city; if (vois && (!(S.large || S.loin) || ev.isPlace || ev.isBar)) return;   // Surprends-moi (S.loin) : sans position, une sortie de la ville voisine compte aussi, comme avec une position
      if (vois && !S.loin && (nb = nb || (window.__wzNeighbors ? window.__wzNeighbors(state.city) || [] : [])).indexOf(ev.city) < 0) return;
      var d = haversineKm(ref.lat, ref.lng, ev.lat, ev.lng); if (vois && d > (S.loin || 15)) return;
      if (state.userPos && d > Math.max(state.radiusKm || 20, S.loin || 20)) return;
      if (S.zone === "near" && d > 2) return;
      var o = {}; for (var k in ev) o[k] = ev[k]; o.distance = d; out.push(o);
    });
    return out;
  }
  function wantOk(ev) {
    if (!S.want.length || S.want.indexOf("any") !== -1) { if (ev.category === "Divers" || ev.category === "Brocante") return false; try { if (window.__wzCatOk && !window.__wzCatOk(ev, ev.category)) return false; } catch (e) {} return true; }
    if (S.want.length === 1 && S.want[0] === "social") { if (ev.isPlace || !isSocial(ev)) return false; try { if (window.__wzCatOk && !window.__wzCatOk(ev, ev.category)) return false; } catch (e) {} return true; }
    return S.want.some(function (k) { if (k === "social") return !ev.isPlace && isSocial(ev); var w = WANT.filter(function (x) { return x[0] === k; })[0]; if (!(w && w[2] && w[2].indexOf(ev.category) !== -1)) return false; if (k === "musee") return isMuseum(ev); if (k === "soiree" && /\bvisites?\b/i.test(String(ev.title || ""))) return false; /* « Visite guidée : Bal au Grand Hôtel » n'est pas une soirée */ try { if (window.__wzCatOk && !window.__wzCatOk(ev, ev.category)) return false; } catch (e) {} return true; });
  }
  // « Musées » = vrais musées et grands monuments (pas les églises, salles de sport, boutiques…)
  var MUSEUM_RE = /(mus[eé]e|museum|mus[eé]um|galerie|fondation|centre d.art|ch[aâ]teau|panth[eé]on|catacombes|tour eiffel|arc de triomphe|sainte.chapelle|cath[eé]drale|basilique|abbaye|conciergerie|invalides|op[eé]ra garnier)/i;
  var FAMOUS_RE = /(louvre|orsay|pompidou|orangerie|rodin|quai branly|picasso|carnavalet|cluny|grand palais|notre.dame|tour eiffel|arc de triomphe|sainte.chapelle|panth[eé]on|invalides|conciergerie|catacombes|versailles|op[eé]ra garnier)/i;
  var NOT_MUSEUM_RE = /(librairie|boutique|caf[eé]|restaurant|parking|h[oô]tel|office de tourisme)/i;
  function isMuseum(ev) {
    var t = String(ev.title || "");
    return MUSEUM_RE.test(t) && !NOT_MUSEUM_RE.test(t);
  }
  // renvoie { label, score } ou null si la sortie ne convient pas au moment choisi
  // marchés réguliers : leurs jours et heures sont écrits (« Mardi et vendredi, 7h-13h30 ») → jamais proposés un jour ou à une heure où ils sont fermés
  var JS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  function marcheLe(txt, iso) {   // null = fermé ou inconnu ; sinon { a, b } en minutes et t = « 7h-13h30 »
    var t = String(txt || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), j = new Date(iso + "T12:00:00").getDay(), n = JS[j], non, tot, tous, seg, i, k, h = null;
    if (/-(12-25|01-01)$/.test(iso)) return null;   // Noël et jour de l'an : on ne promet rien
    t = t.replace(/\b(lun|mar|mer|jeu|ven|sam|dim)\./g, function (x, a) { return JS.filter(function (y) { return y.slice(0, 3) === a; })[0]; }).replace(/\b(\w+di|dimanche) ?(?:-|au) ?(\w+di|dimanche)\b/g, "du $1 au $2").replace(/du du /g, "du ");
    non = (t.match(/(sauf|ferme)( le| les)?[^,;()]*/g) || []).join(" "); tot = t.match(new RegExp("\\((\\d{1,2})h(\\d{2})? le " + n));
    if (non.indexOf(n) >= 0) return null;
    t = t.replace(/\([^)]*\)/g, " ").replace(/(sauf|ferme)( le| les)?[^,;]*/g, " ").replace(/du (\w+) au (\w+)/g, function (x, a, b) { var A = JS.indexOf(a), B = JS.indexOf(b), l = []; if (A < 0 || B < 0) return x; for (var q = A; ; q = (q + 1) % 7) { l.push(JS[q]); if (q === B) break; } return l.join(" "); });
    if (/ete seulement|en ete|d'avril|de mai|juin|juillet|aout/.test(t) && !/toute l'annee/.test(t)) return null;
    tous = /tous les (jours|matins)|tlj|quotidien/.test(t); seg = t.split(/[,;]/);
    for (i = 0; i < seg.length; i++) if (tous || seg[i].indexOf(n) >= 0) break;
    if (i === seg.length) return null;
    for (k = i; k < seg.length && !h; k++) h = seg[k].match(/(\d{1,2}) ?h ?(\d{2})? ?(?:-|–|a) ?(\d{1,2}) ?h ?(\d{2})?/);
    if (h && tot) { h[3] = tot[1]; h[4] = tot[2]; }   // « 8h-20h (13h30 le dimanche) »
    if (h) return { a: +h[1] * 60 + (+h[2] || 0), b: +h[3] * 60 + (+h[4] || 0), t: h[1] + "h" + (h[2] || "") + "-" + h[3] + "h" + (h[4] || "") };
    return /matin/.test(t) ? { a: 480, b: 750, t: "le matin" } : { a: 480, b: 750, t: "" };
  }
  function marche(ev) {
    var jours = S.when === "tomorrow" ? [plus(1)] : S.when === "weekend" ? weekendDates() : [today()], n = nowMin(), r = null;
    jours.forEach(function (d) {
      var m = r ? null : marcheLe(ev.recurring, d); if (!m) return;
      if (S.when === "now" && (n < m.a - 15 || n > m.b - 30)) return;
      if (S.when === "tonight" && m.b < Math.max(n + 45, 19 * 60)) return;
      if (S.when === "today" && n > m.b - 30 || S.when === "weekend" && d < today()) return;
      var nom = d === today() ? S.when === "now" ? "Ouvert" : S.when === "tonight" ? "Ce soir" : "Aujourd’hui" : d === plus(1) ? "Demain" : JS[new Date(d + "T12:00:00").getDay()].replace(/^./, function (c) { return c.toUpperCase(); });
      r = { label: nom + (m.t ? " · " + m.t : ""), score: 200 };
    });
    return r;
  }
  // une exposition ou un marché est ouvert : on y va quand on veut. Une visite guidée, une conférence ou un atelier rangés en « Expo » ont une heure de début.
  // Dans le doute (titre qui parle d'une séance), on la traite comme une heure de début : au pire elle n'est plus proposée une fois commencée.
  var SEANCE_DEBUT_RE = /^(les? |la |nos |une? |l )?(petites? |grandes? |mini |cine )?(visites?|balades?|promenades?|ateliers?|spectacles?|concerts?|conferences?|rencontres?|projections?|cine|lectures?|enquetes?|jeux? d enquete|escape|nuits? de la lecture|vernissages?|sieste|performances?|table ronde|debat)\b/;
  var SEANCE_RE = /\b(visites? (guidees?|commentees?|flash|insolites?|gourmandes?|express|theatralisees?|contees?|ateliers?|sensorielles?|en famille|privees?|nocturnes?|en lsf)|conferences?|ateliers?|vernissages?|concert|projection|rencontre avec|lecture (performee|musicale)|escape game)\b/;
  function ouverte(ev) {
    if (ev.duSoir) return true;   // un bar choisi par barDuSoir : ses heures sont connues
    if (ev.category === "Marché" || ev.category === "Brocante") return !SEANCE_DEBUT_RE.test(normT(ev.title));
    if (ev.category !== "Expo") return false;
    var t = normT(ev.title);
    if (/\bvisites? (libres?|en autonomie|autonomes?)\b/.test(t)) return true;
    return !SEANCE_DEBUT_RE.test(t) && !SEANCE_RE.test(t) && (/^expo/.test(t) || !/\bvisites?\b/.test(t));
  }
  // temps pour y aller, estimé d'après la distance à vol d'oiseau : à pied, ou au-delà d'environ 1 km à vélo, en transport ou en voiture (10 min + 3 min par km, et jamais moins que le vélo : 4,8 min par km)
  function trajet(km) { return Math.min(walkMin(km), Math.round(Math.max(10 + km * 3, km * 4.8))); }
  // Où en est une sortie d'aujourd'hui ? Quatre cas, jamais confondus :
  // « ouvert » (expo, marché dont on connaît la fermeture), « bientot » (l'heure de début est devant nous), « commence » (l'heure de début est passée), « inconnu ».
  function etat(ev) {
    var m = mins(ev.time), n = nowMin(), f = ev.horaires ? mins(ev.horaires.fin) : null;
    if (ev.date !== today() || !m || horsHabitude(ev, n)) return "inconnu";
    if (!ouverte(ev)) return m > n ? "bientot" : "commence";
    if (f == null || f === m || ev.jours && ev.jours.length && ev.jours.indexOf(new Date(ev.date + "T12:00:00").getDay()) === -1 || ev.periodes && !ev.periodes.some(function (p) { return ev.date >= p[0] && ev.date <= p[1]; })) return "inconnu";
    if (f < m) f += 1440;   // ferme après minuit
    return n < m ? "bientot" : n < f ? "ouvert" : "ferme";
  }
  // « Surprends-moi, maintenant » : on peut arriver avant le début (deux heures au plus), ou il reste au moins 45 minutes sur place une fois arrivé
  function maintenant(ev, m, n) {
    var e = etat(ev), la = n + trajet(ev.distance), f;
    if (e !== "ouvert" && e !== "bientot") return null;
    if (e === "bientot" && (m > n + 120 || !ouverte(ev) && m < Math.max(la, n + 10))) return null;
    if (ouverte(ev)) { f = mins(ev.horaires.fin); if (f < m) f += 1440; if (Math.max(la, m) > f - 45) return null; }
    return { label: "", score: Math.max(0, m - n) + (ouverte(ev) ? 30 : 0) + (!ouverte(ev) && ev.distance <= 2 && n + walkMin(ev.distance) > m ? 90 : 0) };   // trop juste à pied : après ce qu'on peut rejoindre en marchant
  }
  function timing(ev) {
    if (ev.isPlace && ev.category === "Marché" && ev.recurring) return marche(ev);
    var n = nowMin(), t = today();
    if (ev.category === "Resto") {
      if (!ev.envies) return { label: "Table à découvrir · vérifie les horaires", score: 250 - (ev.sc || 0) * 8 };
      var slots = envieSlots(S.when), hit = slots.filter(function (x) { return ev.envies.indexOf(x) !== -1; });
      if (!hit.length) return null;
      return { label: ENVIE_LABEL[hit[0]] + " · vérifie les horaires", score: 180 };
    }
    if (ev.isPlace || !ev.date) {
      // lieux ouverts (bars, sites à visiter) : seulement pour maintenant / ce soir
      if (S.when === "now" || S.when === "tonight") {
        // un monument n'est pas une idée de soirée ; et on ne peut pas promettre qu'un lieu est ouvert : on dit « vérifie les horaires »
        if (ev.category === "À voir") return S.when === "now" && nowMin() >= 540 && nowMin() < 1050 ? { label: "À visiter · vérifie les horaires", score: 200 } : null;
        if (ev.category === "Marché" && (S.when === "tonight" || nowMin() > 13 * 60)) return null;   // jours inconnus : pas le soir
        return { label: (ev.category === "Bar" ? "Bar" : "Lieu") + " · vérifie les horaires", score: S.when === "tonight" ? 650 : 200 };   // ce soir : les vrais événements d'abord, les bars ensuite
      }
      if (ev.category === "À voir") return { label: "À visiter · vérifie les horaires", score: 470 };
      if (ev.category === "Bar") return { label: "Ouvert en soirée · vérifie les horaires", score: 480 };   // musées : proposés aussi demain et ce week-end
      return null;
    }
    var m = mins(ev.time);
    if (S.when === "env") return maintenant(ev, m, n);
    if (S.when === "prog") return creneau(ev, S.jour) ? { label: "", score: 0 } : null;
    if (S.when === "now") {
      if (ev.date !== t || m == null) return null;
      if (m < n - 30 || m > n + 180) return null;
      var d = m - n;
      return { label: d > 5 ? "Commence dans " + d + " min · " + hh(ev.time) : "En ce moment · depuis " + hh(ev.time), score: Math.max(0, d) };
    }
    if (S.when === "today") {   // pour composer un programme : tout le reste de la journée
      if (ev.date !== t || m == null || m < n - 30 || m > 23 * 60 + 30) return null;
      return { label: "Aujourd’hui · " + hh(ev.time), score: Math.max(0, m - n) };
    }
    if (S.when === "tonight") {
      if (ev.date !== t || m == null) return null;
      if (m < Math.max(n - 30, 17 * 60)) return null;
      return { label: "Ce soir · " + hh(ev.time), score: Math.max(0, m - n) };
    }
    if (S.when === "tomorrow") {
      if (ev.date !== plus(1) || m == null) return null;
      if (m < 9 * 60) return null;
      return { label: "Demain · " + hh(ev.time), score: 300 + m / 10 };
    }
    if (S.when === "entre") {   // « Plus tard », du lundi au mercredi : les jours entre demain et le week-end, sautés jusqu'au 2 janvier 2027
      if (m == null || m < 9 * 60 || ev.date <= plus(1) || ev.date >= weekendDates()[0]) return null;
      return { label: "", score: 300 + (new Date(ev.date) - new Date(plus(2))) / 864e5 * 100 + m / 10 };
    }
    if (S.when === "weekend") {
      var wk = weekendDates(); if (wk.indexOf(ev.date) === -1 || m == null || m < 9 * 60) return null;
      var day = new Date(ev.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long" });
      return { label: day.charAt(0).toUpperCase() + day.slice(1) + " · " + hh(ev.time), score: 300 + wk.indexOf(ev.date) * 100 + m / 10 };
    }
    return null;
  }
 // Règles de qualité des surprises (ajout) : rien avant 10 h (sauf marché / brocante / vide-grenier), pas d'ateliers d'agences pour l'emploi
  var JOB_RE = /(agence|candidature|emploi|carri[eè]re|recrut|inclusion|france travail|p[ôo]le emploi|handicap|employeur|qualifi)/i;
  var EARLY_OK_RE = /(vide[- ]?grenier|brocante|marché)/i;
  var JUNK_PLACE_RE = /(g[îi]tes?\b|appart.?city|apparth[oô]tel|camping|auberge de jeunesse|chambres? d.h[oô]tes?|piscine|parking)/i;
  var DATING_RE = /c[ée]libataires?|speed.?dating/i;
  var STAGE_RE = /\b(stages?|formations?)\b/i;
  // activités du quotidien (yoga, bébés, bricolage, débats…) : pas des « top, on y va » : elles passent après
  var PRATIQUE_RE = /(yoga|m[ée]ditati|pilates|gym douce|baby.?gym|reprise des? s[ée]ances?|portage|b[ée]b[ée]s?\b|0.3 ans|\bpapas?\b|\bmamans?\b|parentalit|r[ée]par|jardinage|disco.?soupe|cyclofficine|permanence|d[ée]bat|(groupe|cercle)s? de paroles?|m[ée]diation|lutte contre|seniors?)/i;
  // complet / annulé / reporté : on ne propose pas une sortie qu'on ne peut pas faire
  var CLOSED_START_RE = /^\s*\W*(complet|annul[ée]e?|report[ée]e?|sold.?out)(?![a-zà-ÿ])/i, CLOSED_CAPS_RE = /\b(COMPLET|ANNUL[ÉE]E?|REPORT[ÉE]E?)(?![A-Za-zÀ-ÿ])/;   // \b ne marche pas après « É » : « Concert ANNULÉ » passait
  var CLOSED_DESC_RE = /^\W*(COMPLET|ANNUL[ÉE]E?|REPORT[ÉE]E?)(?![A-Za-zÀ-ÿ])/;   // l'organisateur l'écrit en tête de son texte
  var CLOSED_END_RE = /[:|(\[\-–—]\s*(complet|sold.?out|annul[ée]e?|report[ée]e?)\W*$/i;   // « Bal du Nouvel An : Complet »
  function isClosed(t) { t = String(t || ""); return CLOSED_START_RE.test(t) || CLOSED_CAPS_RE.test(t) || CLOSED_END_RE.test(t); }
  var BENEV_RE = /(b[ée]n[ée]vol|cherche (son|ses) |recherche de volontaires|\bstaff\b)/i;
  // liste à compléter : mots du titre qu'on ne veut jamais voir dans « Surprends-moi » (ils restent visibles dans la liste complète)
  var SKIP_RE = /(\bagenda\s+20\d\d\b|visite\s+coquine|maisons?\s+closes)/i;
  var SLOW_RE = /\b(ateliers?|cours|conf[eé]rences?|initiation|assembl[eé]e|r[eé]union|cycle)\b/i;
  function surpriseOk(ev) {
    if (ev.isPlace) return !JUNK_PLACE_RE.test(String(ev.title || ""));
    if (ev.category === "Divers" && JOB_RE.test(String(ev.title || "") + " " + String(ev.place || ""))) return false;
    if (BENEV_RE.test(String(ev.title || "")) || isClosed(ev.title) || CLOSED_DESC_RE.test(String(ev.description || "")) || /^(Date à vérifier : |Jours d'ouverture à vérifier)/.test(String(ev.description || ""))) return false;   // en doute : voir fiabilite.js et jours-ouverture.js
    if (/^\W*fermeture\b/i.test(String(ev.title || "")) || window.WzMarches && WzMarches.pasSure && WzMarches.pasSure(ev, today())) return false;   // réservation close, vente terminée, lieu fermé ce jour-là (jours-marche.js)
    if (STAGE_RE.test(String(ev.title || ""))) return false;
    if (DATING_RE.test(String(ev.title || ""))) return false;
    var m = mins(ev.time);
    if (m != null && m < 10 * 60 && ev.category !== "Marché" && ev.category !== "Brocante" && !EARLY_OK_RE.test(String(ev.title || ""))) return false;
    return true;
  }

  // ---- mémoire : on ne reproposera pas ce qui a déjà été fait, vu ou écarté ; la météo oriente (pluie → à l'abri) ----
  var MEM_KEY = "wz-idea-memory", WX_KEY = "wz-idea-wx";
  function memLoad() { try { return JSON.parse(localStorage.getItem(MEM_KEY) || "{}") || {}; } catch (e) { return {}; } }
  function memSave(m) {
    try {
      var cut = Date.now() - 14 * 86400000, k, n = 0;
      for (k in m) { if (!m[k] || m[k].t < cut) delete m[k]; else n++; }
      if (n > 300) { Object.keys(m).sort(function (a, b) { return m[a].t - m[b].t; }).slice(0, n - 300).forEach(function (x) { delete m[x]; }); }
      localStorage.setItem(MEM_KEY, JSON.stringify(m));
    } catch (e) {}
  }
  function memMark(ev, kind) { if (!ev || ev.id == null) return; var m = memLoad(); var old = m[ev.id]; if (kind === "shown" && old && old.k === "skip") return; m[ev.id] = { t: Date.now(), k: kind }; memSave(m); }
  function normT(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function visitedSet() {
    var out = [];
    try { (window.__souvenirsList || []).forEach(function (s) { var n = normT(s && s.placeName); if (n.length >= 4) out.push(n); }); } catch (e) {}
    return out;
  }
  function wxLoad() { try { var w = JSON.parse(localStorage.getItem(WX_KEY) || "null"); if (w && Date.now() - w.t < 45 * 60000) return w; } catch (e) {} return null; }
  function wxPrefetch() {
    try {
      if (wxLoad()) return;
      var ref = referencePoint(); if (!ref || !ref.lat) return;
      fetch("https://api.open-meteo.com/v1/forecast?latitude=" + ref.lat + "&longitude=" + ref.lng + "&current=temperature_2m,weather_code&timezone=auto")
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var c = d && d.current; if (!c) return;
          var code = c.weather_code, rain = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95 || (code >= 71 && code <= 77);
          localStorage.setItem(WX_KEY, JSON.stringify({ t: Date.now(), rain: !!rain, temp: c.temperature_2m }));
        }).catch(function () {});
    } catch (e) {}
  }
  var OUTDOOR_RE = /(jardin|parc\b|plage|promenade|balade|randonn|\bquai|march[eé] de no[eë]l|bords? de)/i;
  function memAdjust(ev, ctx) {
    var d = 0, e = ctx.mem[ev.id];
    if (e) { var age = Date.now() - e.t; if (e.k === "skip" && age < 7 * 86400000) d += 200; else if (e.k === "shown" && age < 3 * 86400000) d += 100; }
    if (ev.isPlace || ev.category === "À voir") {
      var tn = normT(ev.title);
      if (tn.length >= 4 && ctx.visited.some(function (v) { return tn.indexOf(v) !== -1 || v.indexOf(tn) !== -1; })) d += 250;
    }
    if (ctx.wx && ctx.wx.rain && (S.when === "now" || S.when === "env")) {
      var outdoor = ev.category === "Marché" || ev.category === "Brocante" || OUTDOOR_RE.test(String(ev.title || "")) || (ev.isPlace && !isMuseum(ev));
      var indoor = ev.category === "Expo" || ev.category === "Spectacles" || (ev.isPlace && isMuseum(ev));
      if (outdoor) d += 90; else if (indoor) d -= 30;
    }
    return d;
  }
  function rank(liste) {
    var res = [], ctx = { mem: memLoad(), visited: visitedSet(), wx: wxLoad() };
    (liste || pool()).forEach(function (ev) {
      if (!wantOk(ev) || !surpriseOk(ev) && !((S.when === "env" || S.when === "prog") && ouverte(ev) && mins(ev.time) < 600 && surpriseOk(Object.assign({}, ev, { time: "" })))) return;   // une expo ouverte depuis 9 h compte pour « maintenant »
      if (SKIP_RE.test(String(ev.title || ""))) return; // annonces qui ne sont pas des sorties précises, et sujets sensibles : jamais proposés dans « Surprends-moi »
      var tm = timing(ev); if (!tm) return;
            // une expo « ouvre » plutôt qu'elle ne « commence » : on le dit honnêtement
      if (ev.category === "Expo" && !ev.isPlace && mins(ev.time) != null) tm = { label: (S.when === "now" ? "" : String(tm.label).split(" · ")[0] + " · ") + "Ouverte dès " + hh(ev.time).replace(/ h 00$/, " h"), score: tm.score };
      var real = ev.photo && !ev.photoGeneric && !ev.photoVenue;
      var sc = tm.score * 0.6 + ev.distance * 12 - (real ? 60 : ev.photoVenue ? 30 : 0) - (ev.isPlace ? 0 : 25) + (!ev.isPlace && SLOW_RE.test(String(ev.title || "")) ? 70 : 0) + (ev.category === "Famille" && S.want.indexOf("famille") === -1 ? 80 : 0) + (!ev.isPlace && PRATIQUE_RE.test(String(ev.title || "")) && S.want.indexOf("any") !== -1 ? 90 : 0) + memAdjust(ev, ctx);
      res.push({ ev: ev, label: tm.label, score: sc });
    });
    // lieux très connus : ils passent devant (Louvre, Orsay, Notre-Dame…)
    res.forEach(function (r) { if (r.ev.isPlace && S.when === "now" && FAMOUS_RE.test(String(r.ev.title || ""))) r.score -= 90; });
    res.sort(function (a, b) { return a.score - b.score; });
    // pas deux fois le même endroit ni la même photo (ex. « Musée X » et « Jardin du musée X »)
    // déc. 2026 : ces sorties-là ne disparaissent plus, elles passent APRÈS. Avant, toutes celles qui partagent la même image d'illustration
    // (76 bars à Reims) ou la même salle étaient supprimées sauf une : on croyait qu'il n'y avait rien.
    var locSeen = {}, phSeen = {}, tiSeen = {}, apres = [];
    res = res.filter(function (r) {
      var e = r.ev, lk = e.lat && e.lng ? (+e.lat).toFixed(3) + "," + (+e.lng).toFixed(3) : "t:" + String(e.title || "").toLowerCase().slice(0, 30);
      var pk = e.photo && !e.photoCommune ? String(e.photo).split("?")[0] : "";
      var fm = e.isPlace ? String(e.title || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(FAMOUS_RE) : null;
      if (fm) { if (locSeen["F:" + fm[0]]) return false; locSeen["F:" + fm[0]] = 1; }
      var tk = normT(e.title) + "|" + lk; if (tiSeen[tk]) return false; tiSeen[tk] = 1;
      if (e.source === "openstreetmap") { if (e.distance <= 3) apres.push(r); return false; }   // un nom et une adresse seulement : à la suite des adresses choisies
      if (locSeen[lk] || (pk && phSeen[pk])) { if (!e.isPlace || e.photoGeneric && !locSeen[lk]) apres.push(r); return false; }
      locSeen[lk] = 1; if (pk) phSeen[pk] = 1; return true;
    });
    // variété : on évite 3 fois la même catégorie quand on peut
    var out = [], seen = {};
    res.forEach(function (r) { var c = r.ev.category; if ((seen[c] || 0) < 2) { out.push(r); seen[c] = (seen[c] || 0) + 1; } });
    res.forEach(function (r) { if (out.indexOf(r) === -1) out.push(r); });
    return out.concat(apres);
  }

  // ---- « Voir ma soirée / journée complète » : on enchaîne, à pied, ce qui suit la première idée ----
  var PLAN_MAX_STOPS = 4, PLAN_MAX_KM = 2.0, PLAN_LAST_START = 23 * 60 + 30;
  function durOf(ev) { if (ev.dureeProg) return ev.dureeProg; var c = ev.category; return c === "Expo" ? 60 : (c === "Musique" || c === "Spectacles" || c === "Soirée" || c === "Festival") ? 120 : 90; }
  function walkMin(km) { return Math.max(2, Math.round(km * 1.3 / 0.08)); }
  // une « soirée » avant 18 h s'appelle plutôt un événement de l'après-midi
  function catLabel(ev) {
    var c = String(ev.category || ""), m = mins(ev.time);
    if (c === "Resto") return ev.kind || "Adresse de caractère";
    if (c === "Soirée" && m != null && m < 18 * 60) return m < 12 * 60 ? "Matinée" : "Après-midi";
    return c;
  }
  // « Maintenant » ne regarde que les 3 prochaines heures ; un programme, lui, peut piocher dans tout le reste de la journée
  function planPool() {
    if (S.when !== "now") return S.ranked;
    var w = S.when, res; S.when = "today";
    try { res = rank(); } catch (e) { res = S.ranked; }
    S.when = w; return res;
  }
  // en soirée : on termine par un verre dans un bar tout proche (horaires à vérifier : on ne les connaît pas)
  function withDrink(st, pool) {
    var last = st[st.length - 1], lm = mins(last.ev.time);
    if (!last || last.ev.isPlace || lm == null || lm < 19 * 60 || lm > 21 * 60 + 30 || last.ev.category === "Soirée") return st;   // pas après une soirée en club : le verre, c'est après un concert, un spectacle, une expo…
    var skip = S.planSkip || [], pick = null, km = 0;
    for (var i = 0; i < pool.length; i++) {
      var c = pool[i].ev;
      if (!c.isPlace || c.category !== "Bar" || !c.lat || !c.lng || skip.indexOf(c.id) !== -1) continue;
      if (JUNK_PLACE_RE.test(String(c.title || ""))) continue;
      km = haversineKm(last.ev.lat, last.ev.lng, c.lat, c.lng);
      if (km > 0.8 || km < 0.02) continue;
      pick = c; break;
    }
    if (!pick) return st;
    return st.concat([{ ev: pick, label: "Un verre pour finir", walk: walkMin(km), drink: true }]);
  }
  // repas : déjeuner dès 12 h (sortie suivante à 14 h ou plus), dîner dès 19 h (sortie suivante à 20 h 45 ou plus), dans une adresse de caractère à moins de 10 min à pied
  function withMeal(st) {
    var first = st[0]; if (!first || first.ev.isPlace || !first.ev.date) return st;
    var m = mins(first.ev.time); if (m == null) return st;
    var slot = null, at = "";
    if (m >= 14 * 60 && m < 17 * 60) { slot = "dejeuner"; at = "12:00"; }
    else if (m >= 20 * 60 + 45) { slot = "diner"; at = "19:00"; }
    if (!slot || !first.ev.lat || !first.ev.lng) return st;
    var skip = S.planSkip || [], best = null;
    (window.__wzRestos || []).forEach(function (r) {
      if (!r || skip.indexOf(r.id) !== -1 || typeof r.la !== "number" || typeof r.lo !== "number") return;
      var perle = /^perle-/.test(String(r.id || ""));
      if (perle && (!r.e || r.e.indexOf(slot) === -1)) return;
      var km = haversineKm(first.ev.lat, first.ev.lng, r.la, r.lo);
      if (km > 0.62 || km < 0.005) return;
      var sc = km + (perle ? 0 : 0.25);   // les adresses choisies à la main passent d'abord
      if (!best || sc < best.sc) best = { r: r, km: km, sc: sc };
    });
    if (!best) return st;
    var ev = restoEv(best.r); ev.date = first.ev.date; ev.time = at;
    first.walk = walkMin(best.km);
    return [{ ev: ev, label: MEALS[slot], walk: 0, meal: slot }].concat(st);
  }
  function hh2(n) { return (n < 10 ? "0" : "") + n; }
  var MEALS = { dejeuner: "Déjeuner", diner: "Dîner", gouter: "Goûter" };
  // repas ou goûter ENTRE deux sorties : si l'écart est d'au moins 1 h 40, une adresse de caractère à moins de 10 min à pied (déjeuner 11 h 30-14 h, goûter 15 h-17 h 30, dîner 19 h-21 h)
  function withGapMeal(st) {
    if (st.some(function (z) { return z.meal; }) && st.length >= 4) return st;
    var skip = S.planSkip || [];
    for (var i = 0; i + 1 < st.length; i++) {
      var a = st[i].ev, b = st[i + 1].ev;
      if (st[i].drink || st[i + 1].drink || a.isPlace || b.isPlace || !a.lat || !b.lat) continue;
      var am = mins(a.time), bm = mins(b.time); if (am == null || bm == null) continue;
      var endA = am + durOf(a), gap = bm - endA; if (gap < 100) continue;
      var best = null;
      (window.__wzRestos || []).forEach(function (r) {
        if (!r || skip.indexOf(r.id) !== -1 || typeof r.la !== "number" || typeof r.lo !== "number" || !/^perle-/.test(String(r.id || ""))) return;
        var k1 = haversineKm(a.lat, a.lng, r.la, r.lo), k2 = haversineKm(r.la, r.lo, b.lat, b.lng);
        if (k1 > 0.62 || k2 > 0.9 || k1 < 0.005) return;
        var t0 = endA + walkMin(k1), W = { dejeuner: [690, 840], gouter: [900, 1050], diner: [1140, 1260] }, found = null;
        ["dejeuner", "gouter", "diner"].forEach(function (sl) {
          if (found || !r.e || r.e.indexOf(sl) === -1) return;
          var tc = Math.max(t0, W[sl][0]);
          if (tc <= W[sl][1] && tc + 45 + walkMin(k2) <= bm) found = { slot: sl, t: tc };
        });
        if (!found) return;
        var sc = k1 + k2;
        if (!best || sc < best.sc) best = { r: r, k1: k1, k2: k2, t: found.t, slot: found.slot, sc: sc };
      });
      if (!best) continue;
      var ev = restoEv(best.r), tt = Math.ceil(best.t / 5) * 5; ev.date = a.date; ev.time = hh2(Math.floor(tt / 60)) + ":" + hh2(tt % 60);
      st[i + 1].walk = walkMin(best.k2);
      st.splice(i + 1, 0, { ev: ev, label: MEALS[best.slot], walk: walkMin(best.k1), meal: best.slot });
      return st;
    }
    return st;
  }
  function planStops(x) { var pool = planPool(), st = planFrom(x, pool); if (st.length >= 2) { st = withGapMeal(st); st = withDrink(st, pool); } return withMeal(st); }
  function planFrom(first, ranked) {
    var stops = [{ ev: first.ev, label: first.label, walk: 0 }];
    var seen = {}; seen[first.ev.category] = 1;
    var nt = function (t) { return String(t || "").toLowerCase().replace(/[^a-z0-9àâçéèêëîïôûù]+/g, " ").trim(); };
    var skipTitles = {}; skipTitles[nt(first.ev.title)] = 1;
    (S.planSkip || []).forEach(function (id) { ranked.forEach(function (r) { if (r.ev.id === id) skipTitles[nt(r.ev.title)] = 1; }); });
    while (stops.length < PLAN_MAX_STOPS) {
      var prev = stops[stops.length - 1].ev, pm = mins(prev.time), pick = null;
      if (pm == null) break;
      var endPrev = pm + durOf(prev);
      for (var i = 0; i < ranked.length; i++) {
        var c = ranked[i].ev;
        if (c.isPlace || c.id === prev.id || stops.some(function (s) { return s.ev.id === c.id; })) continue;
        if (c.date !== prev.date || c.category === prev.category || (seen[c.category] || 0) >= 2) continue;
        if ((S.planSkip || []).indexOf(c.id) !== -1) continue;
        if (PRATIQUE_RE.test(String(c.title || "")) || skipTitles[nt(c.title)]) continue;   // pas d'étape « yoga / séniors / bébés » dans un programme
        var cm = mins(c.time); if (cm == null || cm > PLAN_LAST_START) continue;
        var km = haversineKm(prev.lat, prev.lng, c.lat, c.lng);
        if (km > PLAN_MAX_KM || km < 0.02) continue;
        var w = walkMin(km);
        if (cm < endPrev + w) continue;
        if (!pick || cm < pick.cm || (cm === pick.cm && ranked[i].score < pick.r.score)) pick = { r: ranked[i], cm: cm, w: w };
      }
      if (!pick) break;
      stops.push({ ev: pick.r.ev, label: pick.r.label, walk: pick.w }); seen[pick.r.ev.category] = (seen[pick.r.ev.category] || 0) + 1;
    }
    return stops;
  }
  function root() {
    var r = document.getElementById("wz-idea");
    if (!r) { r = document.createElement("div"); r.id = "wz-idea"; r.setAttribute("role", "dialog"); r.setAttribute("aria-label", "Une idée ?"); document.body.appendChild(r); try { new MutationObserver(function () { if (window.__wzNavSync) window.__wzNavSync(); }).observe(r, { childList: true }); } catch (e) {} }
    return r;
  }
  function close() { var r = document.getElementById("wz-idea"); if (r) r.remove(); document.body.classList.remove("wz-idea-open"); }
  function head() { return '<button type="button" class="wz-i-x" data-i="close" aria-label="Fermer">✕</button>'; }

  // neuf envies, chacune regroupe une ou plusieurs catégories ; un toucher suffit
  var MOODS = [
    ["vibrer", "🎶", "Vibrer", ["musique", "soiree", "festival"], "pour vibrer"],
    ["rire", "🎭", "Un spectacle", ["spectacle"], "de spectacle"],
    ["voir", "🖼️", "Une expo", ["expo", "musee"], "d’expo ou de musée"],
    ["table", "🍽️", "Bien manger", ["resto"], "pour bien manger"],
    ["verre", "🍸", "Boire un verre", ["bar"], "pour boire un verre"],
    ["monde", "🤝", "Rencontrer", ["social"], "pour rencontrer du monde"],
    ["famille", "👨‍👩‍👧", "En famille", ["famille"], "à faire en famille"],
    ["flaner", "🧺", "Flâner", ["marche", "brocante"], "pour flâner"],
    ["bouger", "⚽", "Du sport", ["sport"], "de sport"]
  ];
  var MOMENT = { now: "maintenant", tonight: "ce soir", tomorrow: "demain", weekend: "ce week-end" };
  function mood(k) { return MOODS.filter(function (m) { return m[0] === k; })[0]; }
  // les idées d'un moment et d'une envie : le même calcul sert au nombre affiché et à la liste, ils sont donc toujours d'accord
  var memo = { k: "", pools: {}, r: {} };
  function idees(when, want) {
    var s0 = S, u = state.userPos, k = [state.city, u ? u.lat + "," + u.lng : "", state.radiusKm, S.zone, allEvents().length, (window.__wzRestos || []).length, (window.__wzBars || []).length, Math.floor(Date.now() / 3e5)].join("|");
    if (memo.k !== k) memo = { k: k, pools: {}, r: {} };
    var id = when + "/" + want.join("+"); if (memo.r[id]) return memo.r[id];
    var sorte = want.length === 1 && want[0] === "resto" ? "resto" : want.indexOf("resto") !== -1 ? want.join("+") : want.indexOf("bar") !== -1 ? "bar" : "tout";
    S = { when: when, want: want, zone: s0.zone, large: true };
    try { if (!memo.pools[sorte]) memo.pools[sorte] = pool(); return (memo.r[id] = rank(memo.pools[sorte])); } finally { S = s0; }
  }
  function seg() {
    return '<div class="id-seg" role="group" aria-label="Quand ?">' + WHEN.map(function (w) { return '<button type="button" data-i="when" data-v="' + w[0] + '" aria-pressed="' + (S.when === w[0]) + '">' + (w[0] === "weekend" ? "Week-end" : w[1]) + "</button>"; }).join("") + "</div>";
  }
  // la question écrite (ou dictée avec le micro du clavier)
  function champ() {
    return '<form class="id-q" action="#"><input type="text" id="id-q" enterkeyhint="search" autocomplete="off" maxlength="120" aria-label="Pose ta question" placeholder="Ex. : un concert demain vers 20h" value="' + esc(S.q || "") + '"><button type="submit" aria-label="Demander">→</button></form>';
  }
  function nIdees(n) { return n ? n.toLocaleString("fr-FR") + " idée" + (n > 1 ? "s" : "") : window.__wzDataLoading ? "…" : "rien"; }
  var QUAND2 = { tonight: "ce soir", tomorrow: "demain", weekend: "ce week\u2011end" };
  function prochain(want) {   // le premier moment suivant où cette envie a des sorties
    for (var o = ["now", "tonight", "tomorrow", "weekend"], i = o.indexOf(S.when) + 1, n; i < o.length; i++) { n = 0; try { n = idees(o[i], want).length; } catch (e) {} if (n) return { w: o[i], n: n }; }
    return null;
  }
  function haut() { var r = document.getElementById("wz-idea"); if (r) r.scrollTop = 0; }
  function screenAsk() {
    if (window.__nvEcran) { close(); return window.__nvEcran(); }   // l'écran unique « envies + recherche » (nouveau/ameliorations.js) remplace celui-ci
    var r = root(); S.ecran = "ask";
    var h = head() + '<div class="wz-i-k id-k">Une idée ?</div><h1>Tu cherches quoi ?</h1>' + champ() +
      '<button type="button" class="id-z id-ai" data-i="guide"><span>Pas d’idée ? Whazup t’aide<small>3 questions, tu coches, je te trouve une idée</small></span><b aria-hidden="true">→</b></button>' + seg() + '<div class="id-g">';
    MOODS.forEach(function (m) { h += '<button type="button" class="id-m id-' + m[0] + '" data-i="mood" data-v="' + m[0] + '"><i aria-hidden="true">' + m[1] + "</i><b>" + m[2] + "</b><small></small></button>"; });
    h += '</div><button type="button" class="wz-i-go" data-i="mood" data-v="any">Peu importe, montre-moi ✨</button>' +
      '<button type="button" class="id-z" data-i="zone" data-v="' + (S.zone === "near" ? "city" : "near") + '" role="switch" aria-checked="' + (S.zone === "near") + '"><span>Seulement tout près<small>À moins de 2 km ' + (state.userPos ? "de toi" : "du centre-ville") + '</small></span><i aria-hidden="true"></i></button>' +
      '<button type="button" class="id-p" data-i="precis" aria-expanded="' + !!S.precis + '">Choisir plus précisément</button>';
    if (S.precis) {
      h += '<div class="wz-i-row">';
      WANT.forEach(function (w) { if (w[0] !== "any") h += '<button type="button" class="wz-i-c' + (S.want.indexOf(w[0]) !== -1 ? " on" : "") + '" data-i="want" data-v="' + w[0] + '" aria-pressed="' + (S.want.indexOf(w[0]) !== -1) + '">' + w[1] + "</button>"; });
      h += '</div><button type="button" class="wz-i-alt" data-i="go"' + (S.want.length ? "" : " disabled") + ">Voir ces idées</button>";
    }
    r.innerHTML = h; compter();
  }
  // le nombre d'idées de chaque envie, calculé une envie à la fois pour ne pas bloquer l'écran ; refait tant que les sorties arrivent
  var tour = 0;
  function compter() {
    var moi = ++tour, i = 0;
    (function suite() {
      var r = document.getElementById("wz-idea"); if (moi !== tour || !r || S.ecran !== "ask") return;
      if (i < MOODS.length) {
        var m = MOODS[i++], b = r.querySelector(".id-" + m[0]), n = 0; try { n = idees(S.when, m[3]).length; } catch (e) {}
        if (b) {
          // rien à ce moment-là : on dit quand il y en a (« 4 demain »), et toucher la case y mène
          var p = n || window.__wzDataLoading ? null : prochain(m[3]);
          b.querySelector("small").textContent = p ? p.n + " " + QUAND2[p.w] : nIdees(n); b.classList.toggle("id-0", !n && !p && !window.__wzDataLoading);
          if (p) b.setAttribute("data-w", p.w); else b.removeAttribute("data-w");
        }
        return setTimeout(suite, 0);
      }
      if (window.__wzDataLoading) { i = 0; setTimeout(suite, 900); }
    })();
  }
  // ---- « Whazup t'aide à choisir » : quatre questions au plus, on touche ou on coche, et on arrive à une idée ----
  // Rien n'est inventé : chaque réponse affiche le nombre de vraies sorties qu'il reste, une réponse sans sortie n'est pas proposée.
  var QUI = [["seul", "🙂", "Seul(e)", "en solo"], ["couple", "💞", "À deux", "à deux"], ["amis", "🎉", "Entre amis", "entre amis"], ["famille", "👨‍👩‍👧", "En famille", "en famille"]];
  var ENVIES = {
    fete: ["🪩", "Faire la fête", ["soiree", "festival"], "vibrer"], musique: ["🎶", "Écouter de la musique", ["musique"], "vibrer"], spectacle: ["🎭", "Voir un spectacle", ["spectacle"], "rire"],
    voir: ["🖼️", "Une expo, un musée", ["expo", "musee"], "voir"], table: ["🍽️", "Bien manger", ["resto"], "table"], verre: ["🍸", "Boire un verre", ["bar"], "verre"],
    monde: ["🤝", "Rencontrer du monde", ["social"], "monde"], enfants: ["🎈", "Une activité pour enfants", ["famille"], "famille"], flaner: ["🧺", "Flâner au marché", ["marche", "brocante"], "flaner"], bouger: ["⚽", "Voir du sport", ["sport"], "bouger"]
  };
  var POUR = {
    seul: ["monde", "musique", "voir", "spectacle", "verre", "fete", "flaner", "bouger"], couple: ["table", "spectacle", "musique", "verre", "voir", "fete", "flaner", "bouger"],
    amis: ["fete", "verre", "musique", "table", "spectacle", "monde", "bouger", "voir"], famille: ["enfants", "flaner", "voir", "spectacle", "bouger", "table"]
  };
  function gratuit(ev) { return !ev.isPlace && typeof eventPriceType === "function" && eventPriceType(ev) === "free"; }
  var DETAILS = { pres: ["🚶", "Tout près, à pied", function (ev) { return ev.distance <= 2; }], gratuit: ["🎁", "Gratuit", gratuit] };
  function liste1(k, qui) {
    var l = idees(S.when, ENVIES[k][2]).filter(function (x) {
      var e = x.ev, m = mins(e.time);
      if (qui !== "famille") return e.category !== "Famille";
      return e.category !== "Soirée" && !(m != null && m >= 21 * 60);   // avec des enfants : ni soirée, ni sortie qui commence tard
    });
    return qui === "seul" ? l.filter(function (x) { return isSocial(x.ev); }).concat(l.filter(function (x) { return !isSocial(x.ev); })) : l;
  }
  // une idée de chaque envie cochée à tour de rôle, sans doublon : cocher « musique » et « bien manger » montre bien les deux
  function choisies(qui, envies, det) {
    var ls = (envies.length ? envies : POUR[qui]).map(function (k) { return liste1(k, qui); }).filter(function (l) { return l.length; }), out = [], vu = {}, i, n = 0;
    ls = ls.filter(function (l) { return !l[0].ev.isPlace; }).concat(ls.filter(function (l) { return l[0].ev.isPlace; }));   // les sorties datées d'abord, les adresses ensuite
    ls.forEach(function (l) { n = Math.max(n, l.length); });
    for (i = 0; i < n; i++) ls.forEach(function (l) { var x = l[i]; if (x && !vu[x.ev.id] && (!det || DETAILS[det][2](x.ev))) { vu[x.ev.id] = 1; out.push(x); } });
    return out;
  }
  function guide(when, qui) {
    S.q = ""; S.rep = null; S.mood = null; S.want = []; S.offset = 0; S.g = { pile: [0], n: 1, qui: qui || null, envies: [], det: "", fixe: !!when };
    if (when) S.when = when;
    S.g.n = !when ? 1 : !qui ? 2 : 3; screenGuide();
  }
  function gAller(n) { var g = S.g; S.nb = 0; g.pile.push(g.n); g.n = n; n === 5 ? screenTrouve() : screenGuide(); }
  function gSuite() {   // la question suivante, ou l'idée si on était seulement venu changer une réponse
    var g = S.g; if (g.vu) return gAller(5);
    if (g.n === 1) return gAller(g.qui ? 3 : 2);
    if (g.n === 2) return gAller(3);
    if (g.n === 3) { g.det = ""; return gAller(details().length ? 4 : 5); }
    gAller(5);
  }
  function gRetour() { var g = S.g, n = g.pile.pop(); S.offset = 0; if (!n) { S.g = null; screenAsk(); haut(); return; } g.n = n; n === 5 ? screenTrouve() : screenGuide(); }
  // la dernière question n'est posée que si elle fait vraiment le tri
  function details() { var g = S.g, t = choisies(g.qui, g.envies, "").length; return t < 4 ? [] : Object.keys(DETAILS).filter(function (d) { var n = choisies(g.qui, g.envies, d).length; return n && n < t; }); }
  function gTuile(a, v, cl, ic, txt, n, coche) {
    return '<button type="button" class="id-m id-' + cl + '" data-i="' + a + '" data-v="' + v + '"' + (coche == null ? "" : ' role="checkbox" aria-checked="' + coche + '"') + '><i aria-hidden="true">' + ic + "</i><b>" + txt + "</b>" + (n == null ? "" : "<small>" + nIdees(n) + "</small>") + "</button>";
  }
  var QT = { 1: ["Tu es libre quand ?", ""], 2: ["Tu sors avec qui ?", ""], 3: ["Qu’est-ce que tu cherches ?", "Coche tout ce qui te fait envie."], 4: ["Un détail qui compte ?", ""] };
  function gChoix() {
    var g = S.g, w0 = S.when, h = "";
    if (g.n === 1) WHEN.forEach(function (w, i) { h += gTuile("gwhen", w[0], ["bouger", "verre", "flaner", "voir"][i], ["⚡", "🌙", "☀️", "🗓️"][i], w[1], idees(w[0], ["any"]).length); });
    if (g.n === 2) QUI.forEach(function (q, i) { h += gTuile("gqui", q[0], ["voir", "verre", "vibrer", "flaner"][i], q[1], q[2]); });
    if (g.n === 3) POUR[g.qui].forEach(function (k) { var n = liste1(k, g.qui).length, e = ENVIES[k]; if (n || window.__wzDataLoading) h += gTuile("genv", k, e[3], e[0], e[1], n, g.envies.indexOf(k) >= 0); });
    if (g.n === 4) { details().forEach(function (d) { var e = DETAILS[d]; h += gTuile("gdet", d, d === "pres" ? "voir" : "flaner", e[0], e[1], choisies(g.qui, g.envies, d).length); }); h += gTuile("gdet", "", "bouger", "👌", "Non, tout me va", choisies(g.qui, g.envies, "").length); }
    S.when = w0; return h;
  }
  function gBouton() { var g = S.g, n = choisies(g.qui, g.envies, "").length; return g.envies.length ? "Voir mes idées · " + n : "Tout me tente, montre-moi"; }
  function screenGuide() {
    var r = root(), g = S.g, h = gChoix(), q = QT[g.n]; S.ecran = "guide";
    if (g.n === 3 && !h) return gAller(5);   // rien du tout à ce moment-là : l'écran suivant le dit et propose un autre moment
    r.innerHTML = head() + '<button type="button" class="id-b" data-i="gback">← Retour</button><div class="id-st" role="img" aria-label="Question ' + g.n + '">' + [1, 2, 3].map(function (i) { return "<i" + (i <= g.n ? ' class="on"' : "") + "></i>"; }).join("") + '</div><h1 tabindex="-1">' + q[0] + "</h1>" + (q[1] ? '<div class="wz-i-sub">' + q[1] + "</div>" : "") +
      '<div class="id-g id-g2"' + (g.n === 3 ? ' role="group" aria-label="Tes envies"' : "") + ">" + h + "</div>" + (g.n === 3 ? '<div class="id-bas"><button type="button" class="wz-i-go" data-i="gok">' + gBouton() + "</button></div>" : "");
    r.scrollTop = 0; try { r.querySelector("h1").focus({ preventScroll: true }); } catch (e) {}
    if (window.__wzDataLoading) gAttendre(g, g.n, g.pile.length);
  }
  // les sorties arrivent encore : on remet seulement les nombres à jour
  function gAttendre(g, n, p) {
    setTimeout(function () {
      var r = document.getElementById("wz-idea"); if (!r || S.g !== g || g.n !== n || g.pile.length !== p || n > 4) return;
      var box = r.querySelector(".id-g2"), h = gChoix(); if (!box) return; if (box.innerHTML !== h) { var f = document.activeElement, v = f && box.contains(f) ? f.dataset.v : null; box.innerHTML = h; if (v != null) { f = box.querySelector('[data-v="' + v + '"]'); if (f) f.focus({ preventScroll: true }); } }
      var b = r.querySelector("[data-i=gok]"); if (b) b.textContent = gBouton();
      if (window.__wzDataLoading) gAttendre(g, n, p);
    }, 900);
  }
  function minus(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
  function screenTrouve() {
    var r = root(), g = S.g, titre = "", det = g.det, envs = g.envies, l, attend; S.ecran = "res"; g.vu = true;
    l = choisies(g.qui, envs, det); attend = !l.length && window.__wzDataLoading;
    // on élargit une chose à la fois, et on le dit
    if (!l.length && !attend && det) { l = choisies(g.qui, envs, ""); titre = det === "pres" ? "Un peu plus loin, j’ai ça" : "Rien de gratuit, mais j’ai ça"; }
    if (!l.length && !attend && envs.length) { l = choisies(g.qui, [], ""); titre = "Pas exactement ça, mais j’ai ça"; }
    S.ranked = l;
    var lst = l.slice(S.offset, S.offset + 3), reste = l.length - S.offset - 3, puce = function (n, t) { return '<button type="button" data-i="gch" data-v="' + n + '" aria-label="Changer : ' + t + '">' + t + "</button>"; };
    var h = head() + '<button type="button" class="id-b" data-i="gback">← Retour</button>', p = '<div class="id-pu" role="group" aria-label="Tes réponses">' + puce(1, WHEN.filter(function (w) { return w[0] === S.when; })[0][1]) + puce(2, QUI.filter(function (q) { return q[0] === g.qui; })[0][2]) +
      puce(3, envs.length ? envs.length > 2 ? envs.length + " envies" : envs.map(function (k) { return ENVIES[k][1]; }).join(" + ") : "Tout me tente") + (det ? puce(4, DETAILS[det][1]) : "") + "</div>";
    if (!lst.length) {
      var ailleurs = attend ? [] : WHEN.map(function (w) { var w0 = S.when, n; S.when = w[0]; try { n = w[0] === w0 ? 0 : choisies(g.qui, envs, "").length; } finally { S.when = w0; } return [w[0], w[1], n]; }).filter(function (w) { return w[2]; });
      r.innerHTML = h + '<h1 tabindex="-1">' + (attend ? "Je cherche…" : "Rien " + MOMENT[S.when]) + '</h1><div class="wz-i-sub">' + (attend ? "Les sorties arrivent, encore un instant." : ailleurs.length ? "Mais il y a de quoi faire à un autre moment :" : "Essaie une autre envie : on ne te propose que ce qui existe vraiment.") + '</div><div class="wz-i-col">' +
        ailleurs.map(function (w, i) { return '<button type="button" class="' + (i ? "wz-i-alt" : "wz-i-go") + '" data-i="gwhen2" data-v="' + w[0] + '">' + w[1] + " · " + nIdees(w[2]) + "</button>"; }).join("") + "</div>" + (attend ? "" : p);
      if (attend) setTimeout(function () { if (document.getElementById("wz-idea") && S.g === g && g.n === 5 && S.ecran === "res" && !S.ranked.length) screenTrouve(); }, 700);
      return;
    }
    r.innerHTML = h + '<h1 tabindex="-1">' + (titre || (S.offset ? "Et si tu préférais ça ?" : lst.length > 1 ? "Voilà mon idée pour toi" : "J’ai trouvé ça pour toi")) + '</h1><div class="wz-i-sub">Touche une réponse pour la changer.</div>' + p + blocs(lst, reste);
    r.scrollTop = 0; formes(r); try { r.querySelector("h1").focus({ preventScroll: true }); } catch (e) {}
  }
  // « je m'ennuie ce soir », « je sais pas quoi faire », « sortie entre amis demain » : plutôt que de répondre à côté, Whazup pose ses questions
  var AVEC = [["couple", /\b((en )?amoureux|(en )?couple|a deux|mon (copain|mari|cheri|mec)|ma (copine|femme|cherie|meuf))\b/g], ["amis", /\b((entre|avec|des|mes|les) )*(amis?|amies?|potes?|copains|copines)\b/g], ["famille", /\b(en|avec la|avec ma) famille\b/g]];
  var AVEC_RE = /\b(en amoureux|en couple|a deux|entre|avec)\b/;   // « Trois amis » reste un titre, « entre amis » non
  function flou(q) {
    var R = window.WzRecherche, n = normT(q), r = R.lire(q), qui = null, perdu = /\b(ennuie?s?|ennui|sais (pas|plus)|quoi faire|que faire|aide|aider|idees?|envie de sortir|inspire)\b/.test(n);
    if (r.types.length || r.ville || r.heure || r.gratuit || LIEUX.some(function (L) { return n.search(L[1]) >= 0; })) return false;
    AVEC.forEach(function (a) { if (!qui && n.search(a[1]) >= 0) qui = a[0]; });
    if (!perdu && !(qui && AVEC_RE.test(n) && !sansQui(normT(r.reste)).replace(/\b(sorties?|sortir|faire|truc|chose|quelque|activites?|en|entre|avec|a|deux|mon|ma|mes|un|une|des|famille)\b/g, "").trim())) return false;
    var wk = weekendDates(), w = r.p === "wz-tonight" ? "tonight" : r.p === "tomorrow" ? "tomorrow" : r.p === "wz-weekend" || wk.indexOf(r.p) >= 0 ? "weekend" : null;
    if (r.p && !w && r.p !== "today") return false;   // un autre jour précis : la réponse directe sait le lire, pas les questions
    guide(w, qui); return true;
  }
  function sansQui(t) { AVEC.forEach(function (a) { t = t.replace(a[1], " "); }); return t.replace(/\s+/g, " ").trim(); }
  // bouton retour du téléphone (nav-back.js) : une étape en arrière, au lieu de fermer « Une idée ? »
  function depart(w) { suite = null; surpriseCss(); restosLoad(); wxPrefetch(); S = { when: w || "tonight", want: [], zone: "city", offset: 0, ranked: [] }; document.body.classList.add("wz-idea-open"); root(); }
  window.__wzIdee = {
    // appelés par l'écran unique : les 3 questions, une envie (« Bien manger », « Boire un verre »…), une phrase comme « je m'ennuie »
    guide: function (w) { depart(w); guide(); },
    // écran de recherche : « restaurant », « bar à cocktails », « musée ouvert demain » -> { dit, l } ou null ; pret() est appelé quand les adresses choisies arrivent
    lieux: function (q, pret) { if (!window.__wzRestos) restosLoad().then(pret); if (!barsVille[state.city] && /\b(bars?|boire|verres?|cocktails?|apero)\b/i.test(normT(q))) barsLire().then(pret); var x = repondre(q, true); return x.lieux && !x.ville ? x : null; },
    // « Adresses à découvrir » pour la dernière phrase lue par lieux() : du HTML, ou null (rien, ou pas encore arrivé : pret() est alors appelé)
    adresses: adressesPres,
    adressesEnRoute: function () { return !!genre && (window.WzAdresses ? window.WzAdresses.enRoute() : !!enChemin); },
    // une adresse touchée dans la recherche : la même fenêtre « Comment y aller » que pour une sortie, par-dessus la recherche
    plan: function (id) { var e = findEv(id); if (!e || !e.isPlace || !e.lat) return false; ouvrirPlan(e); return true; },
    lieu: function (q, id) { depart(); demander(q); if (id) screenRoute(id); },
    envie: function (k, w) { depart(w); S.mood = k; S.want = mood(k)[3].slice(); restosLoad().then(function () { if (document.getElementById("wz-idea") && S.mood === k && S.ecran === "res") go(); }); go(); },
    phrase: function (q, w) { var s0 = S; S = { when: w || "tonight", want: [], zone: "city", offset: 0, ranked: [] }; var ok = flou(q); if (!ok) S = s0; else document.body.classList.add("wz-idea-open"); return ok; },
    combien: function () { var r = document.getElementById("wz-idea"); return !r ? 0 : (r.querySelector("#wz-i-map") ? 1 : 0) + (S.g ? S.g.pile.length : S.ecran === "res" ? 1 : 0); },
    retour: function () { var r = document.getElementById("wz-idea"), b = r && r.querySelector("[data-i=back], .id-b"); if (b) b.click(); return !!b; }
  };
  // « Pourquoi cette idée » : une phrase courte, seulement avec des faits sûrs (distance, prix, moment, lieu connu)
  function whyText(x, price) {
    var ev = x.ev, p = [], l = String(x.label || "");
    if (ev.distance != null && ev.distance <= 1) p.push(state.userPos ? "tout près de toi" : "tout près du centre-ville");
    if (price === "free") p.push("gratuit");
    if (ev.isPlace && FAMOUS_RE.test(String(ev.title || ""))) p.push("un incontournable de la ville");
    var mm = l.match(/^Commence dans (\d+) min/);
    if (mm && +mm[1] <= 90) p.push("ça commence bientôt");
    else if (/^En ce moment/.test(l)) p.push("c'est en cours");
    if (!p.length) return "";
    return p.join(", ").replace(/^./, function (c) { return c.toUpperCase(); }) + ".";
  }
  function card(x, big) {
    var ev = x.ev, color = (typeof CATEGORY_COLORS !== "undefined" && CATEGORY_COLORS[ev.category]) || "#6C757D", icon = ev.category === "Resto" ? "🍽️" : (typeof CATEGORY_ICONS !== "undefined" && CATEGORY_ICONS[ev.category]) || "📍";
    var price = typeof eventPriceType === "function" ? eventPriceType(ev) : "";
    var dist = ev.distance <= 3 ? Math.max(2, Math.round(ev.distance * 12 / 5) * 5) + " min à pied" : ev.distance.toFixed(1).replace(".", ",") + " km";
    var venue = ev.place ? String(ev.place).split(",")[0] : "";
    return '<button type="button" class="wz-i-card' + (big ? " big" : "") + '" data-i="open" data-id="' + esc(ev.id) + '"><div class="wz-i-ph">' + phHTML(ev) +
      '<span class="wz-i-pill" style="--c:' + color + '">' + icon + " " + esc(catLabel(ev).toUpperCase()) + (price === "free" ? " · Gratuit" : "") + '</span></div>' +
      '<div class="wz-i-bd"><div class="wz-i-t">' + esc(ev.title) + '</div><div class="wz-i-v">' + esc(venue) + (venue ? " · " : "") + dist + '</div>' + (ev.category === "Resto" && ev.description ? '<div style="margin:6px 0 0;font-size:13px;line-height:1.4;opacity:.8">' + esc(shortDesc(ev.description)) + '</div>' : '') + (isSocial(ev) ? '<div class="wz-i-soc" style="display:inline-block;margin:6px 0 0;padding:4px 10px;border-radius:999px;background:#E6F4F2;color:#13655F;font:800 12px inherit;font-family:inherit">🤝 Facile d’y aller seul(e)</div>' : '') + '<div class="wz-i-why">' + esc(x.label) + '</div>' + (big && whyText(x, price) ? '<div class="wz-i-why2" style="margin-top:6px;font-size:12.5px;font-weight:600;line-height:1.4;opacity:.85">Pourquoi cette idée : ' + esc(whyText(x, price)) + '</div>' : '') + (ev.lat && ev.lng ? '<span role="button" tabindex="0" class="wz-i-route" data-i="route" data-id="' + esc(ev.id) + '" style="display:inline-block;margin-top:10px;padding:8px 14px;border-radius:999px;background:#E85D3D;color:#fff;font:800 13px inherit;font-family:inherit;cursor:pointer">🚶 Itinéraire</span>' : "") + "</div></button>";
  }
  function tuile(x, big) {
    var ev = x.ev, venue = ev.place ? String(ev.place).split(",")[0] : "", titre = ev.title;
    try { titre = window.WzSelection.titre(ev) || titre; } catch (e) {}
    var d = ev.distance <= 3 ? Math.max(2, Math.round(ev.distance * 12 / 5) * 5) + " min à pied" : ev.distance.toFixed(1).replace(".", ",") + " km", free = !ev.isPlace && typeof eventPriceType === "function" && eventPriceType(ev) === "free";
    var lab = String(x.label || ""), verif = / · vérifie les horaires$/.test(lab); lab = lab.replace(/ · vérifie les horaires$/, "").replace(/ h 00$/, " h");
    return '<button type="button" class="nv-aff id-c' + (big ? " id-big" : "") + (ev.mystery ? " id-mys" : "") + '" data-i="open" data-id="' + esc(ev.id) + '" data-src="' + esc(ev.source || "") + '"><span class="thumb">' + phHTML(ev) + '</span><span class="nv-top"><span class="nv-when">' + esc(lab) + "</span>" + (free && big ? '<span class="dist free">Gratuit</span>' : "") +
      '</span><span class="info"><span class="cat">' + esc(catLabel(ev)) + (free && !big ? " · Gratuit" : "") + '</span><span class="title">' + esc(titre) + '</span><span class="nv-l"><span>' + esc(big ? [venue, d].filter(Boolean).join(" · ") : d) + "</span></span>" +
      (verif ? '<span class="nv-k">Vérifie les horaires avant de partir</span>' : window.wzHeureInconnue && window.wzHeureInconnue(ev) ? '<span class="nv-k">' + esc(window.WZ_HEURE_INCONNUE) + "</span>" : "") + "</span></button>";
  }
  // ---- « un concert demain vers 20h » : la phrase est lue par nouveau/recherche.js, la réponse vient des vraies sorties ; tout se passe sur le téléphone ----
  function jourDe(ev, j) {   // j : le jour où on irait (une expo ou une pièce qui dure des semaines a commencé avant)
    var d = j === today() ? (window.__wzIsTonight(ev) ? "Ce soir" : "Aujourd’hui") : j === plus(1) ? "Demain" : new Date(j + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
    return d.charAt(0).toUpperCase() + d.slice(1) + (mins(ev.time) != null && ev.time !== "00:00" ? " · " + hh(ev.time).replace(/^0/, "") : "");
  }
  var LIEUX = [["resto", /\b(restos?|restaurants?|manger|diner|dejeuner|brunch(er)?|gouter|bistrots?)\b/g], ["bar", /\b(bars?|boire|verres?|cocktails?|apero)\b/g], ["musee", /\bmusees?\b/g]];
  // « restaurant italien », « brunch en terrasse » : les adresses dont le nom, le genre ou le texte le dit. Aucune : on le dit, et on montre les autres tables.
  var CUISINE = { italien: "ital|pizz|trattoria|osteria", pizza: "pizz", pizzeria: "pizz", japonais: "japon|sushi|ramen|izakaya", sushi: "sushi|japon", chinois: "chin|cantonais", indien: "indien|inde\\b", thai: "thai", libanais: "liban", vietnamien: "vietnam", coreen: "coree", mexicain: "mexic", espagnol: "espagn|tapas|basque", tapas: "tapas", crepe: "creperie|crepier|galettes?", crepes: "creperie|crepier|galettes?", creperie: "creperie|crepier|galettes?", burger: "burger", vegetarien: "veget|vegan", vegan: "vegan|veget", poisson: "poisson|mer\\b|huitre", viande: "viande|grill|boucher", gastronomique: "gastronom|etoile", terrasse: "terrasse|jardin|patio|cour\\b", vue: "vue\\b|panoram", amoureux: "romanti|intim|bougie", romantique: "romanti|intim|bougie", insolite: "insolite|cache|secret|ancien", cache: "cache|secret|derriere", the: "thes?\\b", chocolat: "chocolat", patisserie: "patiss|gateau",
    traditionnel: "tradition|regional|terroir|bistrot|brasserie|bouchon|bouillon|alsac|savoy|basque|corse|provenc|breton|catalan|auvergn", terroir: "terroir|regional|tradition", francais: "franc", bouillon: "bouillon", brasserie: "brasserie", ramen: "ramen", asiatique: "asiat|japon|chin|thai|vietnam|coree|cambodg|laot|taiwan|indones", africain: "afric|senegal|ethiop|ivoir|congol|malgach", ethiopien: "ethiop", senegalais: "senegal",
    marocain: "maroc", tunisien: "tunis", algerien: "alger", oriental: "oriental|liban|syri|maroc|tunis|alger", couscous: "couscous|maroc|tunis|alger|maghreb", grec: "grec", grecque: "grec", turc: "turc|turque", turque: "turc|turque", syrien: "syri", iranien: "iran", afghan: "afghan", portugais: "portug", bresilien: "bresil", argentin: "argentin", peruvien: "peruv", georgien: "georg", armenien: "armen", russe: "russe",
    antillais: "antill|creole", creole: "creole|antill|reunion", corse: "corse", alsacien: "alsac", basque: "basque", tibetain: "tibet", nepalais: "nepal", mediterraneen: "mediterr", fondue: "fondue", bouchon: "bouchon", cave: "cave a manger|bar a vins", rooftop: "rooftop", guinguette: "guinguette", peniche: "peniche" };
  // le genre de table cherché : adresses-locales.js, chargé seulement à ce moment-là, y ajoute des adresses d'OpenStreetMap (jamais mélangées aux nôtres)
  var genre = null, enChemin = null;
  function adressesPres(deja, pret, max) {
    if (!genre) return null;
    if (window.WzAdresses) return window.WzAdresses.chercher(genre, deja, pret, max);
    enChemin = enChemin || new Promise(function (ok) { var s = document.createElement("script"); s.src = "adresses-locales.js"; s.onload = ok; s.onerror = function () { enChemin = null; s.remove(); }; document.head.appendChild(s); });
    enChemin.then(pret); return null;
  }
  function tablesPour(reste, txt) {
    var W = reste.split(" ").map(function (w) { var k = w.replace(/e?s$/, ""); return CUISINE[w] || CUISINE[k] || (/ne$/.test(k) ? CUISINE[k.slice(0, -2)] : "") || CUISINE[k.replace(/e$/, "")]; });
    if (!W.every(Boolean)) return null;   // « manger dans le noir », « dîner croisière » : une sortie, pas un genre de table
    W = W.map(function (x) { return new RegExp("\\b(" + x + ")"); });
    genre = W;
    reste = String(txt).split(/\s+/).filter(function (w) { return w && reste.split(" ").indexOf(normT(w)) >= 0; }).join(" ") || reste;   // avec ses accents
    var g = S.when; S.when = "weekend"; S.want = ["resto"];
    var l = rank(), ok = l.filter(function (x) { var t = normT([x.ev.title, x.ev.kind, x.ev.description].join(" ")); return W.every(function (w) { return w.test(t); }); });
    S.when = g; S.want = ["any"];
    return l.length ? { dit: ok.length ? "Tables : « " + reste + " »" : "Pas d’adresse « " + reste + " » dans notre sélection, voici les autres tables", l: ok.length ? ok : l, aucune: !ok.length } : null;
  }
  // « visiter un château », « balade nature », « point de vue » : des lieux à voir près de la ville, sous les vraies sorties. Les logements qui portent ces noms (« gîte du château ») sont écartés.
  var A_VOIR = [
    ["chateau", /\b(chateaux?|donjons?|citadelles?|forteresses?)\b/g, /\b(chateaux?|donjon|citadelle|forteresse)\b/, "Châteaux et forteresses"],
    ["vue", /\b(points? de vue|panoramas?|belvederes?|belles? vues?|point vue)\b/g, /\b(points? de vue|panorama|belvedere|table d.orientation)\b/, "Points de vue"],
    ["lac", /\b(lacs?|etangs?|bord de l.eau|au bord de l eau|plans? d.eau|bord eau)\b/g, /\b(lac|etang|plage|cascade|gorges|plan d.eau)\b/, "Au bord de l’eau"],
    ["plage", /\bplages?\b/g, /\bplage\b/, "Plages"],
    ["cascade", /\bcascades?\b/g, /\bcascade\b/, "Cascades"],
    ["phare", /\bphares?\b/g, /\bphare\b/, "Phares"],
    ["grotte", /\bgrottes?\b/g, /\b(grotte|gouffre)\b/, "Grottes"],
    ["foret", /\b(forets?|bois)\b/g, /\bforet\b/, "Forêts"],
    ["jardin", /\b(jardins?|parcs?)\b/g, /\b(jardins?|parcs?|arboretum)\b/, "Parcs et jardins"],
    ["eglise", /\b(eglises?|cathedrales?|abbayes?|basiliques?)\b/g, /\b(eglise|cathedrale|abbaye|basilique|collegiale)\b/, "Églises et abbayes"],
    ["balade", /\b(randonn?ees?|randos?|balades?|balader|promenades?|promener|marcher|nature|plein air|prendre l air)\b/g, /\b(foret|parc|lac|etang|gorges|cascade|sentiers?|points? de vue|belvedere|plage|jardins?|arboretum|remparts|voie verte)\b/, "Où se promener"]
  ];
  var LOGEMENT_RE = /\b(gites?|chambres?|meubles?|appart\w*|studios?|hotels?|hotes?|camping|villa|residence|auberge|hebergements?|locations?|couchages?|personnes|pers|cabanes?|seminaires?|restaurant|bistro\w*|grill|spa|brunch|reveillon|golf|cottages?|roulottes?|lodges?|accueil de groupes?|piscine)\b/;
  var PAS_VISITE_RE = /\b(gites?|chambres?|meuble|appartement|hebergements?|couchages?|sejournez|sejour chez|nuitees?|hotel \d?|hotellerie|location de (vacances|salles?)|vos (mariages|receptions|seminaires)|mariages?|habitables?|confortables?|domaine viticole|vins?|vignobles?|parc (des expositions|d.attractions?|a theme)|bibliotheque|theatre)\b/;
  // le nom doit COMMENCER par le genre de lieu (« Château de Belcastel », pas « MJC d'Onet-le-Château » ni « 405 du Parc »), ou le lieu être classé ainsi par OpenStreetMap
  var DEBUT = "^((le|la|les|l|ancienne?s?|site|ruines|vestiges|domaine|musee|grand|grande|petit|petite|visitez?|du|des|de|d|et) )*";
  function lieuVu(g, e, ti) {
    if (LOGEMENT_RE.test(ti) || PAS_VISITE_RE.test(ti + " " + normT(e.description))) return false;
    if (e.essentiel) return g[2].test(normT(e.essentiel)) && !/\b(reservoirs?|bassins? de|retention|parking|dog|canin|jeux)\b/.test(ti);
    return new RegExp(DEBUT + "(" + g[2].source.replace(/^\\b|\\b$/g, "") + ")\\b").test(ti);
  }
  function aVoir(r) {
    var t = normT(r.tape), soir = r.p === "wz-tonight" || r.moment === "soir" || r.nye || r.heure && r.heure.a >= 1020;
    if (soir || r.social || r.ville || r.types.some(function (T) { return T[1] !== "Balades et randonnées"; }) || /\b(attractions?|expositions?)\b/.test(t)) return null;
    var g = A_VOIR.filter(function (x) { return t.search(x[1]) >= 0; })[0]; if (!g) return null;
    // d'autres mots restent (« marché du château », « jardin des plantes ») : une recherche précise, pas un genre de lieu
    var reste = r.reste; A_VOIR.forEach(function (x) { reste = reste.replace(x[1], " "); });
    if (reste.replace(/\b(visiter|visite|voir|beaux?|belles?|jolie?s?|grande?s?|decouvrir|vue|point|bord|eau|air|plein|prendre|proches?|foret|famille)\b/g, " ").trim()) return null;
    var vu = {}, l = pool().filter(function (e) {
      if (!e.isPlace || e.isBar || !(e.distance <= 25)) return false;
      var ti = normT(e.title); if (!lieuVu(g, e, ti) || JUNK_PLACE_RE.test(String(e.title || "")) || isClosed(e.title)) return false;
      if (vu[ti]) return false; vu[ti] = 1; return true;
    }).map(function (e) { return { ev: e, label: "À visiter · vérifie les horaires", score: e.distance * 6 - (e.photo && !e.photoGeneric ? 30 : 0) - (e.source === "openstreetmap" ? 0 : 20) }; }).sort(function (a, b) { return a.score - b.score; });
    return l.length ? { dit: g[3], l: l } : null;
  }
  function repondre(txt, adressesSeules) {
    genre = null;
    var R = window.WzRecherche, r = Object.assign({}, R.lire(txt)), lieu = null, pres = /\b(pres de|a cote de|autour de) (moi|chez moi)\b|\ba pied\b|\btout pres\b/.test(r.tape);
    r.reste = r.reste.replace(/\b(pied|tout|cote|euros?|heures?|bonjour|salut|stp|svp|merci|bon|bonne|bien|sympa|peux|trouve[rz]?|propose[rz]?|voudrais|aimerais|connais|as|tu|ai|me|te|quand|comment|possible|sais|pas|plus|envie|idees?|ennuie|endroits?|coins?|lieux?|adresses?|chouettes?|cool|agreables?)\b/g, " ").replace(/\s+/g, " ").trim();
    if (AVEC_RE.test(normT(r.tape))) r.reste = sansQui(r.reste);
    if (r.ville) r.reste = "";
    if (/\b(rencontr\w+|connaissances?|(tout|toute) seule?|venir seule?)\b/.test(r.reste)) { r.social = true; r.reste = r.reste.replace(/\b(rencontr\w+|connaissances?|venir|seule?|toute?|monde|gens|nouvelles?|personnes?)\b/g, " ").replace(/\s+/g, " ").trim(); }
    if (!r.types.length) LIEUX.forEach(function (L) { if (!lieu && r.reste.search(L[1]) >= 0) { lieu = L[0]; r.reste = r.reste.replace(L[1], " ").replace(/\s+/g, " ").trim(); } });
    // « à Paris » alors qu'on regarde Lille : on demande avant de changer de ville, au lieu de répondre à côté
    if (r.ville && new RegExp("\\b(a|au|aux|sur|vers) " + normT(r.ville.nom).replace(/^(le|la|les) /, "") + "\\b").test(normT(r.tape))) return { dit: "", l: [], ville: r.ville, ailleurs: true };
    var s0 = S, n = nowMin(), t = today(), dit = R.dire(Object.assign({}, r, { reste: "" }));
    S = { when: "today", want: ["any"], zone: pres ? "near" : "city", large: true };
    try {
      // « café », « salon de thé » : des adresses pour le goûter ; « café philo » reste une sortie
      if (!lieu && !r.types.length && (/^cafes?$/.test(r.reste) || /\bsalons? de the\b/.test(normT(r.tape)))) { lieu = "resto"; r.reste = ""; r.gouter = true; }
      // un genre de table : « restaurant italien », « crêperie », « resto romantique »
      var plat = lieu === "resto" ? r.reste : !lieu && /^(creperie|crepe|pizzeria|pizza|burger|tapa|sushi|couscous|ramen|bouillon|bouchon)s?$/.test(r.reste) ? r.reste : r.types.length && /\b(restos?|restaurants?)\b/.test(normT(r.tape)) ? normT(r.tape).replace(/\b(restos?|restaurants?|un|une|en|de|ce|soir|demain|week|end)\b/g, " ").replace(/\s+/g, " ").trim() : "";
      if (plat && !r.ville) { var tb = tablesPour(plat, txt); if (tb) return { dit: tb.dit, l: tb.l, lieux: true, aucune: tb.aucune, ville: r.ville }; }
      if (lieu === "bar" && /^(vins?|bieres?|jeux|karaoke)$/.test(r.reste)) r.reste = "";   // « bar à vin »
      if (lieu && !r.reste) {
        var soir = r.p === "wz-tonight" || r.moment === "soir" || r.heure && r.heure.a >= 1020;
        S.want = [lieu]; S.when = r.p === "tomorrow" ? "tomorrow" : r.p && r.p !== "today" && r.p !== "wz-tonight" ? "weekend" : soir ? "tonight" : "now";
        if (lieu === "musee" && S.when === "tonight") S.when = "tomorrow";
        var envie = /\b(brunch|gouter)/.exec(r.tape); envie = envie ? envie[1] : r.gouter ? "gouter" : "";
        if (envie) S.when = "weekend";   // un brunch cherché un mardi soir : pour le week-end, pas « rien »
        var lx = rank(), sansEnvie = envie && !lx.some(function (x) { return (x.ev.envies || []).indexOf(envie) >= 0; });
        if (envie) lx = lx.filter(function (x) { return (x.ev.envies || []).indexOf(envie) >= 0; }).concat(lx.filter(function (x) { return (x.ev.envies || []).indexOf(envie) < 0; }));
        var PREF = /\bcocktail|\bvins?\b|\bbieres?\b|\bjeux\b|\bkaraoke|\bbrunch|\bmusee/.exec(r.tape), pf = PREF && PREF[0].replace(/s$/, "");
        // les bars dont on sait quelque chose (cocktails, terrasse, vue…) avant les simples noms
        if (lieu === "bar") { var plusBars = barsCherches(), dejaB = {}; plusBars.forEach(function (x) { dejaB[x.ev.id] = 1; }); lx = lx.filter(function (x) { return x.ev.caractere && !dejaB[x.ev.id]; }).concat(plusBars, lx.filter(function (x) { return !x.ev.caractere && !dejaB[x.ev.id]; })); }
        // « bar à cocktails », « musée » : d'abord ceux dont le nom ou le texte le dit
        if (pf) { var dit1 = function (x) { return normT([x.ev.title, x.ev.kind, x.ev.description].join(" ")).indexOf(pf) >= 0; }; lx = lx.filter(dit1).concat(lx.filter(function (x) { return !dit1(x); })); }
        if (lx.length) return { dit: sansEnvie ? "Pas d’adresse « " + (r.gouter ? "café" : envie === "gouter" ? "goûter" : envie) + " » dans notre sélection, voici les autres tables" : { resto: "Bonnes tables", bar: "Bars", musee: "Musées et monuments" }[lieu] + (dit ? " · " + dit.charAt(0).toLowerCase() + dit.slice(1) : ""), l: lx, lieux: true, ville: r.ville };
      }
      var lv = lieu ? null : aVoir(r); if (lv) return { dit: lv.dit, l: lv.l, lieux: true, visite: true, ville: r.ville };
      if (adressesSeules) return { dit: "", l: [], ville: r.ville };   // la recherche ne garde que les adresses : inutile de chercher aussi les sorties (0,5 s à Paris sur un téléphone lent)
      var tout = pool().filter(function (e) {
        if (e.isPlace) return !JUNK_PLACE_RE.test(String(e.title || ""));
        if (!e.date || (e.dateFin || e.dateEnd || e.date) < t || isClosed(e.title) || SKIP_RE.test(String(e.title || ""))) return false;
        var m = mins(e.time); return !(e.date === t && m != null && e.time !== "00:00" && m < n - 30 && !/^(Expo|Marché|Brocante)/.test(e.category));
      });
      var cherche = function (o) {
        var q = Object.assign({}, r, o), W = q.reste ? q.reste.split(" ") : [], vu = {}, c = q.heure ? (q.heure.b >= 1440 ? q.heure.a : q.heure.a <= 0 ? q.heure.b : (q.heure.a + q.heure.b) / 2) : null;
        var debut = q.p === "tomorrow" ? plus(1) : q.p === "wz-weekend" ? weekendDates()[0] : /^range:/.test(q.p || "") ? q.p.slice(6, 16) : /^\d{4}-/.test(q.p || "") ? q.p : t; if (debut < t) debut = t;
        return tout.filter(function (e) {
          if (e.isPlace) { var th = " " + normT(e.title); return W.length && !q.p && !q.heure && !q.types.length && !q.gratuit && W.every(function (w) { return th.indexOf(" " + w) >= 0; }); }   // « louvre » : le lieu lui-même
          if (!R.garde(e, q) || !matchesPeriod(e, q.p || null)) return false;
          if (q.social && !isSocial(e)) return false;
          if (!W.length) return true;
          var h = " " + normT([e.title, e.place, e.category, e.description].join(" ")); return W.every(function (w) { return h.indexOf(" " + w) >= 0; });
        }).map(function (e) {
          var m = mins(e.time), ti = normT(e.title), le = e.date > debut ? e.date : debut, j = Math.round((new Date(le) - new Date(t)) / 864e5);
          return { ev: e, label: e.isPlace ? "À visiter · vérifie les horaires" : jourDe(e, le), score: e.isPlace ? -200 + e.distance * 6 : j * 60 + (c != null && m != null ? Math.abs(m - c) / 2 : m == null || e.time === "00:00" ? 60 : 0) + e.distance * 6 - (e.photo && !e.photoGeneric && !e.photoVenue ? 40 : 0) - (W.length && W.every(function (w) { return (" " + ti).indexOf(" " + w) >= 0; }) ? 120 : 0) + (PRATIQUE_RE.test(e.title) || SLOW_RE.test(e.title) ? 120 : 0) + (STAGE_RE.test(e.title) ? 300 : 0) };
        }).sort(function (a, b) { return a.score - b.score; }).filter(function (x) { var k = normT(x.ev.title); if (vu[k]) return false; vu[k] = 1; return true; });
      };
      // d'abord exactement ce qui est demandé ; sinon on élargit une chose à la fois, et on le dit
      var E = [[{}, ""]], precis = r.social || r.types.length || r.gratuit || r.reste;
      if (r.heure) E.push([{ heure: null }, "Pas à cette heure‑là, mais j’ai ça"]);
      if (r.moment) E.push([{ heure: null, moment: "" }, "Pas à ce moment-là, mais j’ai ça"]);
      if (r.social) E.push([{ social: false }, "Rien de spécial pour rencontrer du monde, mais j’ai ça"], [{ social: false, types: [] }, "Rien de spécial pour rencontrer du monde, mais j’ai ça"]);
      if (r.p && precis) { if (r.heure) E.push([{ p: null, nye: false }, "Pas ce jour-là, mais j’ai ça"]); E.push([{ p: null, nye: false, heure: null, moment: "" }, "Pas ce jour-là, mais j’ai ça"]); }
      if (r.reste && r.compris) E.push([{ reste: "" }, "Rien pour « " + r.mots + " », mais j’ai ça"], [{ reste: "", heure: null, moment: "" }, "Rien pour « " + r.mots + " », mais j’ai ça"]);
      for (var i = 0; i < E.length; i++) { var l = cherche(E[i][0]); if (l.length) return { dit: E[i][1] && !(r.social && !R.dire(r)) ? "Tu cherchais : " + R.dire(r).replace(/^./, function (x) { return x.toLowerCase(); }) : R.dire(r), titre: E[i][1], l: l, ville: r.ville }; }
      return { dit: "", l: [], ville: r.ville };
    } finally { S = s0; }
  }
  function screenReponse() {
    var r = root(), lst = S.ranked.slice(S.offset, S.offset + 3), n = S.ranked.length, reste = n - S.offset - 3, rep = S.rep || {}; S.ecran = "res";
    var h = head() + '<button type="button" class="id-b" data-i="again">← Toutes les envies</button>' + champ();
    var v = rep.ville ? '<button type="button" class="wz-i-alt" data-i="qville" data-v="' + esc(rep.ville.cle) + '">' + (rep.ailleurs ? "Oui, chercher " : "Chercher ") + esc(aVille(rep.ville.nom)) + "</button>" : "";
    var ad = !v && !rep.attend && !S.offset ? adressesPres(rep.aucune ? [] : S.ranked, function () { var z = document.getElementById("wz-idea"); if (S.rep === rep && z && !S.offset && !z.querySelector("#wz-i-map") && z.scrollTop < 40) screenReponse(); }) : null;
    // aucune de nos tables ne fait cette cuisine : ces adresses-là répondent, plutôt que « les autres tables »
    if (ad && (rep.aucune || !lst.length)) { r.innerHTML = h + ad; r.scrollTop = 0; return; }
    if (!lst.length) {
      if (rep.ailleurs) v = v.replace("wz-i-alt", "wz-i-go");
      h += "<h1>" + (rep.ailleurs ? "Tu cherches " + esc(aVille(rep.ville.nom)) + " ?" : rep.attend ? "Je cherche…" : "Je n’ai pas trouvé") + '</h1><div class="wz-i-sub">' + (rep.attend ? "Les sorties arrivent, encore un instant." : rep.ailleurs ? "Le site passera sur cette ville. Tu pourras revenir quand tu veux." : v ? "Je regarde seulement dans ta ville." : "Dis-moi un type de sortie, un jour, une heure. Par exemple :") + '</div><div class="wz-i-col">' + v +
        (rep.attend || v ? "" : ["Concert ce soir", "Expo demain après-midi", "Gratuit ce week-end"].map(function (x) { return '<button type="button" class="wz-i-alt" data-i="qex">' + x + "</button>"; }).join("")) + "</div>";
      r.innerHTML = h; r.scrollTop = 0; return;
    }
    h += "<h1>" + esc(rep.titre || (n > 1 ? "J’ai trouvé " + n + (rep.lieux ? " idées" : " sorties") : "J’ai trouvé ça")) + "</h1>" + (rep.dit ? '<div class="wz-i-sub">' + esc(rep.dit) + "</div>" : "") + (v ? '<div class="id-a">' + v + "</div>" : "") + blocs(lst, reste) + (ad || "");
    r.innerHTML = h; r.scrollTop = 0; formes(r);
  }
  function aVille(n) { return /^Le /.test(n) ? "au " + n.slice(3) : /^Les /.test(n) ? "aux " + n.slice(4) : "à " + n; }
  var essai = 0, enRoute = false;   // enRoute : les sorties d'une nouvelle ville n'ont pas encore commencé à arriver
  function demander(q) {
    q = String(q || "").trim(); if (!q || !window.WzRecherche) return; S.g = null; try { if (flou(q)) return; } catch (e) {}
    var x = repondre(q), moi = ++essai; if (q !== S.q) S.debut = Date.now();
    // sorties encore en route : on attend avant de répondre « pas ce jour-là » (8 s au plus), et on complète la réponse ensuite
    var att = (window.__wzDataLoading || enRoute) && !x.ailleurs, pret = !att || x.l.length && !x.titre || Date.now() - S.debut > 8000;
    S.q = q; S.mood = null; S.want = []; S.rep = pret ? x : { l: [], attend: true }; S.ranked = pret ? x.l : []; S.offset = 0; S.nb = 0; screenReponse();
    if (att && Date.now() - S.debut < 20000) (function encore() { setTimeout(function () {
      var r = document.getElementById("wz-idea"); if (moi !== essai || !r || S.q !== q || S.offset || r.scrollTop > 40 || r.querySelector("#wz-i-map") || (document.activeElement && document.activeElement.id === "id-q")) return;
      if ((window.__wzDataLoading || enRoute) && pret) return encore(); demander(q);
    }, 500); })();
  }
  document.addEventListener("submit", function (e) { var f = e.target.closest && e.target.closest(".id-q"); if (!f) return; e.preventDefault(); var i = f.querySelector("input"); if (!i.value.trim()) return i.focus(); i.blur(); track("idea_question"); demander(i.value); }, true);
  // la première idée en grand, les deux suivantes côte à côte
  function blocs(lst, reste) {
    var x = lst[0], pq = whyText(x, "");
    return tuile(x, true) +
      (pq || x.ev.category === "Resto" && x.ev.description ? '<p class="id-pq">' + esc(pq || shortDesc(x.ev.description)) + "</p>" : "") + (isSocial(x.ev) ? '<p class="id-pq">🤝 Facile d’y aller seul(e).</p>' : "") +
      '<div class="id-a">' + (x.ev.lat && x.ev.lng ? '<button type="button" class="wz-i-alt" data-i="route" data-id="' + esc(x.ev.id) + '">🧭 Y aller</button>' : "") + (x.ev.isPlace ? "" : '<button type="button" class="wz-i-alt" data-i="ishare" data-id="' + esc(x.ev.id) + '">Envoyer à un ami</button>') + "</div>" +
      (lst.length > 1 ? '<div class="id-2' + (lst.length < 3 ? " id-1" : "") + '">' + lst.slice(1).map(function (y) { return tuile(y, false); }).join("") + "</div>" : "") +
      (reste > 0 ? '<div class="wz-i-lab id-au">' + (reste > 1 ? "Encore " + reste.toLocaleString("fr-FR") + " idées" : "Encore une idée") + '</div><div class="id-l" id="id-suite">' + lignes() + "</div>" + (S.ranked.slice(S.offset + 3).some(function (y) { return / · vérifie les horaires$/.test(y.label || ""); }) ? '<p class="id-pq id-vh">Bars, tables et lieux : vérifie les horaires avant de partir.</p>' : "") + plusDe() : "");
  }
  // tout le reste du choix, en liste : 8 lignes d'abord, puis 10 de plus à chaque fois, sans perdre ce qu'on a déjà vu
  var EMO = { "Bar": "🍸", "Resto": "🍽️", "Musique": "🎶", "Spectacles": "🎭", "Expo": "🖼️", "Soirée": "🪩", "Festival": "🎪", "Famille": "🎈", "Sport": "⚽", "Marché": "🧺", "Brocante": "🏺", "À voir": "🏛️" };
  function ligne(x) {
    var ev = x.ev, t = ev.title, lab = String(x.label || "").replace(/ · vérifie les horaires$/, "").replace(/ h 00$/, " h"), v = ev.place ? String(ev.place).split(",")[0].trim() : "";
    try { t = window.WzSelection.titre(ev) || t; } catch (e) {}
    if (!/[a-zà-ÿ]{3}/i.test(v) || normT(v) === normT(ev.city)) v = "";
    var d = ev.distance <= 3 ? Math.max(2, Math.round(ev.distance * 12 / 5) * 5) + " min à pied" : ev.distance.toFixed(1).replace(".", ",") + " km";
    var im = '<i aria-hidden="true">' + (EMO[ev.category] || "✨") + "</i>" + (ev.photo && !ev.photoGeneric && !ev.mystery ? eventPhotoHTML(ev) : "");
    return '<button type="button" class="id-r" data-i="open" data-id="' + esc(ev.id) + '" data-src="' + esc(ev.source || "") + '"><span class="id-ri">' + im + '</span><span class="id-rt"><b>' + esc(t) + "</b><small>" + esc([lab, v, d].filter(Boolean).join(" · ")) + "</small></span></button>";
  }
  function lignes(de) { var a = S.offset + 3; return S.ranked.slice(de || a, a + (S.nb || 8)).map(ligne).join(""); }
  function plusDe() { var n = S.ranked.length - S.offset - 3 - (S.nb || 8); return n > 0 ? '<button type="button" class="wz-i-alt" data-i="more">Voir plus d’idées · ' + n.toLocaleString("fr-FR") + "</button>" : ""; }
  function encorePlus(b) {
    var de = S.offset + 3 + (S.nb || 8), l = document.getElementById("id-suite"), p; S.nb = (S.nb || 8) + 10; if (!l) return screenResult();
    l.insertAdjacentHTML("beforeend", lignes(de)); p = l.children[de - S.offset - 3]; b.outerHTML = plusDe(); if (p) p.focus({ preventScroll: true });
  }
  function formes(r) {
    [].forEach.call(r.querySelectorAll(".id-c .thumb > img"), function (im) {
      var f = function () { if (window.__nvForme) window.__nvForme(im, im.closest(".id-c")); };
      if (im.complete) f(); else im.addEventListener("load", f);
    });
  }
  function screenResult() {
    if (S.g) return screenTrouve();
    if (S.q) return screenReponse();
    var r = root(); S.ecran = "res";
    var lst = S.ranked.slice(S.offset, S.offset + 3), m = mood(S.mood), quoi = m ? " " + m[4] : "", reste = S.ranked.length - S.offset - 3;
    var h = head() + '<button type="button" class="id-b" data-i="again">← Changer d’envie</button>';
    if (!lst.length) {
      // jamais de cul-de-sac : seulement les autres moments où il y a vraiment quelque chose
      var ailleurs = WHEN.map(function (w) { return [w[0], w[1], w[0] === S.when ? 0 : idees(w[0], S.want).length]; }).filter(function (w) { return w[2]; });
      h += "<h1>" + (window.__wzDataLoading ? "Les sorties arrivent…" : "Rien " + (quoi ? quoi.trim() + " " : S.want[0] === "any" ? "" : "pour ce choix ") + MOMENT[S.when]) + "</h1>" + seg() + '<div class="wz-i-sub">' + (window.__wzDataLoading ? "Encore un instant." : ailleurs.length ? "Mais il y a de quoi faire à un autre moment :" : S.zone === "near" ? "Regarde un peu plus loin, ou change d’envie." : "Essaie une autre envie : on ne te propose que ce qui existe vraiment.") + '</div><div class="wz-i-col">' +
        (window.__wzDataLoading ? "" : ailleurs.map(function (w, i) { return '<button type="button" class="' + (i ? "wz-i-alt" : "wz-i-go") + '" data-i="when" data-v="' + w[0] + '">' + w[1] + " · " + nIdees(w[2]) + "</button>"; }).join("") + (S.zone === "near" ? '<button type="button" class="wz-i-alt" data-i="zone" data-v="city">Chercher dans toute la ville</button>' : "")) + "</div>";
      // rien pour cette envie ne veut pas dire rien du tout : on montre ce qu'il y a d'autre au même moment
      var autres = window.__wzDataLoading || S.want[0] === "any" ? [] : idees(S.when, ["any"]).slice(0, 4);
      if (autres.length) h += '<div class="wz-i-lab id-au">Sinon, ' + MOMENT[S.when] + '</div><div class="id-2' + (autres.length < 2 ? " id-1" : "") + '">' + autres.slice(0, autres.length === 3 ? 2 : 4).map(function (y) { return tuile(y, false); }).join("") + "</div>";
      r.innerHTML = h; formes(r); if (window.__wzDataLoading) attendre(); return;
    }
    // peu de choix pour cette envie : on complète avec d'autres sorties du même moment, dites comme telles
    var plusL = [];
    if (S.ranked.length < 3 && S.want[0] !== "any") { var pris = S.ranked.map(function (x) { return x.ev.id; }); plusL = idees(S.when, ["any"]).filter(function (x) { return pris.indexOf(x.ev.id) < 0; }).slice(0, 2); }
    h += "<h1>" + (lst.length > 1 ? S.ranked.length.toLocaleString("fr-FR") + " idées" : "Une idée") + quoi + "</h1>" + seg() + blocs(lst, reste) +
      plusTard() + (plusL.length ? '<div class="wz-i-lab">Et aussi ' + MOMENT[S.when] + '</div><div class="id-2' + (plusL.length < 2 ? " id-1" : "") + '">' + plusL.map(function (y) { return tuile(y, false); }).join("") + "</div>" : "");
    r.innerHTML = h; r.scrollTop = 0; formes(r);
  }
  // moins de 6 idées pour cette envie : on montre aussi celles des moments suivants, chaque ligne dit son jour
  function plusTard() {
    if (S.ranked.length > 5 || S.want[0] === "any") return "";
    var vu = {}, l = [], o = ["now", "tonight", "tomorrow", "weekend"]; S.ranked.forEach(function (x) { vu[x.ev.id] = 1; });
    o.slice(o.indexOf(S.when) + 1).forEach(function (w) { idees(w, S.want).forEach(function (x) { if (!vu[x.ev.id] && l.length < 8) { vu[x.ev.id] = 1; l.push(x); } }); });
    return l.length ? '<div class="wz-i-lab id-au">Un peu plus tard</div><div class="id-l">' + l.map(ligne).join("") + "</div>" : "";
  }
  // écran ouvert avant l'arrivée des sorties : on réessaie tout seul
  function attendre() { setTimeout(function () { if (document.getElementById("wz-idea") && S.ecran === "res" && !S.ranked.length) go(); }, 700); }
  function go() { S.ranked = idees(S.when, S.want); S.offset = 0; S.nb = 0; screenResult(); }

  // retour depuis une fiche : on retrouve ses idées, à la même place (sauf si on est parti ailleurs par la barre du bas)
  var suite = null;
  function garder() { var r = document.getElementById("wz-idea"); suite = r && S.ecran === "res" ? { s: S, y: r.scrollTop } : null; }
  document.addEventListener("click", function (e) { if (suite && e.isTrusted && e.target.closest && e.target.closest("#wz-nav, .bottomnav, #nv-head")) suite = null; }, true);
  function guetter() {
    var d = document.getElementById("view-detail"); if (!d) return;
    new MutationObserver(function () {
      if (!suite || !d.classList.contains("hidden")) return;
      var x = suite, a = document.getElementById("view-discover"); suite = null;
      if (!a || a.classList.contains("hidden")) return;
      S = x.s; document.body.classList.add("wz-idea-open"); screenResult(); root().scrollTop = x.y;
    }).observe(d, { attributes: true, attributeFilter: ["class"] });
  }
  guetter();

  // ---- itinéraire à pied, affiché dans le site (carte Leaflet + tracé) ----
  var rmap = null;
  function killMap() { if (rmap) { try { rmap.remove(); } catch (e) {} rmap = null; } }
  function findEv(id) { var ad = window.WzAdresses && window.WzAdresses.fiche(id); if (ad) return ad; var bb = barById(id); if (bb) return barEv(bb); if (isRestoId(id)) { var rr = (window.__wzRestos || []).filter(function (x) { return x.id === id; })[0]; return rr ? restoEv(rr) : null; } try { return allEvents().filter(function (e) { return String(e.id) === String(id); })[0]; } catch (e) { return null; } }
  // plan, à pied, à vélo, transports (route-modes.js), pour un lieu ; à défaut, l'ancien écran à pied
  function ouvrirPlan(ev) {
    var f = function () {
      if (!window.__wzOpenRoute) return document.getElementById("wz-idea") ? screenRoute(ev.id) : window.open("https://www.openstreetmap.org/?mlat=" + ev.lat + "&mlon=" + ev.lng + "#map=17/" + ev.lat + "/" + ev.lng, "_blank");
      window.__wzOpenRoute(Object.assign({}, ev, { lat: +ev.lat, lng: +ev.lng, exact: !ev.approx && !ev.noGeo && !ev.geoApprox, note: (/^Adresse/.test(ev.credit || "") ? ev.credit + " · " : "") + "Vérifie les horaires avant de te déplacer." }));
    };
    if (window.__wzOpenRoute && typeof L !== "undefined" || !window.__wzPlusTard) return f();
    window.__wzPlusTard().then(f);
  }
  function screenRoute(id) {
    var ev = findEv(id), r = root();
    if (!ev || !ev.lat || !ev.lng) return screenResult();
    killMap(); if (S.ecran === "res" && !document.getElementById("wz-i-map")) S.yr = r.scrollTop;
    r.innerHTML = head() + '<div class="wz-i-k">Itinéraire à pied</div><h1 style="font-size:22px">' + esc(ev.title) + '</h1>' +
      '<div id="wz-i-map" style="height:300px;border-radius:18px;overflow:hidden;background:#EEF0F4;margin:8px 0 10px"></div>' +
      '<div id="wz-i-rinfo" class="wz-i-sub" style="font-weight:700">Calcul du trajet…</div>' + (ev.credit || ev.category === "Resto" ? '<div class="wz-i-sub" style="font-size:12px;opacity:.6">' + (ev.credit ? esc(ev.credit) + ' · ' : '') + 'vérifie les horaires avant de partir</div>' : '') +
      '<button type="button" class="wz-i-alt ghost" data-i="back">← Retour aux idées</button>';
    r.scrollTop = 0;
    var box = document.getElementById("wz-i-map"), info = document.getElementById("wz-i-rinfo");
    if (typeof L === "undefined" || !L.map) { box.innerHTML = '<div style="padding:18px;font:13px system-ui;color:#6B7280">La carte n’a pas pu se charger. Vérifie ta connexion.</div>'; info.textContent = ""; return; }
    var to = [+ev.lat, +ev.lng], from = null;
    try { var ref = referencePoint(); if (ref && ref.lat && ref.lng) from = [+ref.lat, +ref.lng]; } catch (e) {}
    try {
      rmap = L.map(box, { zoomControl: true, scrollWheelZoom: false });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>', maxZoom: 19 }).addTo(rmap);
      L.marker(to, { icon: L.divIcon({ className: "", iconSize: [32, 32], iconAnchor: [16, 16], html: '<div style="width:32px;height:32px;border-radius:50%;background:#E85D3D;color:#fff;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font-size:15px">📍</div>' }) }).addTo(rmap);
      if (from) L.circleMarker(from, { radius: 8, color: "#fff", weight: 3, fillColor: "#2563EB", fillOpacity: 1 }).addTo(rmap);
      rmap.setView(to, 15);
      setTimeout(function () { try { rmap.invalidateSize(); } catch (e) {} }, 250);
    } catch (e) { box.innerHTML = '<div style="padding:18px;font:13px system-ui;color:#6B7280">La carte n’a pas pu se charger.</div>'; return; }
    if (!from) { info.textContent = "Active ta position pour voir le trajet à pied."; return; }
    function draw(coords, txt) {
      try { var pl = L.polyline(coords, { color: "#2563EB", weight: 6, opacity: .9 }).addTo(rmap); rmap.fitBounds(pl.getBounds(), { padding: [30, 30], maxZoom: 17 }); } catch (e) {}
      info.textContent = txt;
    }
    fetch("https://router.project-osrm.org/route/v1/foot/" + from[1] + "," + from[0] + ";" + to[1] + "," + to[0] + "?overview=full&geometries=geojson")
      .then(function (x) { return x.json(); })
      .then(function (d) {
        var rt = d && d.routes && d.routes[0]; if (!rt) throw new Error("no route");
        draw(rt.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }), "🚶 " + Math.max(1, Math.round(rt.distance / 80)) + " min à pied · " + (rt.distance / 1000).toFixed(1).replace(".", ",") + " km");
      })
      .catch(function () {
        var R = Math.PI / 180, dl = (to[0] - from[0]) * R, dn = (to[1] - from[1]) * R, aa = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(from[0] * R) * Math.cos(to[0] * R) * Math.sin(dn / 2) * Math.sin(dn / 2), m = 12742000 * Math.asin(Math.sqrt(aa));
        draw([from, to], "🚶 environ " + Math.max(1, Math.round(m * 1.3 / 80)) + " min à pied (à vol d’oiseau)");
      });
  }

  // ---- « Surprends-moi » : 1 toucher = 1 sortie, qu'on peut affiner par envie et par moment ----
  var SW = [["now", "Maintenant"], ["tonight", "Ce soir"], ["tomorrow", "Demain"], ["weekend", "Ce week-end"]];
  var SWANT = ["any", "social", "musique", "soiree", "spectacle", "bar", "resto", "expo", "musee", "sport", "marche", "famille", "festival"];
  function track(n, p) { try { if (typeof analytics !== "undefined" && analytics && analytics.logEvent) analytics.logEvent(n, p || {}); } catch (e) {} }
  function loadWant() { try { var v = localStorage.getItem("wz-surprise-want"); if (v && SWANT.indexOf(v) !== -1) return v; } catch (e) {} return "any"; }
  function saveWant(v) { try { localStorage.setItem("wz-surprise-want", v); } catch (e) {} }
  function surpriseCss() {
    if (document.getElementById("wz-s-css")) return;
    var st = document.createElement("style"); st.id = "wz-s-css";
    st.textContent = '#wz-idea .wz-s-row{display:flex;gap:8px;overflow-x:auto;margin:0 0 10px;padding-bottom:4px;-webkit-overflow-scrolling:touch;scrollbar-width:none}#wz-idea .wz-s-row::-webkit-scrollbar{display:none}#wz-idea .wz-s-row .wz-i-c{flex:none;padding:9px 13px;font-size:13px;white-space:nowrap}' +
      '#wz-idea .wz-s-btns{display:flex;gap:10px;margin-top:2px}#wz-idea .wz-s-btns .wz-i-go,#wz-idea .wz-s-btns .wz-i-alt{flex:1;width:auto;margin:0;padding:15px 8px}' +
      '#wz-idea .wz-s-send{margin-top:10px}' +
      '#wz-idea .wz-t-row{display:flex;gap:8px;margin:0 46px 14px 0}#wz-idea .wz-t{flex:1;padding:10px 8px;border-radius:14px;border:1.5px solid #D5D9E1;background:#fff;color:#14213D;font:800 14px inherit;font-family:inherit;cursor:pointer}#wz-idea .wz-t.on{background:#14213D;border-color:#14213D;color:#fff}' +
      '#wz-idea .wz-q-h{margin:2px 0 4px;font-family:Georgia,"Times New Roman",serif;font-size:28px;line-height:1.15;font-weight:700;color:#14213D;text-wrap:balance}#wz-idea .wz-q-sub{font-size:14px;color:#5B6786;margin:0 0 16px}' +
      '#wz-idea .wz-q-stop{display:flex;gap:10px}#wz-idea .wz-q-when{width:50px;flex:none;text-align:right;padding-top:12px}#wz-idea .wz-q-when b{display:block;font-size:17px;color:#14213D;font-variant-numeric:tabular-nums}#wz-idea .wz-q-when i{display:block;font-style:normal;font-size:11px;color:#6B7280}' +
      '#wz-idea .wz-q-bar{width:3px;border-radius:2px;flex:none;margin:6px 0}' +
      '#wz-idea .wz-q-body{flex:1;min-width:0;border:1px solid #E5E7EB;border-radius:16px;background:#fff;overflow:hidden;box-shadow:0 8px 20px -16px rgba(20,33,61,.4);padding:0 0 12px}' +
      '#wz-idea .wz-q-ph{height:104px;background:#EEF2F9;overflow:hidden}#wz-idea .wz-q-ph img,#wz-idea .wz-q-ph svg{width:100%;height:100%;object-fit:cover;display:block}' +
      '#wz-idea .wz-q-kind{font-size:11.5px;letter-spacing:.06em;font-weight:800;margin:10px 14px 0}#wz-idea .wz-q-ttl{font-family:Georgia,"Times New Roman",serif;font-size:17px;font-weight:700;line-height:1.25;color:#14213D;margin:3px 14px}#wz-idea .wz-q-v{font-size:13px;color:#4B5563;margin:0 14px;line-height:1.35}' +
      '#wz-idea .wz-q-acts{display:flex;gap:14px;margin:8px 14px 0;flex-wrap:wrap}#wz-idea .wz-q-lnk{border:0;background:none;padding:2px 0;color:#E85D3D;font:800 13px inherit;font-family:inherit;cursor:pointer}#wz-idea .wz-q-lnk.dim{color:#6B7280;font-weight:700}' +
      '#wz-idea .wz-q-none{margin:8px 14px 0;font-size:12.5px;color:#C2492F;font-weight:700}' +
      '#wz-idea .wz-q-hop{margin:-2px 0 8px 60px;font-size:12px;color:#6B7280}' +
      '#wz-idea .wz-q-exp{display:flex;gap:10px;margin:14px 0 10px}#wz-idea .wz-q-exp button{flex:1;border-radius:14px;padding:14px 6px;font-size:14.5px;font-weight:800;cursor:pointer;font-family:inherit}#wz-idea .wz-q-b1{border:0;background:#1f6f78;color:#fff}#wz-idea .wz-q-b2{border:1.5px solid #E85D3D;background:transparent;color:#E85D3D}' +
      '#wz-idea .wz-q-note{border-radius:14px;padding:12px 14px;background:#F1F3F7;font-size:13.5px;line-height:1.45;color:#4B5563;margin:0 0 6px}#wz-idea .wz-q-note b{display:block;font-size:12px;color:#6B7280;letter-spacing:.04em;margin-bottom:4px}' +
      '#wz-idea .wz-p-tl{margin:4px 0 12px}#wz-idea .wz-p-card{display:block;width:100%;margin:0;padding:12px;border:1px solid #DDE4F0;border-radius:18px;background:#fff;color:#14213D;text-align:left;font-family:inherit;cursor:pointer;box-shadow:0 10px 22px -18px rgba(20,33,61,.5)}' +
      '#wz-idea .wz-p-t{font-size:12px;font-weight:800;letter-spacing:.4px;color:#C2492F;margin:0 0 8px}' +
      '#wz-idea .wz-p-b{display:flex;gap:12px;align-items:center}#wz-idea .wz-p-ph{flex:none;width:84px;height:84px;border-radius:14px;overflow:hidden;background:#EEF2F9}#wz-idea .wz-p-ph img,#wz-idea .wz-p-ph svg{width:100%;height:100%;object-fit:cover;display:block}' +
      '#wz-idea .wz-p-x{min-width:0}#wz-idea .wz-p-cat{font-size:11px;font-weight:800;letter-spacing:1.1px;color:#1F8F86;margin:0 0 3px}#wz-idea .wz-p-n{font-size:16px;font-weight:700;line-height:1.25;margin:0 0 3px;overflow-wrap:anywhere}#wz-idea .wz-p-v{font-size:12.5px;color:#5B6786;line-height:1.35}' +
      '#wz-idea .wz-p-walk{margin:6px 0 6px 14px;padding-left:12px;border-left:2px dotted #B9C3D6;font-size:12.5px;font-weight:600;color:#5B6786;min-height:22px;display:flex;align-items:center}' +
      '#wz-idea .wz-p-sw{display:block;margin:8px 0 0 auto;padding:8px 14px;border:1px solid #F0C9BE;border-radius:999px;background:#FFF4F0;color:#C2492F;font:700 12.5px/1.2 inherit;font-family:inherit;cursor:pointer}#wz-idea .wz-p-share{width:100%;margin:12px 0 6px}#wz-idea .wz-p-note{margin:12px 0 4px;padding:11px 13px;border-radius:14px;background:#EEF2F9;color:#5B6786;font-size:12.5px;line-height:1.45}' +
      '#wz-idea .wz-s-plan{margin-top:10px}' +
      'html body.wz-v2:not(.wz-nocity) #view-discover #sc-surprise .wz-l::before{content:"Surprends-moi" !important}html body.wz-v2:not(.wz-nocity) #view-discover #sc-surprise .wz-l::after{content:"Une sortie près de toi, en 1 clic" !important}';
    document.head.appendChild(st);
  }
  function surpriseRank() {
    S.want = S.sw === "any" ? ["any"] : [S.sw]; S.zone = "city";
    S.ranked = rank(); S.offset = 0;
  }
  function tabsHtml(cur) {
    return '<div class="wz-t-row"><button type="button" class="wz-t' + (cur === "idea" ? " on" : "") + '" data-i="tab" data-v="idea">🎲 Une idée</button><button type="button" class="wz-t' + (cur === "plan" ? " on" : "") + '" data-i="tab" data-v="plan">🎁 Un programme</button></div>';
  }

  // ---- « Dîner surprise près de toi » : une adresse cachée choisie à la main, à moins de 15 min à pied ----
  // dîner de 19 h à 22 h, déjeuner de 11 h 30 à 14 h ; on ne propose que les « perles » (sans photo, volontairement)
  function dinnerSlot() {
    var m = nowMin();
    if (m >= 19 * 60 && m < 22 * 60) return "diner";
    if (m >= 11 * 60 + 30 && m < 14 * 60) return "dejeuner";
    return "";
  }
  function dinnerList(slot, maxMin) {
    var ref = null; try { ref = referencePoint(); } catch (e) {}
    if (!ref || !ref.lat || !ref.lng) return [];
    var out = [];
    (window.__wzRestos || []).forEach(function (r) {
      if (!r || !/^perle-/.test(String(r.id || "")) || typeof r.la !== "number" || typeof r.lo !== "number") return;
      var ok = (r.e || []).indexOf(slot) !== -1 || (slot === "dejeuner" && (r.e || []).indexOf("brunch") !== -1);
      if (!ok) return;
      var km = haversineKm(ref.lat, ref.lng, r.la, r.lo);
      if (walkMin(km) > maxMin) return;
      out.push({ r: r, km: km });
    });
    out.sort(function (a, b) { return a.km - b.km; });
    return out;
  }
  function screenDinner() {
    var slot = S.dSlot || dinnerSlot(), name = slot === "dejeuner" ? "Déjeuner" : "Dîner", r = root();
    S.dSlot = slot;
    var maxMin = S.dMax || 15, list = dinnerList(slot, maxMin);
    var h = '<button type="button" class="wz-i-x" data-i="close" aria-label="Fermer">✕</button><div class="wz-i-k" style="margin:2px 0 14px">🍽️ ' + name.toUpperCase() + ' SURPRISE</div>';
    if (!list.length) {
      h += '<h1 style="font-size:24px">Pas d’adresse cachée à moins de ' + maxMin + ' min</h1><div class="wz-i-sub">On n’a pas encore d’adresse dans ce quartier.</div>';
      if (maxMin < 30) h += '<button type="button" class="wz-i-go" data-i="dfar">Chercher plus loin (30 min)</button>';
      h += '<button type="button" class="wz-i-alt" data-i="dback">Voir une autre idée de sortie</button>' +
        '<div class="wz-q-note" style="margin-top:12px">Plus loin, c’est à pied ou en transport : on te montre la distance avant de choisir.</div>';
      r.innerHTML = h; r.scrollTop = 0; return;
    }
    var x = list[(S.dOff || 0) % list.length], ev = restoEv(x.r);
    ev.distance = x.km;
    track("surprise_dinner_show", { slot: slot });
    h += '<h1 style="font-size:26px">Une adresse cachée t’attend</h1>' +
      '<div class="wz-i-ph" style="border-radius:18px;overflow:hidden;margin:8px 0 12px">' + phHTML(ev) + '</div>' +
      '<div class="wz-i-k" style="color:#1F8F86">' + name.toUpperCase() + ' · ADRESSE CACHÉE</div>' +
      '<div class="wz-i-t" style="font-size:22px;font-weight:800;margin:2px 0 4px">' + esc(ev.title) + '</div>' +
      '<div class="wz-i-sub" style="margin:0 0 6px">' + esc(ev.kind || "") + (ev.city ? " · " + esc(ev.city) : "") + '</div>' +
      (ev.description ? '<div class="wz-i-sub" style="margin:0 0 10px">' + esc(ev.description) + '</div>' : "") +
      '<div class="wz-i-sub" style="font-weight:700;margin:0 0 12px">🚶 ' + walkMin(x.km) + ' min à pied · ' + (x.km < 1 ? Math.round(x.km * 1000) + ' m' : x.km.toFixed(1) + ' km') + ' · vérifie les horaires</div>' +
      '<button type="button" class="wz-i-go" data-i="droute" data-id="' + esc(ev.id) + '">Y aller</button>' +
      (list.length > 1 ? '<button type="button" class="wz-i-alt" data-i="dnext">Une autre adresse</button>' : '') +
      '<div class="wz-q-note" style="margin-top:12px">Whazup ne dévoile pas de photo : la surprise fait partie du plaisir.</div>';
    r.innerHTML = h; r.scrollTop = 0;
  }

  function screenSurprise() {
    var r = root(), x = S.ranked[S.offset];
    var wl = (SW.filter(function (w) { return w[0] === S.when; })[0] || [0, ""])[1].toLowerCase();
    var wsel = S.sw && S.sw !== "any" ? (WANT.filter(function (y) { return y[0] === S.sw; })[0] || [0, ""])[1] : "";
    var showRows = S.refine || !x;
    var h = '<button type="button" class="wz-i-x" data-i="close" aria-label="Fermer">✕</button>' + (S.after ? "" : tabsHtml("idea")) + '<div class="wz-i-k" style="margin:2px 0 14px">' + (S.after ? "🎲 Et après · " + esc(String(S.after).slice(0, 40)) : "🎲 Ta surprise" + (wl ? " · " + esc(wl) : "")) + '</div>' +
      (!S.after && dinnerSlot() ? '<button type="button" class="wz-i-card wz-d-card" data-i="dinner" style="display:block;width:100%;text-align:left;margin:0 0 12px;padding:14px 16px;border:2px solid #E85D3D;border-radius:18px;background:#fff;font:inherit;cursor:pointer;color:inherit"><b style="display:block;font-size:16px">🍽️ ' + (dinnerSlot() === "diner" ? "Dîner" : "Déjeuner") + ' surprise près de toi</b><span style="display:block;font-size:13px;opacity:.75;margin-top:2px">Une adresse cachée à moins de 15 min à pied</span></button>' : "") +
      (S.planMsg ? '<div class="wz-q-note" style="margin:0 0 12px"><b>PAS ASSEZ DE SORTIES POUR UN PROGRAMME</b>Il n’y a pas assez de sorties proches et bien placées dans la journée. Voici une idée à la place.</div>' : "");
    S.planMsg = false;
    if (showRows) {
    h += '<div class="wz-s-row">';
    SWANT.forEach(function (k) { var w = WANT.filter(function (y) { return y[0] === k; })[0]; if (!w) return; if (k === "resto" && !(window.__wzRestos && window.__wzRestos.length)) return; h += '<button type="button" class="wz-i-c' + (S.sw === k ? " on" : "") + '" data-i="swant" data-v="' + k + '">' + (k === "any" ? "✨ Peu importe" : w[1]) + "</button>"; });
    h += '</div><div class="wz-s-row">';
    SW.forEach(function (w) { h += '<button type="button" class="wz-i-c' + (S.when === w[0] ? " on" : "") + '" data-i="swhen" data-v="' + w[0] + '">' + w[1] + "</button>"; });
    h += "</div>";
    }
    if (!x) {
      h += '<h1 style="font-size:24px">Rien de prévu pour ce choix</h1><div class="wz-i-sub">' + (S.sw === "social" ? "Rien de convivial de prévu pour ce moment. Essaie un autre moment (le soir ou le week-end, c’est plus animé) ou « Peu importe »." : "Essaie un autre moment ou « Peu importe » : on ne te propose que de vraies sorties.") + '</div>';
    } else {
      h += card(x, true); memMark(x.ev, "shown");
      h += '<div class="wz-s-btns"><button type="button" class="wz-i-go" data-i="open" data-id="' + esc(x.ev.id) + '">J’y vais</button><button type="button" class="wz-i-alt" data-i="snext">🎲 Une autre</button></div>' +
        '<button type="button" class="wz-i-alt wz-s-send" data-i="sshare" data-id="' + esc(x.ev.id) + '">✈ Envoyer à un ami</button>';
    }
    if (!showRows && !S.after) h += '<button type="button" class="wz-i-alt ghost" data-i="refine">Affiner ma surprise' + (wsel ? " (" + esc(wsel) + ")" : "") + '</button>';
    if (showRows) h += '<button type="button" class="wz-i-alt ghost" data-i="full">Voir toutes les idées →</button>';   // un seul lien à la fois : « Affiner », puis « Voir toutes les idées »
    h += '<a class="wz-i-alt ghost" href="adresses.html" style="display:block;text-align:center;text-decoration:none">📖 Cafés &amp; tables sympas<span style="display:block;font-weight:500;font-size:12px;opacity:.75">Où déjeuner, goûter ou dîner : tu choisis toi-même</span></a>';
    r.innerHTML = h; r.scrollTop = 0;
  }
  function planColor(cat) { return (typeof CATEGORY_COLORS !== "undefined" && CATEGORY_COLORS[cat]) || "#1F8F86"; }
  function dayTitle(iso) {
    try { var d = new Date(iso + "T12:00:00"), t = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); return t.charAt(0).toUpperCase() + t.slice(1); } catch (e) { return ""; }
  }
  function planIcs(st) {
    var pad = function (n) { return String(n).padStart(2, "0"); };
    var out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Whazup//Surprise//FR", "CALSCALE:GREGORIAN"];
    st.forEach(function (s, i) {
      var ev = s.ev, m = mins(ev.time), e = Math.min(m + durOf(ev), 1439), ymd = String(ev.date).replace(/-/g, "");
      var esc2 = function (t) { return String(t || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); };
      out.push("BEGIN:VEVENT", "UID:wz-surprise-" + ymd + "-" + i + "@whazup.fr", "DTSTAMP:" + ymd + "T000000Z",
        "DTSTART:" + ymd + "T" + pad(Math.floor(m / 60)) + pad(m % 60) + "00", "DTEND:" + ymd + "T" + pad(Math.floor(e / 60)) + pad(e % 60) + "00",
        "SUMMARY:" + esc2(ev.title), "LOCATION:" + esc2(ev.place), "DESCRIPTION:" + esc2("Programme Whazup"), "END:VEVENT");
    });
    out.push("END:VCALENDAR");
    return out.join("\r\n");
  }
  function downloadPlanIcs() {
    var x = S.ranked[S.offset]; if (!x) return;
    var st = planFrom(x, planPool()); if (st.length < 2) return;
    fichierIcs(planIcs(st));
  }
  function fichierIcs(txt) {
    try {
      var blob = new Blob([txt], { type: "text/calendar;charset=utf-8" }), a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "ma-sortie-whazup.ics"; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    } catch (e) {}
  }
  function screenPlan() {
    var r = root(), x = S.ranked[S.offset]; if (!x) return screenSurprise();
    var st = planStops(x); if (st.length < 2) return screenSurprise();
    var wl = (SW.filter(function (w) { return w[0] === S.when; })[0] || [0, ""])[1].toLowerCase();
    var f = mins(st[0].ev.time), word = (S.when === "tonight" || (f != null && f >= 17 * 60)) ? "soirée" : "journée";
    var h = '<button type="button" class="wz-i-x" data-i="close" aria-label="Fermer">✕</button>' + tabsHtml("plan") + '<div class="wz-i-k" style="margin:2px 0 6px">🎁 Ton programme · ' + word + (wl ? " · " + esc(wl) : "") + '</div>' +
      '<h1 class="wz-q-h">' + esc(dayTitle(st[0].ev.date)) + '</h1><div class="wz-q-sub">' + st.length + (st.some(function (s) { return s.meal; }) ? ' étapes au programme' : ' sorties au programme') + '</div><div class="wz-q-tl">';
    st.forEach(function (s, i) {
      var ev = s.ev, col = planColor(ev.category), venue = ev.place ? String(ev.place).split(",")[0] : "", m = mins(ev.time);
      var tm = m != null ? String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0") : "";
      if (s.drink) tm = "Après";
      if (i) h += '<div class="wz-q-hop">↓ à environ ' + s.walk + ' min à pied</div>';
      h += '<div class="wz-q-stop"><div class="wz-q-when"><b>' + esc(tm) + '</b><i>' + (s.meal ? "à partir de" : s.drink ? "à ta guise" : ev.category === "Expo" ? "ouverture" : "heure fixe") + '</i></div><div class="wz-q-bar" style="background:' + col + '"></div>' +
        '<div class="wz-q-body"><div class="wz-q-ph">' + phHTML(ev) + '</div><div class="wz-q-kind" style="color:' + col + '">' + (s.meal ? MEALS[s.meal].toUpperCase() + " · " + (ev.mystery || ev.perle ? "ADRESSE CACHÉE" : "ADRESSE DE CARACTÈRE") : s.drink ? "POUR FINIR · UN VERRE" : esc(catLabel(ev).toUpperCase())) + '</div>' +
        '<div class="wz-q-ttl">' + esc(ev.title) + '</div><div class="wz-q-v">' + ((s.drink || s.meal) ? (venue ? esc(venue) + " · " : "") + "vérifie les horaires" : esc(venue)) + '</div><div class="wz-q-acts">' +
        '<button type="button" class="wz-q-lnk" data-i="open" data-id="' + esc(ev.id) + '">Voir la fiche</button>' +
        (i ? '<button type="button" class="wz-q-lnk dim" data-i="pswap" data-id="' + esc(ev.id) + '">Autre idée</button>' : "") + '</div>' +
        (S.swapNone === ev.id ? '<div class="wz-q-none">Pas d’autre idée proche à cette heure. Essaie « Un autre programme ».</div>' : "") + '</div></div>';
    });
    h += '</div><div class="wz-q-exp"><button type="button" class="wz-q-b1" data-i="pics">Ajouter au calendrier</button><button type="button" class="wz-q-b2" data-i="pshare">Partager</button></div>' +
      '<div class="wz-q-note"><b>IL RESTE À PRÉVOIR DE TON CÔTÉ</b>' + (st.some(function (s) { return s.meal; }) ? 'Comment y aller, et réserver si besoin. Distances à vol d’oiseau, vérifie les horaires avant de partir.' : 'Comment y aller et où manger. Distances à vol d’oiseau, vérifie les horaires avant de partir.') + '</div>' +
      '<button type="button" class="wz-i-alt" data-i="pnext">🎲 Un autre programme</button>' +
      '<button type="button" class="wz-i-alt ghost" data-i="planback">← Retour à l’idée</button>';
    r.innerHTML = h; r.scrollTop = 0;
  }
  // « Et après ? » : depuis la fiche d'une sortie, une idée qui commence après elle, tout près
  function afterIdeas(ev) {
    var em = mins(ev.time); if (!ev.date || em == null || ev.isPlace) return [];
    var endM = em + durOf(ev), ref = null, out = [], t0 = String(ev.title || "").toLowerCase();
    try { ref = referencePoint(); } catch (e) {}
    allEvents().forEach(function (c) {
      if (!c.lat || !c.lng || c.isPlace || c.id === ev.id || c.date !== ev.date) return;
      if (String(c.title || "").toLowerCase() === t0) return;
      var cm = mins(c.time); if (cm == null || cm > PLAN_LAST_START) return;
      var km = haversineKm(ev.lat, ev.lng, c.lat, c.lng);
      if (km > PLAN_MAX_KM || km < 0.02 || cm < endM + walkMin(km)) return;
      if (!surpriseOk(c) || PRATIQUE_RE.test(String(c.title || "")) || c.category === "Divers" || c.category === "Brocante") return;
      var o = {}; for (var k in c) o[k] = c[k];
      o.distance = ref ? haversineKm(ref.lat, ref.lng, c.lat, c.lng) : km;
      var real = c.photo && !c.photoGeneric && !c.photoVenue;
      out.push({ ev: o, label: "Ensuite · " + hh(c.time), score: (cm - endM) / 10 + km * 12 - (real ? 60 : c.photoVenue ? 30 : 0) });
    });
    out.sort(function (a, b) { return a.score - b.score; });
    return out.slice(0, 12);
  }
  function openAfter(id) {
    var ev = findEv(id); if (!ev) return;
    var items = afterIdeas(ev); if (!items.length) return;
    track("surprise_after");
    surpriseCss();
    S = { when: "tonight", want: [], sw: "any", zone: "city", offset: 0, ranked: items, refine: false, after: ev.title };
    try { document.body.classList.add("wz-idea-open"); } catch (e) {}
    screenSurprise();
  }
  // repère « on y rencontre du monde » : soirées dansantes, quiz, jeux, conversation, impro… (aucun profil, aucun message : juste une indication)
  var SOCIAL_RE = /(after.?work|\bquiz+\b|blind.?test|\bbal\b|soir[ée]es? jeux|jeux de soci[ée]t[ée]|karaok[ée]|open.?mic|sc[eè]ne ouverte|jam session|\bap[ée]ro\b|caf[ée] (philo|langue|d[ée]bat|rencontre)|conversation|tandem|salsa|bachata|kizomba|tango|lindy|rock.?n.?roll|randonn[ée]e|run club|tournoi|impro\b)/i;
  var SOCIAL_EXC_RE = /(\bvisites?\b|exposition|conf[ée]rence|c[ée]libataires?|speed.?dating|enfants?|minots?|kids?|b[ée]b[ée]|seniors?|s[ée]ance|stage|formation|r[ée]union|assembl|complet)/i;
  var SOCIAL2_RE = /(march[ée]s? de nuit|night.?market|nocturne (du|de|des) march|guinguette|soir[ée]e (dansante|[ée]tudiante|latino|afro|disco|r[ée]tro)|dancehall|afrobeat|zouk)/i;
  var BARVENUE_RE = /(\bbar\b|\bpub\b|brasserie|guinguette|taverne|caf[ée]-concert|rooftop)/i;
  var SALLE_RE = /(caf[ée] de la danse|caf[ée] de la gare|caf[ée]-th[ée][âa]tre)/i;
  function isSocial(ev) {
    if (!ev || ev.isPlace || ev.category === "Famille" || ev.category === "Brocante") return false;
    var t = String(ev.title || ""), p = String(ev.place || "");
    if (SOCIAL_EXC_RE.test(t) || isClosed(t)) return false;
    if (SOCIAL_RE.test(t) || SOCIAL2_RE.test(t)) return true;
    // concert ou DJ set dans un bar, un pub ou une guinguette (pas dans une salle de spectacle)
    return (ev.category === "Musique" || ev.category === "Soirée") && ((BARVENUE_RE.test(p) && !SALLE_RE.test(p)) || /dj set/i.test(t));
  }
  function decorateAfter(id) {
    try {
      var old = document.getElementById("wz-after-btn"); if (old) old.remove();
      var oldS = document.getElementById("wz-social-tag"); if (oldS) oldS.remove();
      var ev0 = findEv(id);
      if (isSocial(ev0)) {
        var ttl = document.getElementById("detail-title");
        if (ttl && ttl.parentNode) {
          var sp = document.createElement("div"); sp.id = "wz-social-tag"; sp.innerHTML = '<b style="display:block;font-size:15px;color:#0E4F4A">🤝 Idéal pour venir seul(e)</b><span style="display:block;font-size:13px;line-height:1.45;color:#215B56;margin-top:3px">Ambiance conviviale : on discute facilement et on croise du monde.</span>';
          sp.style.cssText = "display:block;margin:10px 0 6px;padding:12px 14px;border-radius:16px;background:#E6F4F2;border:1.5px solid #13655F;font-family:inherit";
          ttl.parentNode.insertBefore(sp, ttl.nextSibling);
        }
      }
      var ev = ev0; if (!ev || !afterIdeas(ev).length) return;
      var card = document.querySelector("#view-detail .info-card"); if (!card || !card.parentNode) return;
      var b = document.createElement("button"); b.type = "button"; b.id = "wz-after-btn"; b.dataset.id = String(id);
      b.textContent = "🎲 Et après ? Une idée tout près";
      b.style.cssText = "display:block;width:100%;margin:12px 0 0;padding:13px 14px;border-radius:14px;border:1.5px solid #E85D3D;background:#fff;color:#E85D3D;font:800 14.5px inherit;font-family:inherit;cursor:pointer";
      card.parentNode.insertBefore(b, card.nextSibling);
    } catch (e) {}
  }
  function wrapDetail() {
    if (typeof window.openDetail !== "function" || window.openDetail.__wzAfter) return;
    var orig = window.openDetail;
    var w = function (id) { var r = orig.apply(this, arguments); setTimeout(function () { decorateAfter(id); }, 60); return r; };
    w.__wzAfter = true; window.openDetail = w;
  }
  wrapDetail(); document.addEventListener("DOMContentLoaded", wrapDetail); setTimeout(wrapDetail, 1600);
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#wz-after-btn"); if (!b) return;
    e.preventDefault(); e.stopPropagation(); openAfter(b.dataset.id);
  });
  // ---- ce que l'écran « enveloppe » (nouveau/surprise.js) demande : le choix des sorties reste ici ----
  // de vraies sorties datées, avec une vraie photo, qu'on a encore le temps de rejoindre ; du plus proche moment au week-end
  // une photo de cette sortie, et pas une image d'illustration
  function vraiePhoto(ev) { return !!ev.photo && !(ev.photoGeneric || ev.photoVenue || ev.photoNeutral || /^data:|pexels\.com/i.test(ev.photo) || /illustration|pixabay|pexel|unsplash|freepik|shutterstock|istock|adobe ?stock|getty/i.test(String(ev.photoCredit || ""))); }
  // une vraie photo de l'endroit, pas de la sortie (photo-du-lieu.js) : montrée dans « Surprends-moi », toujours avec la mention « Photo du lieu »
  function photoDuLieu(ev) { return !!ev.photoVenue && /^Photo du lieu/.test(String(ev.photoCredit || "")) && vraiePhoto({ photo: ev.photo, photoGeneric: ev.photoGeneric, photoNeutral: ev.photoNeutral, photoCredit: ev.photoCredit }); }
  // mode « now » : faisable tout de suite, à 10 km au plus et d'abord à 2 km ; « later » : de plus tard aujourd'hui à la fin du week-end, à 25 km au plus ;
  // « tonight », « tomorrow », « weekend » : ce moment-là seulement.
  // Une sortie sans vraie photo est gardée (sansPhoto) : l'écran montre alors le dessin Whazup, jamais une image d'illustration.
  // une expo ou un marché ouvert aujourd'hui compte aussi pour demain ou ce week-end, si la fiche donne ses jours d'ouverture et une date de fin
  function prochaine(ev, w) {
    var fin = ev.dateFin || ev.dateEnd; if (ev.date !== today() || !fin || !ev.jours || !ev.jours.length || (w !== "tomorrow" && w !== "weekend") || !ouverte(ev)) return ev;
    var d = (w === "tomorrow" ? [plus(1)] : weekendDates()).filter(function (j) { return j > ev.date && j <= fin && ev.jours.indexOf(new Date(j + "T12:00:00").getDay()) !== -1 && (!ev.periodes || ev.periodes.some(function (p) { return j >= p[0] && j <= p[1]; })) && !horsHabitude(Object.assign({}, ev, { date: j }), 0); })[0];
    return d ? Object.assign({}, ev, { date: d }) : ev;
  }
  var A_VERIFIER_RE = /(jour (exact |férié : )?|dates 2027 )à (vérifier|confirmer)/i;   // jour pas sûr, ou jour férié (jours-marche.js) : jamais une surprise. Dans la liste « Horaires à vérifier », un jour férié reste montré.
  // Le soir, quand il y a moins de trois sorties faisables tout de suite : un bar de caractère à moins de 2 km, dont les heures sont écrites dans OpenStreetMap
  // (data/bars-plus/<ville>.json, déjà utilisé par surprise-me.js). Un seul par jour, toujours après les vraies sorties.
  var barsVille = {}, barsSoir = {}, JOUR_OSM = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  var BAR_CHAINE_RE = /v and b|levrette|o'?sullivan|au bureau|caf[ée] leffe|delirium|hippopotamus|columbus|ninkasi|frog and rosbif|pmu|tabac|laser|bowling|h[ôo]tel|cin[ée]ma|casino|golf|camping|restaurant|pizz|kebab/i;
  // Une expo donne ses heures habituelles : un jour férié, elle n'est « ouverte » que si la fiche le dit (une visite guidée répétée toute la saison non plus). Les 24 et 31 décembre, beaucoup de lieux ferment plus tôt : plus rien à partir de 15 h.
  var FERIE_OUVERT_RE = /(y compris|m[êe]me|ouverte?s?)[^.!?]{0,40}(jours? f[ée]ri[ée]s?|1er janvier)|jours? f[ée]ri[ée]s? (compris|inclus)/i, FERIE_FERME_RE = /(ferm[ée]|sauf|hors|except[ée])[^.!?]{0,60}(f[ée]ri[ée]|1er janvier)/i;
  function horsHabitude(ev, n) {
    if (ev.category !== "Expo" || !ouverte(ev) && !((ev.dateFin || ev.dateEnd) > ev.date) || !ev.date || !jourSpecial(ev.date) || /-12-26$/.test(ev.date)) return false;
    if (/-12-(24|31)$/.test(ev.date)) return n >= 900;
    var d = String(ev.description || ""); return !FERIE_OUVERT_RE.test(d) || FERIE_FERME_RE.test(d);
  }
  // un lieu réduit au nom d'une grande ville (« Nîmes », « Angers, Angers ») : personne ne saurait où aller
  var GRANDES = null;
  function sansAdresse(ev) {
    if (ev.duSoir) return false;
    if (!GRANDES) { GRANDES = {}; Object.keys(CITIES).forEach(function (k) { GRANDES[normT(CITIES[k].name)] = 1; }); }
    var p = String(ev.place || "").split(",").map(function (x) { return normT(x.replace(/\b\d{5}\b/, "")); }).filter(function (x) { return x && x !== "france"; });
    return !p.length || p.every(function (x) { return x === p[0]; }) && !!GRANDES[p[0]];
  }
  // un soir de réveillon, un dîner qui commence dans l'heure est réservé depuis longtemps : pas « Maintenant »
  function repasDeFete(ev) { return /-12-(24|31)$/.test(ev.date) && /\b(menus?|repas|diners?|gala|buffet|restaurant)\b/.test(normT(ev.title)); }
  // jours fériés, veilles de fête et 26 décembre : les heures habituelles ne valent plus, on ne propose rien
  function jourSpecial(iso) {
    if (/-(01-01|05-01|05-08|07-14|08-15|11-01|11-11|12-24|12-25|12-26|12-31)$/.test(iso)) return true;
    var y = +iso.slice(0, 4), a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    var l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;   // date de Pâques
    var ecart = Math.round((Date.parse(iso + "T00:00:00Z") - Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1)) / 864e5);
    return ecart === 1 || ecart === 39 || ecart === 50;
  }
  // les heures d'un jour (0 = dimanche), lues dans le texte d'OpenStreetMap : [[ouverture, fermeture], …] en minutes. Au moindre mot inconnu : null, donc « horaires inconnus ».
  function heuresOsm(txt, jour) {
    var res = null, ok = true, J = "(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)", H = "\\d{1,2}:\\d\\d-\\d{1,2}:\\d\\d";
    var re = new RegExp("^\\s*,?\\s*(?:(" + J + "(?:-" + J + ")?(?:\\s*,\\s*" + J + "(?:-" + J + ")?)*)\\s*:?\\s+)?(off|closed|" + H + "(?:\\s*,\\s*" + H + ")*)");
    if (/^\s*24\/7\s*$/.test(txt || "")) return [[0, 1440]];
    String(txt || "").split(";").forEach(function (regle) {
      var suite = false; if (!regle.trim()) return;
      while (regle.trim()) {
        var m = re.exec(regle); if (!m) { ok = false; return; }
        regle = regle.slice(m[0].length);
        var vise = !m[1] || m[1].split(",").some(function (p) { var b = p.trim().split("-"), d = JOUR_OSM.indexOf(b[0]), f = JOUR_OSM.indexOf(b[1] || b[0]); return d >= 0 && f >= 0 && (d <= f ? jour >= d && jour <= f : jour >= d || jour <= f); });
        if (vise) {
          if (!suite || !res) res = [];
          if (/^\d/.test(m[2])) m[2].split(",").forEach(function (p) { var t = p.trim().split("-").map(mins), d = t[0], f = t[1]; if (d == null || f == null) { ok = false; return; } res.push([d, f <= d ? f + 1440 : f]); });
        }
        suite = true;
      }
    });
    return ok ? res : null;
  }
  function barsLoad() {
    return new Date().getHours() < 17 ? Promise.resolve() : barsLire();
  }
  function barsLire() {
    var k = state.city; if (!k || barsVille[k]) return Promise.resolve();
    return fetch("data/bars-plus/" + encodeURIComponent(k) + ".json").then(function (r) { return r.ok ? r.json() : []; }).then(function (l) { barsVille[k] = Array.isArray(l) ? l : []; }).catch(function () {});
  }
  // la fiche d'un bar d'OpenStreetMap, ajoutée une seule fois à la liste des lieux pour pouvoir s'ouvrir
  function barFiche(b, tags) {
    var ville = (CITIES[state.city] || {}).name || "", ev = findEv(b.id);
    if (!ev) {
      ev = { id: b.id, isPlace: true, scene: "village", city: state.city, category: "Bar", title: b.title, date: null, time: "", place: b.address ? b.address + ", " + ville : ville, lat: b.lat, lng: b.lng, price: "Voir sur place", thumb: "", source: "openstreetmap",
        description: [b.kind].concat(tags).join(" · "), photo: b.photo || "", photoCredit: b.photo ? b.photoCredit || "Wikimedia Commons" : "" };
      if (Array.isArray(state.dataTourismePlaces)) state.dataTourismePlaces.push(ev);
    }
    return ev;
  }
  // « boire un verre » : les bars d'OpenStreetMap à 5 km au plus, ceux qui ont quelque chose à eux d'abord ; les chaînes et les PMU non
  function barsCherches() {
    var ref = referencePoint(); if (!ref) return [];
    return (barsVille[state.city] || []).filter(function (b) { return b && b.title && b.lat && b.lng && !BAR_CHAINE_RE.test(b.title); }).map(function (b) {
      var tags = (b.tags || []).filter(function (t) { return t !== "À manger"; }), km = haversineKm(ref.lat, ref.lng, b.lat, b.lng), e = {}, ev, k;
      if (km > 5) return null;
      ev = barFiche(b, tags); for (k in ev) e[k] = ev[k]; e.distance = km; e.kind = [b.kind].concat(tags).slice(0, 2).join(", ");
      return { ev: e, label: "Vérifie les horaires", score: km * 60 - tags.length * 25 - (b.photo ? 30 : 0) - Math.min(b.score || 0, 60) / 3 };
    }).filter(Boolean).sort(function (a, b) { return a.score - b.score; });
  }
  function barDuSoir(skip) {
    var n = nowMin(), t = today(), ref = referencePoint(), jour = new Date(t + "T12:00:00").getDay();
    if (n < 1020 || n > 1410 || !ref || jourSpecial(t) || skip.some(function (id) { return barsSoir[id] || /^osm-/.test(id); })) return null;
    var l = (barsVille[state.city] || []).map(function (b) {
      if (!b || !b.title || !b.lat || !b.lng || BAR_CHAINE_RE.test(b.title)) return null;
      var tags = (b.tags || []).filter(function (x) { return /^(Cocktails|Vins|Musique live|Jeux|Karaoké|Spiritueux)$/.test(x); });
      if (b.kind === "Biergarten" || b.kind === "Bar" && !tags.length) return null;   // rien ne le distingue
      var km = haversineKm(ref.lat, ref.lng, b.lat, b.lng), la = n + trajet(km); if (km > 2) return null;
      var o = (heuresOsm(b.hours, jour) || []).filter(function (p) { return p[0] <= n && p[1] >= la + 60; })[0]; if (!o) return null;
      return { b: b, km: km, o: o, tags: tags, score: km * 60 - tags.length * 25 - (b.photo ? 30 : 0) - Math.min(b.score || 0, 60) / 3 };
    }).filter(Boolean).sort(function (a, b) { return a.score - b.score; })[0];
    if (!l) return null;
    function hm(m) { m = m % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
    var b = l.b, ev = barFiche(b, l.tags), c = {}, k;
    for (k in ev) c[k] = ev[k];
    c.isPlace = false; c.duSoir = true; c.date = t; c.time = hm(l.o[0]); c.horaires = { debut: hm(l.o[0]), fin: hm(l.o[1]) }; c.distance = l.km; c.atouts = [b.kind].concat(l.tags).filter(function (x, i, a) { return x !== "Bar" && a.indexOf(x) === i; }).slice(0, 2).join(", ");
    barsSoir[b.id] = c;
    return { ev: c, label: "", when: "now", sansPhoto: !vraiePhoto(c), score: 1e6 };
  }
  // ---- goûts : les genres que la personne garde (favoris, « J'y vais », souvenirs) passent un peu devant dans les enveloppes ----
  // Seulement avec l'accord de la personne (« wz-gouts » = « oui », demandé une fois par nouveau/surprise.js, modifiable dans « Autres idées »). Sans ce oui, les souvenirs ne sont jamais lus ici.
  // Rien n'est envoyé : on relit ce qui est déjà sur l'appareil. En dessous de deux signes, on ne conclut rien.
  // Le coup de pouce ne fait passer ni une sortie à plus de 2 km devant une proche (« Maintenant »), ni un genre avant les deux autres : trois enveloppes restent trois genres.
  var GENRES = ["Musique", "Soirée", "Spectacles", "Théâtre", "Festival", "Expo", "Sport", "Famille", "Marché", "Brocante"];
  function goutsDe(favoris, suivis, souvenirs) {
    var n = {}, vus = {};
    function un(titre, genre, v) { var k = normT(titre); if (GENRES.indexOf(genre) === -1 || (k && vus[k])) return; if (k) vus[k] = 1; n[genre] = (n[genre] || 0) + v; }
    (favoris || []).forEach(function (e) { if (!e.isPlace) un(e.title, e.category, 1); });
    (suivis || []).forEach(function (s) { un(s.titre, s.genre, 1); });
    // un souvenir ne dit que « Soirée » ou « Culture » : il compte pour moitié
    (souvenirs || []).forEach(function (s) { var k = normT(s && s.placeName); if (!s || (k && vus[k])) return; if (k) vus[k] = 1; (s.category === "Soirée" ? ["Musique", "Soirée", "Festival"] : s.category === "Culture" ? ["Expo", "Spectacles", "Théâtre"] : []).forEach(function (g) { n[g] = (n[g] || 0) + .5; }); });
    Object.keys(n).forEach(function (g) { if (n[g] < 2) delete n[g]; });
    return n;
  }
  function goutsAccord() { try { return localStorage.getItem("wz-gouts") || ""; } catch (e) { return ""; } }   // « oui », « non », « vu » (question vue, sans réponse) ou rien
  function gouts() { return goutsAccord() === "oui" ? goutsLus(true) : {}; }
  // les genres dont on peut parler dans la question, d'après les cœurs et les « J'y vais » seulement
  function goutsPressentis() { var n = goutsLus(false); return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }); }
  function goutsLus(souvenirs) {
    var f = [], s = [];
    try { if (state.favorites.size) f = allEvents().filter(function (e) { return setHasEvent(state.favorites, e); }); } catch (e) {}
    try { s = JSON.parse(localStorage.getItem("wz-surprise-suivi") || "[]"); if (!Array.isArray(s)) s = []; } catch (e) { s = []; }
    return goutsDe(f, s, souvenirs ? window.__souvenirsList : []);
  }
  function goutBonus(n) { return n ? Math.min(60 * n, 180) : 0; }
  function envList(skip, mode) {
    restosLoad(); wxPrefetch();
    var h = new Date().getHours(), now = mode === "now", order = now ? ["env"] : mode && mode !== "later" ? [mode] : (h >= 22 || h < 5) ? ["tomorrow", "entre", "weekend"] : h >= 17 ? ["tonight", "tomorrow", "entre", "weekend"] : ["today", "tomorrow", "entre", "weekend"];
    var out = [], got = {}, n = nowMin(), aime = gouts();
    S = { when: order[0], want: [], sw: loadWant(), zone: "city", offset: 0, ranked: [], refine: false, loin: 25 };   // « Plus tard » va jusqu'à 25 km, comme l'écran le dit : avec une position, on s'arrêtait à 20. Au-delà de 20, seulement après tout le reste (score)
    if (["resto", "bar", "musee"].indexOf(S.sw) !== -1) S.sw = "any";   // des lieux, pas des sorties datées
    order.forEach(function (w, wi) {
      if (wi && out.length >= 40) return;
      S.when = w; S.want = S.sw === "any" ? ["any"] : [S.sw];
      S.ranked = rank(pool().map(function (ev) { return prochaine(ev, w); }));
      S.ranked.forEach(function (x) {
        var ev = x.ev, t = String(ev.title || ""), k = normT(t), m = mins(ev.time), open = ouverte(ev), vraie = vraiePhoto(ev), endroit = !vraie && photoDuLieu(ev);
        if (ev.isPlace || !ev.date || m == null || got[k] || skip.indexOf(ev.id) !== -1 || ev.category === "Resto") return;
        if (SLOW_RE.test(t) || PRATIQUE_RE.test(t) || A_VERIFIER_RE.test(t) || ev.distance > (now ? 10 : 25)) return;
        if (horsHabitude(ev, nowMin()) || sansAdresse(ev) || now && repasDeFete(ev)) return;
        if (!now && ev.date === today() && (open || m < n + 60)) return;   // bientôt ou déjà ouvert : c'est « Maintenant »
        // ce qui dure des semaines (expo, marché…) passe après ce qui n'a lieu que maintenant
        var end = ev.dateFin || ev.dateEnd, long = !end || end <= ev.date ? 0 : (new Date(end) - new Date(ev.date)) / 864e5;
        got[k] = 1; out.push({ ev: ev, label: x.label, gout: !!aime[ev.category], when: now ? "now" : w === "today" ? (m >= 1020 ? "tonight" : "now") : w, sansPhoto: !vraie && !endroit,
          score: x.score + wi * (w === "tonight" ? 40 : 160) + Math.min(long, 30) * 2 + (open ? 40 : 0) + (vraie ? 0 : (now ? 60 : 200) / (endroit ? 2 : 1)) + (now ? (ev.distance > 2 ? 400 : 0) : ev.distance > 20 ? 600 : ev.distance > 10 ? 150 : 0) - goutBonus(aime[ev.category]) });
      });
    });
    out.sort(function (a, b) { return a.score - b.score; });
    // trois enveloppes, trois genres différents quand c'est possible ; « Plus tard », on y tient davantage pour les trois premières, si l'autre genre reste à moins de 5 km
    var res = [], used = {};
    skip.forEach(function (id) { var e = findEv(id); if (e) used[e.category] = 1; });
    while (out.length && res.length < 24) { var i = 0; while (i < out.length && used[out[i].ev.category]) i++; if (i >= out.length || out[i].score > out[0].score + (!now && res.length + skip.length < 3 && out[i].ev.distance <= Math.max(5, out[0].ev.distance) ? 450 : 150)) { used = {}; i = 0; } used[out[i].ev.category] = 1; res.push(out.splice(i, 1)[0]); }
    if (now && res.length + skip.length < 3) { var bar = barDuSoir(skip); if (bar) res.push(bar); }
    return res;
  }
  // ---- « Un programme » (nouveau/surprise.js) : deux à quatre sorties qui s'enchaînent, à 2 km au plus l'une de l'autre, dans la durée choisie ----
  // Mêmes règles que « Maintenant » : une heure de début encore devant nous, ou un lieu dont l'heure de fermeture est connue. Rien d'autre n'est proposé.
  // a, b : début et fin (ou ouverture et fermeture) ; dur : temps sur place ; estime : la fin n'est pas annoncée, la durée est la nôtre.
  function creneau(ev, jour) {
    var a = mins(ev.time), b = ev.horaires ? mins(ev.horaires.fin) : null, o = ouverte(ev), d = new Date(jour + "T12:00:00").getDay();
    if (ev.isPlace || ev.date !== jour || !a || ev.category === "Resto") return null;
    if (b != null && b < a) b += 1440;
    if (!o) return b != null && b - a > 240 ? null : b != null && b - a >= 30 ? { a: a, b: b, dur: b - a, ouv: false, estime: false } : { a: a, b: a + durOf(ev), dur: durOf(ev), ouv: false, estime: true };
    if (b == null || b === a || ev.jours && ev.jours.length && ev.jours.indexOf(d) === -1 || ev.periodes && !ev.periodes.some(function (p) { return jour >= p[0] && jour <= p[1]; })) return null;
    return { a: a, b: b, dur: ev.category === "Expo" ? 60 : 45, ouv: true, estime: true };
  }
  // l = les sorties possibles ; n = l'heure qu'il est (null pour un autre jour) ; duree en minutes. Renvoie des programmes du meilleur au moins bon.
  function enchaine(l, n, duree) {
    var tous = [], max = duree > 300 ? 4 : 3, departs = l.filter(function (c) { return c.ev.distance <= 10; }).sort(function (x, y) { return prem(x) - prem(y); }).slice(0, 40);
    l.forEach(function (c) { c.t = normT(c.ev.title); c.v = null; });
    // ce qui est à portée de marche d'une sortie, calculé une seule fois
    function voisins(p) {
      return p.v || (p.v = l.map(function (c) { return c === p || c.ev.category === p.ev.category || c.t === p.t ? null : { c: c, km: haversineKm(p.ev.lat, p.ev.lng, c.ev.lat, c.ev.lng) }; }).filter(function (x) { return x && x.km <= PLAN_MAX_KM; }));
    }
    function prem(c) { return c.score + (c.ev.distance > 2 ? 200 : 0); }
    function suite(st) {
      var p = st[st.length - 1], possibles = [];
      if (st.length > 1) tous.push(st);
      if (st.length >= max) return;
      voisins(p.c).forEach(function (v) {
        var c = v.c, km = v.km, w = walkMin(km), la = p.deb + p.c.k.dur + w, deb = c.k.ouv ? Math.ceil(Math.max(la, c.k.a) / 5) * 5 : c.k.a;
        if (!c.k.ouv && c.k.a < la + 5 || c.k.ouv && deb + c.k.dur > c.k.b || deb > PLAN_LAST_START || deb + c.k.dur - st[0].deb > duree) return;
        if (st.some(function (x) { return x.c === c || x.c.t === c.t; }) || st.filter(function (x) { return x.c.ev.category === c.ev.category; }).length > 1) return;
        // dans une expo ou un marché on peut rester plus longtemps, une heure au plus : le reste est une pause
        var libre = deb - la, pause = Math.max(0, libre - (p.c.k.ouv ? Math.min(60, p.c.k.b - p.deb - p.c.k.dur) : 0));
        if (pause > (duree > 300 ? 120 : 60)) return;
        possibles.push({ c: c, deb: deb, walk: w, km: km, pause: pause, reste: libre - pause });
      });
      possibles.sort(function (x, y) { return x.pause + x.km * 15 + x.c.score * .3 - y.pause - y.km * 15 - y.c.score * .3; }).slice(0, 6).forEach(function (x) { suite(st.concat(x)); });
    }
    departs.forEach(function (c) {
      var la = n == null ? 600 : n + trajet(c.ev.distance);
      (c.k.ouv ? n == null ? [Math.max(600, c.k.a), 840, 1020] : [Math.max(la, c.k.a)] : [c.k.a]).forEach(function (deb) {
        if (!c.k.ouv && n != null && deb < Math.max(la, n + 10) || c.k.ouv && (deb < c.k.a || deb + c.k.dur > c.k.b) || n != null && deb > n + 120 || deb < 600) return;
        suite([{ c: c, deb: c.k.ouv ? Math.ceil(deb / 5) * 5 : deb, walk: 0, km: 0, pause: 0, reste: 0 }]);
      });
    });
    function note(st) { var t = 0; st.forEach(function (x) { t += 120 - x.pause - x.km * 20 - x.c.score * .3; }); return t - (st[0].c.ev.distance > 2 ? 100 : 0) - (n == null ? 0 : (st[0].deb - n) * .5); }
    tous.forEach(function (st) { st.note = note(st); });
    var out = [];
    tous.sort(function (x, y) { return y.note - x.note; }).some(function (st) {
      if (!out.some(function (o) { return o.filter(function (x) { return st.some(function (y) { return y.c.ev.id === x.c.ev.id; }); }).length > 1 || o[0].c.ev.id === st[0].c.ev.id; })) out.push(st);
      return out.length >= 8;
    });
    return out;
  }
  function programmes(duree, demain) {
    var s0 = S, j = demain ? plus(1) : today(), l;
    S = { when: "prog", jour: j, want: ["any"], zone: "city", planSkip: [] };
    try {
      l = rank(pool().map(function (ev) { return demain ? prochaine(ev, "tomorrow") : ev; })).filter(function (x) { var t = String(x.ev.title || ""); return !SLOW_RE.test(t) && !PRATIQUE_RE.test(t) && !A_VERIFIER_RE.test(t) && !horsHabitude(x.ev, nowMin()) && !sansAdresse(x.ev) && x.ev.distance <= 12; });
      l = l.filter(function (x) { return (x.k = creneau(x.ev, j)); });   // les marchés sans date sont aussi dans la liste : pas ici
      return enchaine(l, demain ? null : nowMin(), duree).map(function (st) {
        // une vraie pause à l'heure d'un repas : une adresse choisie à la main, sur le chemin (horaires à vérifier)
        var r = withGapMeal(st.map(function (x) { return { ev: Object.assign({}, x.c.ev, { time: hh2(Math.floor(x.deb / 60) % 24) + ":" + hh2(x.deb % 60), dureeProg: x.c.k.dur + x.reste }), walk: x.walk, pause: x.pause, deb: x.deb, fin: x.deb + x.c.k.dur, k: x.c.k, id: x.c.ev.id }; }));
        return { jour: j, etapes: r };
      });
    } finally { S = s0; }
  }
  // Une sortie annoncée d'ici dimanche dont l'organisateur n'a pas donné l'heure : jamais dans une enveloppe, mais on ne dit pas non plus qu'il n'y a rien.
  // Mêmes tris que les enveloppes, à 25 km au plus, chaque titre une seule fois ; d'abord ce qui n'a lieu qu'un jour, la plus proche dans le temps, puis dans l'espace.
  // À partir de 18 h, une sortie d'aujourd'hui seulement est sans doute finie, sauf si son genre est du soir.
  function sansHeureOk(ev, t, fin) {
    var m = mins(ev.time), n = String(ev.title || ""), bout = ev.dateFin || ev.dateEnd;
    if (ev.date === t && nowMin() >= 1080 && !(bout > t) && (!/^(Musique|Soirée|Spectacles|Théâtre|Festival)$/.test(ev.category) || /go[uû]ter|visite|jeune public|matin|apr[eè]s-midi/i.test(n))) return false;
    return !ev.isPlace && ev.date >= t && ev.date <= fin && (m == null || m === 0) && !/^(Resto|Bar|Marché|Brocante)$/.test(ev.category) && ev.distance <= 25 &&
      surpriseOk(m === 0 ? Object.assign({}, ev, { time: "" }) : ev) && !SKIP_RE.test(n) && !SLOW_RE.test(n) && !PRATIQUE_RE.test(n) && !A_VERIFIER_RE.test(n);
  }
  function heureAVerifier() {
    var s0 = S, vus = {}, t = today(), we = weekendDates(), fin = we[we.length - 1];
    S = { when: "env", want: ["any"], sw: "any", zone: "city", offset: 0, ranked: [], refine: false, loin: 25 };
    try {
      return pool().filter(function (ev) { return sansHeureOk(ev, t, fin) && wantOk(ev); })
        .map(function (ev) { var f = ev.dateFin || ev.dateEnd; return { ev: ev, km: ev.distance, fin: f > ev.date ? f : "", photo: vraiePhoto(ev) ? ev.photo : "" }; })
        .sort(function (a, b) { return (a.fin ? 1 : 0) - (b.fin ? 1 : 0) || (a.ev.date < b.ev.date ? -1 : a.ev.date > b.ev.date ? 1 : a.km - b.km); })
        // chaque titre une fois, et une seule sortie qui dure des semaines
        .filter(function (x) { var k = normT(x.ev.title), l = x.fin ? "longue" : k; return !vus[k] && !vus[l] && (vus[k] = vus[l] = 1); }).slice(0, 3);
    } finally { S = s0; }
  }
  // Petite commune sans rien à 25 km : les sorties des deux prochaines semaines et les lieux à voir les plus proches, à 60 km au plus, distance écrite.
  // Une sortie de chaque genre d'abord ; l'heure manquante est dite. Jamais un écran vide.
  function plusLoin() {
    var ref = referencePoint(), t = today(), fin = plus(14), vus = {}, genres = {}, ev = [], lieux = [], n = nowMin();
    allEvents().forEach(function (e) {
      var nom = String(e.title || ""); if (!e.lat || !e.lng || SKIP_RE.test(nom) || A_VERIFIER_RE.test(nom)) return;
      var km = haversineKm(ref.lat, ref.lng, e.lat, e.lng), m = mins(e.time); if (km > 60) return;
      if (e.isPlace) { if (e.category === "À voir" && !/ : /.test(nom) && surpriseOk(e)) lieux.push({ ev: e, km: km, photo: vraiePhoto(e) && !e.photoCommune ? e.photo : "" }); return; }
      if (!e.date || e.date < t || e.date > fin || /^(Resto|Bar|Marché|Brocante|Divers)$/.test(e.category) || SLOW_RE.test(nom) || PRATIQUE_RE.test(nom) || !surpriseOk(m === 0 ? Object.assign({}, e, { time: "" }) : e)) return;
      if (e.date === t && m && m < n + 60 + trajet(km)) return;   // le temps d'y aller
      var f = e.dateFin || e.dateEnd; ev.push({ ev: e, km: km, heure: m ? e.time : "", fin: f > e.date ? f : "", photo: vraiePhoto(e) ? e.photo : "" });
    });
    function note(x) { return x.km + (x.heure ? 0 : 12) + (x.fin ? 10 : 0) + (x.photo ? 0 : 5) + (new Date(x.ev.date) - new Date(t)) / 864e5; }
    ev.sort(function (a, b) { return note(a) - note(b); });
    ev = ev.filter(function (x) { var k = normT(x.ev.title); return !vus[k] && (vus[k] = 1); });
    var un = ev.filter(function (x) { return !genres[x.ev.category] && (genres[x.ev.category] = 1); });
    lieux.sort(function (a, b) { return a.km + (a.photo ? 0 : 5) - b.km - (b.photo ? 0 : 5); });
    return { ev: un.concat(ev.filter(function (x) { return un.indexOf(x) < 0; })).slice(0, 3), lieux: lieux.slice(0, 2) };
  }
  // ni maintenant ni plus tard : une expo ou un marché en cours dont on ne connaît pas les heures, un lieu à voir, une table à l'heure des repas.
  // On ne sait pas s'ils sont ouverts : l'écran le dit.
  function toutPres() {
    return restosLoad().then(function () {
      var sansHeure = heureAVerifier(), ref = referencePoint(), lieux = [], cours = [], slot = dinnerSlot(), vus = {};
      function km(e) { return haversineKm(ref.lat, ref.lng, e.lat, e.lng); }
      allEvents().forEach(function (e) {
        if (!e.lat || !surpriseOk(e) || A_VERIFIER_RE.test(String(e.title || "").replace("jour férié : à vérifier", ""))) return; var d = km(e), fin = e.dateFin || e.dateEnd;
        if (!e.isPlace && e.date === today() && fin > e.date && ouverte(e) && !SLOW_RE.test(String(e.title || "")) && d <= 25) cours.push({ ev: e, km: d, fin: fin, photo: vraiePhoto(e) ? e.photo : "" });
        // « Théâtre X : tel spectacle » est une ancienne affiche, pas un lieu
        if (e.isPlace && e.category === "À voir" && d <= 10 && !/ : /.test(e.title)) lieux.push({ ev: e, km: d, photo: vraiePhoto(e) && !e.photoCommune ? e.photo : "" });
      });
      cours.sort(function (a, b) { return a.km - b.km; });
      // d'abord à 1,2 km, et là un musée, un château ou une cathédrale plutôt qu'une fontaine ; sinon le plus proche
      function rang(x) { return x.km > 1.2 ? 9 : (isMuseum(x.ev) ? 0 : 2) + (x.photo ? 0 : 1); }
      lieux.sort(function (a, b) { return rang(a) - rang(b) || a.km - b.km; });
      lieux = lieux.filter(function (x) { var k = normT(x.ev.title).split(" ").slice(0, 3).join(" "); return !vus[k] && (vus[k] = 1); });
      var loin = sansHeure.length ? null : plusLoin();
      return { loin: loin && loin.ev.length ? loin.ev : [], annonces: sansHeure, cours: cours.slice(0, 1), lieux: loin && !lieux.length ? loin.lieux : lieux.slice(0, sansHeure.length ? 1 : 2), table: slot && dinnerList(slot, 15).length ? slot : "" };
    });
  }
  window.__wzSurpriseApi = {
    list: envList, gouts: { accord: goutsAccord, pressentis: goutsPressentis }, ouverte: ouverte, etat: etat, vraie: vraiePhoto, montrable: function (ev) { return vraiePhoto(ev) || photoDuLieu(ev); }, duLieu: photoDuLieu, pres: toutPres, track: track, mark: memMark, dinner: dinnerSlot,
    aPied: walkMin, programmes: programmes, agenda: function (st) { fichierIcs(planIcs(st)); }, restos: restosLoad, barsLoad: barsLoad, find: function (id) { var ev = barsSoir[id] || findEv(id); if (!ev || ev.distance != null) return ev; var o = {}, k; for (k in ev) o[k] = ev[k]; try { var ref = referencePoint(); if (ref && ev.lat) o.distance = haversineKm(ref.lat, ref.lng, ev.lat, ev.lng); } catch (e) {} return o; },
    stops: function (x) { S.when = x.when || "now"; S.planSkip = []; surpriseRank(); return planStops(x); },
    open: function (id) { if (barById(id) || isRestoId(id)) { document.body.classList.add("wz-idea-open"); S.fromDinner = false; return screenRoute(id); } openDetail(id); },
    classic: function (mode) {
      openClassic();
      if (mode === "plan") { track("surprise_plan"); S.planSkip = []; var x = S.ranked[0]; if (!x || planFrom(x, planPool()).length < 2) { S.planMsg = true; return screenSurprise(); } return screenPlan(); }
      if (mode === "dinner") { track("surprise_dinner"); S.dMax = 15; S.dOff = 0; S.dSlot = dinnerSlot(); S.fromDinner = false; return restosLoad().then(screenDinner); }
      if (mode === "refine") { track("surprise_refine"); S.refine = true; screenSurprise(); }
    }
  };
  function openSurprise() {
    try { var av = document.getElementById("arrival-screen-overlay"); if (av) av.remove(); } catch (e) {}
    try { if (window.__wzEnveloppe && window.__wzEnveloppe()) return; } catch (e) {}
    openClassic();
  }
  function openClassic() {
    try { var av = document.getElementById("arrival-screen-overlay"); if (av) av.remove(); } catch (e) {}
    surpriseCss(); wxPrefetch();
    restosLoad();
    var h = new Date().getHours();
    S = { when: (h >= 22 || h < 5) ? "tomorrow" : h >= 17 ? "tonight" : "now" , want: [], sw: loadWant(), zone: "city", offset: 0, ranked: [], refine: false };
    try { showView("discover"); } catch (e) {}
    document.body.classList.add("wz-idea-open");
    surpriseRank();
    // rien ce soir ? on regarde demain, puis le week-end
    var order = ["tonight", "tomorrow", "weekend"], i = order.indexOf(S.when);
    while (!S.ranked.length && i < order.length - 1) { i++; S.when = order[i]; surpriseRank(); }
    track("surprise_open", { when: S.when, want: S.sw });
    screenSurprise();
  }
  function sharePlan() {
    var x = S.ranked[S.offset]; if (!x) return;
    var st = planStops(x); if (st.length < 2) return;
    var f = mins(st[0].ev.time), word = (S.when === "tonight" || (f != null && f >= 17 * 60)) ? "soirée" : "journée";
    var lines = st.map(function (s) {
      var ev = s.ev, venue = ev.place ? String(ev.place).split(",")[0] : "";
      return (s.drink ? "Pour finir · " : s.meal ? (MEALS[s.meal] + " dès ") + hh(ev.time) + " · " : ev.time ? hh(ev.time) + " · " : "") + ev.title + (venue && !s.drink ? " (" + venue + ")" : "");
    });
    var txt = "Ma " + word + " avec Whazup, ça te dit ?\n" + lines.join("\n");
    var url = "https://whazup.fr";
    if (navigator.share) { navigator.share({ title: "Ma " + word + " avec Whazup", text: txt + "\n\n" + url }).catch(function () {}); }
    else if (navigator.clipboard) { navigator.clipboard.writeText(txt + "\n" + url).then(function () { try { showShareToast("Programme copié"); } catch (e) {} }); }
  }
  function shareEv(id) {
    var ev = findEv(id); if (!ev) return;
    var url = typeof eventShareUrl === "function" ? eventShareUrl(ev) : "https://whazup.fr";
    var txt = ev.title + " : ça te dit ?";
    if (navigator.share) { navigator.share({ title: ev.title, text: txt + "\n\n" + url }).catch(function () {}); }
    else if (navigator.clipboard) { navigator.clipboard.writeText(txt + " " + url).then(function () { try { showShareToast("Lien copié"); } catch (e) {} }); }
  }

  function openIdea() {
    try { var av = document.getElementById("arrival-screen-overlay"); if (av) av.remove(); } catch (e) {}
    var h = new Date().getHours(), order = h >= 17 ? ["tonight", "tomorrow", "weekend"] : ["now", "tonight", "tomorrow", "weekend"], i = 0;
    suite = null; surpriseCss(); restosLoad(); wxPrefetch();
    S = { when: order[0], want: ["any"], zone: "city", offset: 0, ranked: [] };
    // on part du premier moment où il y a vraiment le choix (l'écran « envies + recherche » a ses propres boutons de moment)
    if (!window.__nvEcran && !window.__wzDataLoading) { try { while (i < order.length - 1 && idees(order[i], ["any"]).length < 3) i++; if (idees(order[i], ["any"]).length) S.when = order[i]; } catch (e) {} }
    S.want = [];
    try { showView("discover"); } catch (e) {}
    if (window.__nvEcran) return screenAsk();
    document.body.classList.add("wz-idea-open"); screenAsk(); haut();
    restosLoad().then(function () { if (document.getElementById("wz-idea") && S.ecran === "ask") compter(); });
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("#sc-surprise, #nav-idea");
    if (t) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); return t.id === "sc-surprise" ? openSurprise() : openIdea(); }
    var b = e.target.closest("#wz-idea [data-i]"); if (!b) return;
    var a = b.dataset.i, v = b.dataset.v;
    if (a === "close") { killMap(); return close(); }
    if (a === "route") { e.preventDefault(); S.fromDinner = false; var lx = findEv(b.dataset.id); return lx && lx.isPlace && lx.lat ? ouvrirPlan(lx) : screenRoute(b.dataset.id); }
    if (a === "back") { var yr = S.yr || 0; S.yr = 0; killMap(); if (S.fromDinner) return screenDinner(); screenResult(); if (yr) root().scrollTop = yr; return; }
    if (a === "dinner") { track("surprise_dinner"); S.dMax = 15; S.dOff = 0; S.dSlot = dinnerSlot(); S.fromDinner = false; return restosLoad().then(screenDinner); }
    if (a === "dnext") { track("surprise_dinner_next"); S.dOff = (S.dOff || 0) + 1; return screenDinner(); }
    if (a === "dfar") { track("surprise_dinner_far"); S.dMax = 30; S.dOff = 0; return screenDinner(); }
    if (a === "dback") { S.fromDinner = false; return screenSurprise(); }
    if (a === "droute") { track("surprise_dinner_go"); S.fromDinner = true; e.preventDefault(); return screenRoute(b.dataset.id); }
    if (a === "when") { S.when = v; return S.ecran === "res" ? go() : screenAsk(); }
    if (a === "zone") { S.zone = v; return S.ecran === "res" ? go() : screenAsk(); }
    if (a === "mood") { track("idea_mood", { mood: v }); if (b.getAttribute("data-w")) S.when = b.getAttribute("data-w"); S.q = ""; S.mood = v; S.want = v === "any" ? ["any"] : mood(v)[3].slice(); return go(); }
    if (a === "guide") return guide();
    if (a === "gback") return gRetour();
    if (a === "gwhen") { S.when = v; S.offset = 0; return gSuite(); }
    if (a === "gwhen2") { S.when = v; S.offset = 0; S.nb = 0; return screenTrouve(); }
    if (a === "gqui") { S.g.qui = v; S.offset = 0; S.g.envies = S.g.envies.filter(function (k) { return POUR[v].indexOf(k) >= 0; }); return gSuite(); }
    if (a === "genv") { var ge = S.g.envies, gi = ge.indexOf(v); if (gi < 0) ge.push(v); else ge.splice(gi, 1); b.setAttribute("aria-checked", gi < 0); root().querySelector("[data-i=gok]").textContent = gBouton(); return; }
    if (a === "gok") { S.offset = 0; return gSuite(); }
    if (a === "gdet") { S.g.det = v; S.offset = 0; return gSuite(); }
    if (a === "gch") { S.offset = 0; return gAller(+v); }
    if (a === "precis") { S.precis = !S.precis; if (S.mood) { S.mood = null; S.want = []; } return screenAsk(); }
    if (a === "qex") return demander(b.textContent);
    if (a === "qville") {
      var sq = S.rep.ville.sans || "sorties"; state.city = v; state.userPos = null; state.selectedArrondissement = null; state.selectedPeriod = null; enRoute = !!window.__wzEnsureData; try { renderDiscover(); } catch (x) {}
      if (window.__wzEnsureData) Promise.resolve(window.__wzEnsureData()).then(function () { enRoute = false; try { renderDiscover(); } catch (x) {} if (S.q === sq && document.getElementById("wz-idea")) demander(sq); }).catch(function () { enRoute = false; });
      return demander(sq);
    }
    if (a === "ishare") return shareEv(b.dataset.id);
    if (a === "want") {
      if (S.mood) { S.mood = null; S.want = []; }
      S.want = S.want.filter(function (x) { return x !== "any"; }); var i = S.want.indexOf(v); if (i === -1) S.want.push(v); else S.want.splice(i, 1);
      return screenAsk();
    }
    if (a === "tab") {
      S.swapNone = null;
      if (v === "idea") return screenSurprise();
      if (window.__wzProgramme && window.__wzProgramme()) return close();
      track("surprise_plan"); S.planSkip = []; var tx = S.ranked[S.offset];
      if (!tx || planFrom(tx, planPool()).length < 2) { S.planMsg = true; return screenSurprise(); }
      return screenPlan();
    }
    if (a === "pnext") {
      S.swapNone = null;
      track("surprise_plan_next"); var n0 = S.ranked.length, k;
      for (k = 1; k < n0; k++) { var o2 = (S.offset + k) % n0; if (planFrom(S.ranked[o2], planPool()).length > 1) { S.offset = o2; S.planSkip = []; break; } }
      return screenPlan();
    }
    if (a === "plan") { track("surprise_plan"); S.planSkip = []; return screenPlan(); }
    if (a === "pswap") {
      track("surprise_plan_swap"); var px = S.ranked[S.offset];
      S.swapNone = null;
      if (px && isRestoId(b.dataset.id)) { S.planSkip = (S.planSkip || []).concat([b.dataset.id]); var ns = planStops(px); if (!ns.some(function (z) { return z.meal; })) { S.planSkip.pop(); S.swapNone = b.dataset.id; } }
      else if (px) { S.planSkip = (S.planSkip || []).concat([b.dataset.id]); if (planFrom(px, planPool()).length < 2) { S.planSkip.pop(); S.swapNone = b.dataset.id; } }
      return screenPlan();
    }
    if (a === "pics") { track("surprise_plan_ics"); return downloadPlanIcs(); }
    if (a === "pshare") { track("surprise_plan_share"); return sharePlan(); }
    if (a === "planback") return screenSurprise();
    if (a === "refine") { track("surprise_refine"); S.refine = true; return screenSurprise(); }
    if (a === "swant") { track("surprise_filter", { want: v }); S.sw = v; saveWant(v); surpriseRank(); return screenSurprise(); }
    if (a === "swhen") { track("surprise_when", { when: v }); S.when = v; surpriseRank(); return screenSurprise(); }
    if (a === "snext") { track("surprise_next"); try { memMark(S.ranked[S.offset] && S.ranked[S.offset].ev, "skip"); } catch (x) {} S.offset = S.ranked.length ? (S.offset + 1) % S.ranked.length : 0; return screenSurprise(); }
    if (a === "sshare") { track("surprise_share"); return shareEv(b.dataset.id); }
    if (a === "full") { killMap(); return openIdea(); }
    if (a === "go") { S.q = ""; return go(); }
    if (a === "more") return encorePlus(b);
    if (a === "again") { if (S.q) { S.q = ""; S.rep = null; S.want = []; } screenAsk(); haut(); return; }
    if (a === "open") { var id = b.dataset.id; if (barById(id)) { track("surprise_bar"); return screenRoute(id); } if (isRestoId(id)) { track("surprise_resto"); return screenRoute(id); } if (root().querySelector(".wz-s-btns")) track("surprise_go"); garder(); close(); try { openDetail(id); } catch (x) {} }
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  window.__wzIdeaOpen = openIdea; window.__wzSurpriseOpen = openSurprise; surpriseCss(); setTimeout(wxPrefetch, 4000);
  // bonnes adresses (0,2 Mo) : demandées dès que le visiteur touche l'écran, plus pour celui qui regarde seulement l'accueil
  ["pointerdown", "keydown"].forEach(function (n) { document.addEventListener(n, function () { restosLoad(); }, { capture: true, once: true, passive: true }); });
  // l'ancien parcours « Étape 1/2 » (guided-quest.js) est remplacé : ses accès ouvrent maintenant celui-ci
  try { Object.defineProperty(window, "__questOpen", { configurable: true, get: function () { return openIdea; }, set: function () {} }); } catch (e) {}

  // ---- ♥ sans compte : un nouveau visiteur garde ses favoris tout de suite ; le compte lui est proposé après le 3e ----
  // Au tout premier cœur, une seule fois : l'email du jeudi pour la ville affichée. Seulement si sa page a bien le formulaire (inscription-ville.js) ;
  // l'adresse se donne là-bas, avec la double confirmation. Jamais en même temps que la proposition de compte.
  function mailNudge(ailleurs) {
    try { if (!state.favorites.size || localStorage.getItem("wz-mail-nudge")) return ailleurs(); } catch (e) { return ailleurs(); }
    var v = state.city, nom = v && CITIES[v] && CITIES[v].name, p = state.userPos; if (!nom) return ailleurs();
    if (p && !(Math.hypot((p.lat - CITIES[v].lat) * 111, (p.lng - CITIES[v].lng) * 77) < 30)) return ailleurs();   // localisé loin d'une ville du site
    var u = "/sorties/" + nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") + "/";
    fetch(u).then(function (r) { return r.ok ? r.text() : ""; }).then(function (h) {
      if (h.indexOf('id="wz-mail" data-v="' + v + '"') < 0 || document.getElementById("wz-fav-nudge")) return ailleurs();
      try { localStorage.setItem("wz-mail-nudge", "1"); } catch (e) { return; }
      panneau("❤️ C’est gardé. Veux-tu aussi des idées de sorties " + (/^Le /.test(nom) ? "au " + nom.slice(3) : "à " + nom) + " le jeudi, par email ? C’est gratuit.", "Oui, par email", "Non merci", function () { location.href = u + "#wz-mail"; }, "mail_nudge");
    }).catch(ailleurs);
  }
  function favNudge() { clearTimeout(favNudge.t); favNudge.t = setTimeout(function () { mailNudge(compteNudge); }, 2600); }   // après le petit message « Ajouté à tes favoris », qui couvrait les boutons
  function compteNudge() {
    try {
      if (state.favorites.size < 3 || localStorage.getItem("wz-fav-nudge")) return;
      localStorage.setItem("wz-fav-nudge", "1");
    } catch (e) { return; }
    panneau("❤️ Tes favoris sont gardés sur cet appareil. Crée un compte (10 secondes) pour ne pas les perdre si tu changes de téléphone.", "Créer mon compte", "Plus tard", function () { var m = document.getElementById("account-modal"); if (m) m.classList.remove("hidden"); }, "fav_nudge");
  }
  function panneau(phrase, oui, non, faire, nom) {
    var old = document.getElementById("wz-fav-nudge"); if (old) old.remove();
    var d = document.createElement("div"); d.id = "wz-fav-nudge"; d.setAttribute("role", "status");
    d.style.cssText = "position:fixed;left:16px;right:16px;bottom:96px;z-index:100000;background:#14213D;color:#fff;border-radius:18px;padding:14px 16px;box-shadow:0 14px 34px rgba(0,0,0,.35);font:600 14px/1.35 system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto";
    d.innerHTML = '<div>' + esc(phrase) + '</div><div style="display:flex;gap:10px;margin-top:12px"><button type="button" data-n="go" style="flex:1;padding:11px;border:0;border-radius:12px;background:#E8655A;color:#fff;font:800 14px inherit;cursor:pointer">' + esc(oui) + '</button><button type="button" data-n="x" style="flex:1;padding:11px;border:0;border-radius:12px;background:rgba(255,255,255,.14);color:#fff;font:700 14px inherit;cursor:pointer">' + esc(non) + '</button></div>';
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-n]"); if (!b) return;
      if (b.dataset.n === "go") { track(nom + "_go"); try { faire(); } catch (x) {} }
      d.remove();
    });
    document.body.appendChild(d);
    track(nom + "_show");
    setTimeout(function () { if (d.parentNode) d.remove(); }, 20000);
  }
  window.__wzFavNudge = favNudge;   // aussi pour les cœurs des cartes (nouveau.js)
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#btn-favorite"); if (!b) return;
    var u = null; try { u = auth.currentUser; } catch (x) {}
    if (u && !u.isAnonymous) return; // avec un compte : comportement habituel
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    var id = state.currentEventId; if (!id) return;
    var fIds = (window.__wzEventIds && window.__wzFindEvent) ? window.__wzEventIds(window.__wzFindEvent(id)) : [];
    if (fIds.some(function (i) { return state.favorites.has(i); })) fIds.forEach(function (i) { state.favorites.delete(i); }); // aussi les anciens identifiants
    else if (state.favorites.has(id)) state.favorites.delete(id); else state.favorites.add(id);
    saveFavorites(); var ev = window.__wzFindEvent ? window.__wzFindEvent(id) : null; if (ev && typeof montrerCoeur === "function") montrerCoeur(ev); else openDetail(id); track("fav_guest");   // la fiche n'est plus rouverte : elle remontait en haut
    favNudge();
  }, true);
  // ---- points & fidélité : masqués pour l'instant (ils continuent de se compter en arrière-plan, rien n'est supprimé) ----
  var BTN_TXT = "📤 Inviter un ami";
  var MODAL_TXT = "Connecte-toi pour retrouver tes favoris et tes souvenirs sur tous tes appareils.";
  function noPoints() {
    try {
      var b = document.getElementById("btn-invite-friend");
      if (b && /pts|point/i.test(b.textContent + (b.dataset.i18n || ""))) { b.dataset.i18n = BTN_TXT; b.textContent = BTN_TXT; }
      var m = document.getElementById("account-modal");
      if (m) {
        var ps = m.querySelectorAll("p");
        for (var i = 0; i < ps.length; i++) if (/points/i.test(ps[i].textContent) && ps[i].children.length === 0) ps[i].textContent = MODAL_TXT;
      }
      var lb = document.getElementById("loyalty-badge"); if (lb) lb.style.display = "none";
    } catch (e) {}
  }
  noPoints(); setInterval(noPoints, 2000);
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#btn-invite-friend"); if (!b) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    var url = location.origin + location.pathname + "?ref=1";
    function copy() {
      try {
        navigator.clipboard.writeText(url).then(function () {
          if (typeof showShareToast === "function") showShareToast("Lien copié ! Envoie-le à un ami."); else alert("Lien copié ! Envoie-le à un ami.");
        }, function () { prompt("Copie ce lien et envoie-le à un ami :", url); });
      } catch (x) { prompt("Copie ce lien et envoie-le à un ami :", url); }
    }
    track("invite_click");
    if (navigator.share) { navigator.share({ title: "Whazup", text: "Découvre les sorties près de chez toi !" + "\n\n" + url }).catch(function (er) { if (!er || er.name !== "AbortError") copy(); }); return; }
    copy();
  }, true);
})();
