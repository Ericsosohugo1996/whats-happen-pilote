// marches-lus.js — jours de marché que l'office écrit dans le texte, d'une façon que jours-marche.js ne lit pas à coup sûr (31 déc. 2026).
// « tous les 2èmes dimanches de chaque mois », « titre : 1er vendredi du mois »… : lus un par un dans marches-lus.json, avec la phrase qui le prouve.
// Avant, ces marchés de villages étaient annoncés tous les jours avec « jour à vérifier ». Aucun jour n'est deviné.
// Même chose pour des ateliers, visites et expositions annoncés tous les jours alors que leur texte dit « tous les samedis ».
// La ligne ne sert plus dès que la source donne elle-même ses jours. Pour annuler : supprimer marches-lus.json.
"use strict";
const REC = require("./recurrence.js"), { champs } = require("./representations.js");
const LONG = 400;   // jours calculés d'avance ; recalculé à chaque passage
const rang = (d) => Math.ceil(+d.slice(8) / 7);
function poser(items, table, aujourdhui) {
  const t = new Map(table.fiches.map((x) => [x.id, x])); let n = 0; const out = [];
  for (const e of items) {
    const x = t.get(e.id) || t.get(String(e.id).replace(/\d{4}-\d\d-\d\d$/, "*"));
    if (!x || e.jours || e.periodes) { out.push(e); continue; }
    const a = [e.dateDebut || "", x.des || "", aujourdhui].sort().pop(), b = e.dateFin || e.dateEnd || e.date, j = [];
    for (let d = a, i = 0; d <= b && i < LONG; d = REC.addDays(d, 1), i++) {
      if ((x.sauf || []).includes(d.slice(5, 7))) continue;
      if ((x.pas || []).some(([p, q]) => d >= p && d <= q)) continue;
      if ((x.dates || x.plus || []).includes(d) || (x.jours || []).includes(REC.dow(d)) || (x.mois || []).some(([r, w]) => r === rang(d) && w === REC.dow(d))) j.push(d);
    }
    if (!j.length) continue;   // plus aucun marché avant la fin
    n++;
    if (x.mois || x.dates || x.plus || x.pas) { for (const k of ["dateDebut", "dateFin", "dateEnd"]) delete e[k]; Object.assign(e, champs(j)); }
    else { e.jours = x.jours; e.date = j[0]; if (x.des && e.dateDebut < j[0]) e.dateDebut = j[0]; }
    out.push(e);
  }
  return { items: out, n };
}
module.exports = { poser };
