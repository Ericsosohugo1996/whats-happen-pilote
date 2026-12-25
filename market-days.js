// market-days.js — jours d'ouverture des marchés dans l'appli (déc. 2026)
// Beaucoup de marchés arrivent des robots avec une période (ex. 01/01 → 31/12) mais sans leur jour. La règle est celle des pages Google,
// dans jours-marche.js (à charger avant) : un jour n'est retenu que s'il est écrit clairement par l'organisateur (« tous les mardis »).
// Jour prouvé : le marché n'apparaît que ces jours-là. Sinon, ou si la source et le texte se contredisent : titre « … · jour à vérifier »,
// en fin de journée, et plus affiché quand on choisit une date précise (on ne sait pas s'il a lieu ce jour-là).
// Marchés de Noël : inchangés. Les données des robots ne sont pas modifiées : le calcul est refait dans le navigateur.
// Pour annuler : retirer la ligne market-days.js dans index.html.
(function () {
  "use strict";
  var R = window.WzRecurrence, M = window.WzMarches;
  if (!R || !M || typeof allEvents !== "function") return;
  var TAG = " · ";

  function today() { return typeof window.__wzIsoDay === "function" ? window.__wzIsoDay(0) : R.parisToday(0); }
  var base = allEvents;
  allEvents = function () { // eslint-disable-line no-global-assign
    var list = base.apply(this, arguments), t = today();
    for (var i = 0; i < list.length; i++) {
      var ev = list[i];
      if (!ev || ev.__wzDays === t) continue;
      if (ev.__wzDays === undefined) {
        ev.__wzDays = 0;
        try {
          var c = M.corriger([ev], t)[0], etat = M.etat(ev), dit = c ? M.mention(c) : "";
          if (etat === "prouvé") { ev.jours = M.preuve(ev); ev.__wzDaysOk = 1; }   // la date est posée juste après
          else if (c && c.date !== ev.date) ev.date = c.date;                      // jours donnés par la source, mais date d'un autre jour
          if (c && c.__jourInconnu) ev.__wzDayUnknown = 1;
          if (dit && String(ev.title).indexOf(TAG + dit) < 0) ev.title = ev.title + TAG + dit;
        } catch (e) {}
      }
      if (!ev.__wzDaysOk) continue;
      ev.__wzDays = t;
      try { var n = R.nextOpening(ev, t); if (n) ev.date = n; } catch (e) {}
    }
    return list;
  };

  // jour inconnu : pas affiché quand on choisit un jour précis, « Demain » ou une période du calendrier
  var ISO = /^\d{4}-\d{2}-\d{2}$/;
  if (typeof matchesPeriod === "function") {
    var baseMatch = matchesPeriod;
    matchesPeriod = function (ev, period) { // eslint-disable-line no-global-assign
      if (ev && ev.__wzDayUnknown && period && typeof period === "string" &&
          (ISO.test(period) || period === "tomorrow" || period.indexOf("range:") === 0)) return false;
      return baseMatch(ev, period);
    };
    matchesPeriod.__wzRange = true;
  }

  // jour inconnu : en fin de journée (après les sorties sûres du même jour)
  function pushEnd(list) {
    if (!Array.isArray(list)) return list;
    var out = [], keep = [], late = [], cur = null;
    function flush() { out.push.apply(out, keep); out.push.apply(out, late); keep = []; late = []; }
    for (var i = 0; i < list.length; i++) {
      var ev = list[i], d = ev && !ev.isPlace && ev.date ? ev.date : "~";
      if (d !== cur) { flush(); cur = d; }
      (ev && ev.__wzDayUnknown ? late : keep).push(ev);
    }
    flush();
    return out;
  }
  try {
    var desc = Object.getOwnPropertyDescriptor(window, "__wzReorder");
    if (desc && desc.get && desc.set && desc.configurable) {
      Object.defineProperty(window, "__wzReorder", {
        configurable: true,
        get: function () { var f = desc.get.call(window); return function (all) { return pushEnd(f ? f(all) : all); }; },
        set: function (fn) { desc.set.call(window, fn); }
      });
    }
  } catch (e) {}
})();
