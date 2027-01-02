// vacances-hiver.js — pages « Vacances d'hiver à … » : des sorties pour les enfants pendant les vraies dates de la zone. Utilisé par pages-saison.js et city-pages.js.
// Dates : arrêté du 22 octobre 2025 (calendrier 2026-2027), lues le 2/01/2027 sur service-public.gouv.fr (fiche F31952) et education.gouv.fr, identiques sur les deux.
// Outre-mer : pas de page (calendriers différents, et les deux sites ne donnent pas la même date pour la Guyane).
// Chaque année : ajouter une ligne à DATES, lue sur un site officiel. Sans ligne, aucune page n'annonce de dates.
"use strict";
const { enFamille } = require("./en-famille.js");
const SOURCE = "https://www.service-public.gouv.fr/particuliers/vosdroits/F31952";
// [premier jour (samedi), dernier jour (dimanche), retour en classe (lundi)]
const DATES = { 2027: { A: ["2027-02-13", "2027-02-28", "2027-03-01"], B: ["2027-02-20", "2027-03-07", "2027-03-08"], C: ["2027-02-06", "2027-02-21", "2027-02-22"], Corse: ["2027-02-13", "2027-02-28", "2027-03-01"] } };
// départements de chaque zone, par académie
const ZONES = {
  A: "25 39 70 90 24 33 40 47 64 03 15 43 63 21 58 71 89 07 26 38 73 74 19 23 87 01 42 69 16 17 79 86",
  B: "04 05 13 84 02 60 80 59 62 54 55 57 88 44 49 53 72 85 06 83 14 27 50 61 76 18 28 36 37 41 45 08 10 51 52 22 29 35 56 67 68",
  C: "77 93 94 11 30 34 48 66 75 09 12 31 32 46 65 81 82 78 91 92 95",
  Corse: "2A 2B"
};
const PAR_DEPT = {}; for (const z of Object.keys(ZONES)) for (const d of ZONES[z].split(" ")) PAR_DEPT[d] = z;
const zoneDe = (dept) => PAR_DEPT[dept] || "";
let depts = {};
// département de chaque ville du site : la commune du même nom à 15 km au plus, sinon la plus proche
function preparer({ cities, coords, communes, km, nameKey }) {
  depts = {};
  for (const k of Object.keys(cities)) {
    const c = coords[k]; if (!c) continue;
    let best = null, bd = 15, nom = null, nd = 15;
    for (const x of communes) { if (Math.abs(x[2] - c[0]) > 0.3 || Math.abs(x[3] - c[1]) > 0.3) continue; const d = km(c[0], c[1], x[2], x[3]); if (d < bd) { bd = d; best = x; } if (d < nd && nameKey(x[0]) === nameKey(cities[k])) { nd = d; nom = x; } }
    if (nom || best) depts[k] = (nom || best)[1];
  }
  return depts;
}
// vacances de la ville cette année : { zone, du, au, reprise }, ou rien
function de(cle, today) { const z = zoneDe(depts[cle]), a = DATES[today.slice(0, 4)], d = z && a && a[z]; return d ? { zone: z, du: d[0], au: d[1], reprise: d[2] } : null; }
const pendant = (e, cle, today) => { const v = de(cle, today); return !!v && e.date >= v.du && e.date <= v.au && enFamille(e); };
module.exports = { DATES, SOURCE, zoneDe, preparer, de, pendant };
