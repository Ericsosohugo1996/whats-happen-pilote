// hors-vacances.js — activités dont le texte dit « hors vacances scolaires », montrées quand même pendant les vacances (1er janv. 2027).
// Table hors-vacances.json : lues une par une, avec la phrase de l'organisateur et la zone de leur commune (A, B ou C).
// Vacances d'hiver et de printemps 2027, calendrier officiel : https://www.service-public.gouv.fr/particuliers/actualites/A18563
// Le premier samedi des vacances reste montré : les cours finissent ce jour-là, et plusieurs organisateurs y ont une séance.
// « dates » : l'organisateur donne sa liste exacte, elle remplace tout. « pas » : autre jour sans séance (jour férié).
// Pour annuler : supprimer hors-vacances.json, puis lancer « Découper les données par ville ».
"use strict";
const fs = require("fs"), REC = require("./recurrence.js"), { champs } = require("./representations.js");
const VACANCES = { A: [["2027-02-14", "2027-02-28"], ["2027-04-11", "2027-04-25"]], B: [["2027-02-21", "2027-03-07"], ["2027-04-18", "2027-05-02"]], C: [["2027-02-07", "2027-02-21"], ["2027-04-04", "2027-04-18"]] };
const charger = (f) => { try { const j = JSON.parse(fs.readFileSync(f || "hors-vacances.json", "utf8")); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
// périodes moins les jours à retirer
function retirer(periodes, trous) {
  let l = periodes.map((p) => p.slice());
  for (const [a, b] of trous) l = l.flatMap(([p, q]) => (q < a || p > b ? [[p, q]] : [p < a ? [p, REC.addDays(a, -1)] : null, q > b ? [REC.addDays(b, 1), q] : null].filter(Boolean)));
  return l;
}
function appliquer(items, table, aujourdhui) {
  const t = new Map(table.map((x) => [x.id, x])); let n = 0;
  for (const e of items) {
    const x = t.get(e.id) || t.get(String(e.id).replace(/^(oa-\d+)-\d{4}-\d\d-\d\d/, "$1-*")); if (!x) continue;
    if (x.dates) { const l = x.dates.filter((d) => d >= aujourdhui); if (!l.length) continue; for (const k of ["dateDebut", "dateFin", "dateEnd", "periodes", "jours"]) delete e[k]; Object.assign(e, champs(l)); n++; continue; }
    const avant = REC.ranges(e); if (!avant || !VACANCES[x.zone]) continue;
    const apres = retirer(avant, [...VACANCES[x.zone], ...(x.pas || []).map((d) => [d, d])]);
    if (!apres.length || JSON.stringify(apres) === JSON.stringify(avant)) continue;
    e.periodes = apres; e.dateDebut = apres[0][0]; e.dateFin = e.dateEnd = apres[apres.length - 1][1];
    for (let d = [e.date, aujourdhui].sort().pop(), i = 0; i < 60; i++, d = REC.addDays(d, 1)) if (REC.isOpenOn(e, d)) { e.date = d; break; }
    n++;
  }
  return n;
}
module.exports = { VACANCES, charger, retirer, appliquer };
