// recurrence.js — dates des marchés, expositions et événements de plusieurs jours (lot 2C)
// Utilisé à la fois par l'appli (navigateur) et par split-data.js (robot GitHub, Node).
//
// Champs d'un événement récurrent (tous facultatifs, les anciens champs restent) :
//   dateDebut : "2026-11-27"            premier jour
//   dateFin   : "2026-12-24"            dernier jour (inclus)
//   periodes  : [["2026-12-05","2026-12-06"], ["2026-12-12","2026-12-13"]]   si plusieurs périodes séparées
//   jours     : [3, 6]                  jours d'ouverture (0 = dimanche, 1 = lundi … 6 = samedi) ; absent = tous les jours
//   horaires  : { debut: "09:00", fin: "13:30" }
//   date      : prochain jour d'ouverture réel (calculé à l'heure de Paris) — c'est lui que l'appli filtre
//   dateEnd   : copie de dateFin (ancien champ, gardé pour les anciennes versions de l'appli)
//
// Toutes les dates sont des textes AAAA-MM-JJ : les calculs ne dépendent pas du fuseau du téléphone.
(function (root) {
  "use strict";
  var JOURS_COURTS = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
  var ISO = /^\d{4}-\d{2}-\d{2}$/;

  function addDays(iso, n) {
    var p = iso.split("-");
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)).toISOString().slice(0, 10);
  }
  var DOW = {};   // jour de la semaine d'une date, gardé : demandé des centaines de milliers de fois pour quelques dizaines de dates
  function dow(iso) { return iso in DOW ? DOW[iso] : (DOW[iso] = calcDow(iso)); }
  function calcDow(iso) { var p = iso.split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay(); }
  function ok(iso) { return typeof iso === "string" && ISO.test(iso.slice(0, 10)); }

  // date du jour à Paris (repli : date du téléphone)
  function parisToday(n) {
    n = n || 0;
    if (root && typeof root.__wzIsoDay === "function") return root.__wzIsoDay(n);
    try {
      var p = {};
      new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" })
        .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      return new Date(Date.UTC(+p.year, +p.month - 1, +p.day + n)).toISOString().slice(0, 10);
    } catch (e) { var l = new Date(); return new Date(Date.UTC(l.getFullYear(), l.getMonth(), l.getDate() + n)).toISOString().slice(0, 10); }
  }

  // périodes d'ouverture connues, triées ; null si l'événement n'a qu'une date simple
  // (gardées en mémoire : l'appli les demande des dizaines de fois par événement à l'ouverture)
  var MEMO = typeof WeakMap === "function" ? new WeakMap() : null;
  function ranges(ev) {
    if (!ev) return null;
    if (!ev.periodes && !ev.dateDebut && !ev.dateFin && !ev.dateEnd) return null;
    if (!MEMO || typeof ev !== "object") return calcRanges(ev);
    var m = MEMO.get(ev);
    if (m && m.p === ev.periodes && m.n === (ev.periodes ? ev.periodes.length : 0) && m.a === ev.dateDebut && m.b === ev.dateFin && m.c === ev.dateEnd && m.d === ev.date) return m.r;
    var r = calcRanges(ev);
    MEMO.set(ev, { p: ev.periodes, n: ev.periodes ? ev.periodes.length : 0, a: ev.dateDebut, b: ev.dateFin, c: ev.dateEnd, d: ev.date, r: r });
    return r;
  }
  function calcRanges(ev) {
    var out = [];
    if (Array.isArray(ev.periodes) && ev.periodes.length) {
      ev.periodes.forEach(function (r) {
        if (Array.isArray(r) && ok(r[0])) out.push([r[0].slice(0, 10), ok(r[1]) ? r[1].slice(0, 10) : r[0].slice(0, 10)]);
      });
    } else if (ok(ev.dateDebut) || ok(ev.dateFin) || ok(ev.dateEnd)) {
      var a = ok(ev.dateDebut) ? ev.dateDebut : ev.date, b = ok(ev.dateFin) ? ev.dateFin : ok(ev.dateEnd) ? ev.dateEnd : a;
      if (ok(a) && ok(b)) out.push([a.slice(0, 10), b.slice(0, 10)]);
    }
    if (!out.length) return null;
    out.sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; });
    return out;
  }
  function jours(ev) {
    if (!ev || !Array.isArray(ev.jours)) return null;
    var j = ev.jours.filter(function (d) { return d >= 0 && d <= 6; });
    return j.length && j.length < 7 ? j : null;
  }
  function hasRecurrence(ev) { return !!(ranges(ev) || jours(ev)); }

  // ouvert ce jour-là ?
  function isOpenOn(ev, iso) {
    var r = ranges(ev), j, dedans = !r && ev.date === iso;
    if (r) for (var i = 0; i < r.length && !dedans; i++) dedans = r[i][0] <= iso && iso <= r[i][1];
    if (!dedans) return false;   // les jours de la semaine ne sont lus que si la date convient
    j = jours(ev);
    return !j || j.indexOf(dow(iso)) >= 0;
  }

  // prochain jour d'ouverture à partir d'aujourd'hui (inclus) ; null si tout est passé ou inconnu
  function nextOpening(ev, todayIso) {
    todayIso = todayIso || parisToday(0);
    var r = ranges(ev), j = jours(ev);
    if (!r) {
      if (!ok(ev && ev.date)) return null;
      if (!j) return ev.date >= todayIso ? ev.date : null;
      // un seul jour de semaine, celui de la date : c'est la date elle-même, pas « tous les dimanches ». Seul un marché habituel revient.
      if (ev.date < todayIso && j.length === 1 && j[0] === dow(ev.date) && !(ev.category === "Marché" && !/no[eë]l/i.test(ev.title || ""))) return null;
      // date simple + jours connus (marché hebdomadaire sans date de fin) : prochain bon jour
      var s = ev.date > todayIso ? ev.date : todayIso;
      for (var k = 0; k < 7; k++) { var d0 = addDays(s, k); if (j.indexOf(dow(d0)) >= 0) return d0; }
      return null;
    }
    for (var i = 0; i < r.length; i++) {
      if (r[i][1] < todayIso) continue;
      var start = r[i][0] > todayIso ? r[i][0] : todayIso;
      if (!j) return start;
      for (var n = 0; n < 7; n++) {
        var d = addDays(start, n);
        if (d > r[i][1]) break;
        if (j.indexOf(dow(d)) >= 0) return d;
      }
    }
    return null;
  }

  function ddmm(iso) { return iso.slice(8, 10) + "/" + iso.slice(5, 7); }
  // à dix mois ou plus, l'année est dite : « jusqu'au 22/10 » voulait dire le 22 octobre 2028 (« Papillons », Lyon)
  function fin(iso, todayIso) { return ddmm(iso) + (iso >= addDays(todayIso, 300) ? "/" + iso.slice(0, 4) : ""); }
  function moment(h) {
    if (!h || !h.debut) return "";
    var a = h.debut, b = h.fin || "";
    if (b && a < "12:00" && b <= "14:00") return "matin";
    if (b && a >= "12:00" && b <= "19:00") return "après-midi";
    if (a >= "17:00") return "soir";
    return b ? a.replace(":", "h").replace("h00", "h") + "-" + b.replace(":", "h").replace("h00", "h") : "";
  }

  // libellé court : « Mar. et ven. matin, jusqu'au 24/12 » ; null pour un événement d'un seul jour
  function joursTxt(j) {
    var order = j.slice().sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); }); // lundi d'abord
    var names = order.map(function (d, i) { var s = JOURS_COURTS[d]; return i ? s.toLowerCase() : s; });
    return names.length > 1 ? names.slice(0, -1).join(", ") + " et " + names[names.length - 1] : names[0];
  }
  function label(ev, todayIso) {
    todayIso = todayIso || parisToday(0);
    var r = ranges(ev), j = jours(ev);
    if (!r && !j) return null;
    if (r && r.length === 1 && r[0][0] === r[0][1] && !j) return null; // un seul jour : affichage habituel
    var future = r ? r.filter(function (x) { return x[1] >= todayIso; }) : null;
    // plusieurs périodes séparées sans jours connus : si elles tombent toujours sur les mêmes 1 à 3 jours, on les nomme
    if (!j && future && future.length > 1) {
      var set = {}, nDays = 0;
      future.forEach(function (x) { for (var d = x[0]; d <= x[1] && nDays < 400; d = addDays(d, 1)) { set[dow(d)] = 1; nDays++; } });
      var ks = Object.keys(set).map(Number);
      if (ks.length <= 3) j = ks;
    }
    var head = j ? joursTxt(j) : "";
    var m = moment(ev.horaires);
    if (m) head = head ? head + " " + m : m;
    var tail = "";
    if (future && future.length) {
      var first = future[0][0], last = future[future.length - 1][1];
      if (first > todayIso) tail = first === last ? "le " + fin(first, todayIso) : "du " + fin(first, todayIso) + " au " + fin(last, todayIso);
      else if (!ev.dates2027) tail = "jusqu'au " + fin(last, todayIso);   // dates 2027 pas publiées (marches-2027.js) : pas de date de fin à annoncer
    } else if (r) {
      tail = "terminé";
    }
    var s = head && tail ? head + ", " + tail : head || tail;
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : null;
  }

  // regroupe une liste de dates (AAAA-MM-JJ) en périodes de jours consécutifs
  function compress(dates) {
    var ds = dates.filter(ok).map(function (d) { return d.slice(0, 10); }).sort();
    var out = [];
    ds.forEach(function (d) {
      var last = out[out.length - 1];
      if (last && (d === last[1] || d === addDays(last[1], 1))) last[1] = d;
      else if (!last || d > last[1]) out.push([d, d]);
    });
    return out;
  }

  // nom court du lieu, pour les cartes et les pages : « Le Zénith, 5 rue X, Pau » → « Le Zénith ».
  // Le numéro de rue seul ne veut rien dire (« 2, Rue de la Poissonnerie » donnait « 2 ») : on garde la rue avec.
  function lieu(place) {
    var s = String(place || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    if (/^\d+$/.test(s[0] || "") && s.length > 1) return /^\d{5}$/.test(s[0]) ? s[1] : s[0] + " " + s[1];
    if (/^\d+\s*(bis|ter|quater|[a-d])$/i.test(s[0] || "") && s.length > 1) return s[0] + " " + s[1];
    if (/^(rd?|d|rn|n)\s?\d+$/i.test(s[0] || "") && s.length > 1) return s[0] + ", " + s[1];
    return s[0] || "";
  }

  var api = { lieu: lieu, parisToday: parisToday, ranges: ranges, jours: jours, hasRecurrence: hasRecurrence, isOpenOn: isOpenOn,
    nextOpening: nextOpening, label: label, compress: compress, addDays: addDays, dow: dow };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.WzRecurrence = api;
})(typeof window !== "undefined" ? window : null);
