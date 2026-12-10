// multi-day-dates.js — expos, patinoires, marchés… visibles à TOUTES leurs dates (déc. 2026)
// Problème corrigé : un événement de plusieurs semaines (ex. Grand Palais des Glaces, 12/12 → 06/01)
// n'apparaissait qu'à une seule date (son prochain jour d'ouverture). En choisissant le 26/12 dans
// la bande des jours ou le calendrier, on ne le voyait pas.
// Maintenant : pour un jour précis, « Demain » ou une période du calendrier, on regarde s'il est
// OUVERT ce jour-là (dates de début/fin, périodes, jours d'ouverture — voir recurrence.js).
// Les chiffres de la bande des jours sont corrigés de la même façon.
// Pour annuler : retirer la ligne multi-day-dates.js dans index.html.
(function () {
  "use strict";
  var R = window.WzRecurrence;
  if (!R || typeof matchesPeriod !== "function") return;
  var ISO = /^\d{4}-\d{2}-\d{2}$/;

  function multi(ev) {
    if (!ev || ev.isPlace) return false;
    try { var r = R.ranges(ev); return !!(r || R.jours(ev)); } catch (e) { return false; }
  }
  function openOn(ev, iso) { try { return R.isOpenOn(ev, iso); } catch (e) { return ev.date === iso; } }
  function openBetween(ev, a, b) {
    for (var d = a, n = 0; d <= b && n < 92; d = R.addDays(d, 1), n++) if (openOn(ev, d)) return true;
    return false;
  }
  function tomorrow() { return typeof window.__wzIsoDay === "function" ? window.__wzIsoDay(1) : R.parisToday(1); }

  // 1) filtre des dates
  var base = matchesPeriod;
  matchesPeriod = function (ev, period) { // eslint-disable-line no-global-assign
    if (period && typeof period === "string" && multi(ev)) {
      if (ISO.test(period)) return openOn(ev, period);
      if (period === "tomorrow") return openOn(ev, tomorrow());
      var m = /^range:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/.exec(period);
      if (m) return openBetween(ev, m[1], m[2]);
    }
    return base(ev, period);
  };
  matchesPeriod.__wzRange = true;

  // 2) pour un jour choisi : d'abord les événements de CE jour-là, puis les expos / événements longs
  //    (fait dans window.__wzReorder, appelé par home-polish.js AVANT la coupe « Voir plus »)
  function partition(list) {
    try {
      var p = (typeof state !== "undefined" && state) ? state.selectedPeriod : null, a = null, b = null;
      if (p && ISO.test(p)) a = b = p; else if (p === "tomorrow") a = b = tomorrow();
      else if (p && /^range:/.test(p)) { a = p.slice(6, 16); b = p.slice(17, 27); }
      if (!a || !Array.isArray(list)) return list;
      var first = [], later = [];
      list.forEach(function (ev) {
        if (!(multi(ev) && !(ev.date >= a && ev.date <= b))) { first.push(ev); return; }
        // copie affichée sous le jour choisi (bandeau « SAMEDI 26 DÉCEMBRE » et non la date de début)
        var d = a;
        for (var n = 0; d <= b && n < 92 && !openOn(ev, d); n++) d = R.addDays(d, 1);
        var c = {}; for (var k in ev) c[k] = ev[k];
        if (d <= b) c.date = d;
        later.push(c);
      });
      later.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });
      if (a === b) return first.concat(later);
      // période : chaque jour garde ses événements du jour d'abord, puis les expos ouvertes ce jour-là
      var out = [], i = 0, j = 0;
      while (i < first.length || j < later.length) {
        if (j >= later.length || (i < first.length && String(first[i].date || "~") <= later[j].date)) out.push(first[i++]);
        else out.push(later[j++]);
      }
      return out;
    } catch (e) { return list; }
  }
  function wrapReorder(fn) {
    if (typeof fn !== "function") return null;
    if (fn.__wzMulti) return fn;
    var w = function (all) { return partition(fn(all)); };
    w.__wzMulti = true;
    return w;
  }
  try {
    var cur = wrapReorder(window.__wzReorder);
    Object.defineProperty(window, "__wzReorder", {
      configurable: true,
      get: function () { return cur || partition; },
      set: function (fn) { cur = wrapReorder(fn); }
    });
  } catch (e) {}

  // 3) chiffres de la bande des jours (week-view.js)
  if (typeof renderWeekStrip === "function") {
    var baseStrip = renderWeekStrip;
    renderWeekStrip = function (events) { // eslint-disable-line no-global-assign
      baseStrip(events);
      try {
        var list = (events || []).filter(multi);
        if (!list.length) return;
        var btns = document.querySelectorAll("#week-strip-banner .week-day-btn");
        for (var i = 0; i < btns.length; i++) {
          var iso = btns[i].getAttribute("data-date"), c = btns[i].querySelector(".week-day-count");
          if (!iso || !c) continue;
          var extra = 0;
          for (var k = 0; k < list.length; k++) if (list[k].date !== iso && openOn(list[k], iso)) extra++;
          if (extra) c.textContent = String((parseInt(c.textContent, 10) || 0) + extra);
        }
      } catch (e) {}
    };
  }
})();
