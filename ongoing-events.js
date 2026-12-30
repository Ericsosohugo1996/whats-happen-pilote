// ---- Expos et événements « en cours » : toujours affichés jusqu'à leur date de fin ----
// Problème corrigé : une expo qui dure des semaines (ex. Musée Banksy) était datée du jour où le robot passe.
// Le lendemain matin, avant le passage du robot, elle disparaissait du site.
// Maintenant : si un événement a une date de fin (dateEnd) pas encore passée, il est affiché « aujourd'hui ».
// Pour annuler : retirer la ligne ongoing-events.js dans index.html.
// Lot 2C : avec recurrence.js, la date devient le PROCHAIN JOUR D'OUVERTURE réel (jours de la semaine,
// périodes, date de fin), calculé à l'heure de Paris — la nuit, avant le passage du robot, rien ne disparaît,
// et un marché du mercredi et du samedi n'est plus affiché un vendredi.
(function () {
  "use strict";
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function today() {
    if (typeof window.__wzIsoDay === "function") return window.__wzIsoDay(0); // heure de Paris
    var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  if (typeof allEvents !== "function") return;
  var base = allEvents, R = window.WzRecurrence;
  allEvents = function () {   // eslint-disable-line no-global-assign
    var list = base.apply(this, arguments), t = today();
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || e.isPlace || e.__roll === t) continue;
      if (R && R.hasRecurrence(e)) {
        var n = R.nextOpening(e, t);
        if (n && n !== e.date) {
          e.date = n;
          if (e.horaires && e.horaires.debut) e.time = e.horaires.debut;
          else if (!/^(paris-opendata|officiel-ville)$/.test(String(e.source))) e.time = "";
        }
        // plus aucun jour d'ouverture avant la date de fin (marché du dimanche valable jusqu'au jeudi 31 décembre) : la sortie est
        // terminée, datée de son dernier jour d'ouverture. Avant, elle restait dans « Aujourd'hui » un jour où elle est fermée.
        else if (!n && e.date >= t && !R.isOpenOn(e, e.date)) {
          var k = 1; while (k < 7 && !R.isOpenOn(e, R.addDays(t, -k))) k++;
          e.date = R.addDays(t, R.isOpenOn(e, R.addDays(t, -k)) ? -k : -1);
        }
        e.__roll = t;
      } else if (e.dateEnd && e.date && e.date < t && e.dateEnd >= t) { e.date = t; e.time = ""; e.__roll = t; } // ancien comportement (sans recurrence.js)
    }
    return list;
  };
})();
