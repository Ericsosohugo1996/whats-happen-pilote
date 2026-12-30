// secours-tourisme.js — sorties perdues par la panne de DATAtourisme (22/12/2026)
// Dans la nuit du 20 au 21 décembre 2026, le fichier officiel a perdu d'un coup les sorties de nombreux offices de tourisme
// (Lyon 214 → 1, Vichy 64 → 1…) ; dans celle du 17 au 18, Perpignan et Lille avaient déjà été touchées. Elles ont été relues dans les versions du 17, du 20 et du 21 décembre du même fichier et mises
// dans secours-tourisme.json. Les fichiers des robots ne sont pas modifiés.
// Une fiche de secours s'efface toute seule :
//   - dès que la même (même identifiant) revient dans le fichier officiel : c'est la version officielle qui compte ;
//   - quand elle n'a plus aucun jour d'ouverture à venir ; une fiche d'une seule date, sans date de fin, s'efface le lendemain de cette date
//     (30/12 : 83 sorties du 20 et du 21 décembre, concerts et marchés de Noël, étaient reportées de semaine en semaine) ;
//   - après « jusquAu » : on ne garde pas indéfiniment des informations qu'on ne peut plus vérifier.
// Pour tout annuler : supprimer secours-tourisme.json.
"use strict";
const REC = require("./recurrence.js");
function ajouterSecours(items, secours, aujourdhui) {
  const n = { ajoutees: 0, revenues: 0, passees: 0, arretee: false };
  if (!secours || !Array.isArray(secours.fiches)) return n;
  if (!(aujourdhui <= String(secours.jusquAu || ""))) { n.arretee = true; return n; }
  const la = new Set(); for (const e of items) { la.add(String(e.id)); for (const x of e.anciensIds || []) la.add(String(x)); }
  for (const e of secours.fiches) {
    if (la.has(String(e.id))) { n.revenues++; continue; }
    if (!REC.nextOpening(e, aujourdhui) || (!REC.ranges(e) && String(e.date) < aujourdhui)) { n.passees++; continue; }
    la.add(String(e.id)); items.push(Object.assign({}, e)); n.ajoutees++;
  }
  return n;
}
module.exports = { ajouterSecours };
