// marches-2027.js — marchés de la semaine dont la fiche officielle s'arrête au 31 décembre 2026 (accord d'Eric, 30/12/2026)
// Les offices de tourisme saisissent souvent leurs marchés par année entière (01/01 → 31/12). Tant que l'année suivante n'est pas saisie,
// le marché disparaît du site le 1er janvier : le samedi 9 janvier 2027, 226 marchés au lieu d'environ 650, et 37 villes sans aucun.
// Ces marchés (marches-2027.json, copie de leur fiche officielle) restent jusqu'à « jusquAu », avec la mention « dates 2027 à vérifier » :
//   - dès que l'office donne ses dates 2027 (même identifiant, ou même titre au même endroit), c'est la version officielle qui compte ;
//   - après « jusquAu », plus rien n'est ajouté.
// Les fichiers des robots ne sont pas modifiés. Pour tout annuler : supprimer marches-2027.json.
"use strict";
const REC = require("./recurrence.js");
const NOTE = "Dates 2027 à vérifier : l'office de tourisme ne les a pas encore publiées. Les jours et heures indiqués sont ceux de 2026.";
const fq = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const cle = (e) => fq(e.title);
const pres = (a, b) => Math.abs(a.lat - b.lat) < 0.004 && Math.abs(a.lng - b.lng) < 0.006;   // moins de 500 m
const FIN = "2026-12-31";
function prolonger(items, table, aujourdhui) {
  const n = { prolonges: 0, ajoutes: 0, officiels: 0, arrete: false };
  if (!table || !Array.isArray(table.fiches)) return n;
  if (aujourdhui < FIN || aujourdhui > String(table.jusquAu || "")) { n.arrete = true; return n; }
  const par = new Map(items.map((e) => [String(e.id), e])), neufs = new Map();
  for (const e of items) if (String(e.dateFin || "") > FIN) { const k = cle(e); neufs.set(k, (neufs.get(k) || []).concat(e)); }
  for (const f of table.fiches) {
    const la = par.get(String(f.id));
    if (la && String(la.dateFin || "") !== FIN || (neufs.get(cle(f)) || []).some((e) => pres(e, f))) { n.officiels++; continue; }
    const e = la || Object.assign({}, f);
    e.dateFin = e.dateEnd = table.jusquAu; e.dates2027 = true; if (!e.jours) e.jours = f.jours;
    if (!la) { const d = REC.nextOpening(e, aujourdhui); if (!d) continue; e.date = d; items.push(e); n.ajoutes++; } else n.prolonges++;
    e.description = NOTE + (e.description ? "\n\n" + e.description : "");
  }
  return n;
}
module.exports = { prolonger, NOTE };
