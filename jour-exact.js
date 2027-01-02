// jour-exact.js — pages « sorties/ » : « Aujourd'hui » et « Demain » désignent toujours le bon jour (déc. 2026).
// Ces pages sont fabriquées une fois par jour, vers 9 h. De minuit jusque-là, « Aujourd'hui » désignait la veille.
//  - les titres de jour sont relus à l'heure de Paris, à partir de la date écrite dans data-j ;
//  - une journée passée disparaît ; ce qui dure encore (data-f : dernier jour) reste, sous « Toujours à l'affiche ».
// Sans ce fichier, la page s'affiche comme avant. Pour annuler : retirer « jour-exact » de city-pages.js.
(function (racine) {
  "use strict";
  var J = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], M = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  function plus(iso, n) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function titre(iso, auj) {
    if (iso < auj) return "";
    var d = new Date(iso + "T12:00:00Z"), b = J[d.getUTCDay()] + " " + (d.getUTCDate() === 1 ? "1er" : d.getUTCDate()) + " " + M[d.getUTCMonth()];
    return iso === auj ? "Aujourd’hui · " + b : iso === plus(auj, 1) ? "Demain · " + b : b.charAt(0).toUpperCase() + b.slice(1);
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { titre: titre }; return; }
  var auj; try { auj = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); } catch (e) { return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(auj)) return;
  [].forEach.call(document.querySelectorAll(".day[data-j]"), function (el) {
    var t = titre(el.getAttribute("data-j"), auj), ul = el.nextElementSibling;
    if (t) { if (el.textContent !== t) el.textContent = t; return; }
    if (!ul || ul.tagName !== "UL") return;
    var reste = 0; [].forEach.call(ul.children, function (li) { if ((li.getAttribute("data-f") || "") >= auj) reste++; else li.hidden = true; });
    if (reste) el.textContent = "Toujours à l’affiche"; else el.hidden = ul.hidden = true;
  });
})(this);
