// prix-reseaux.js — bibliothèques dont la page officielle écrit que TOUTES leurs animations sont gratuites (1er janv. 2027).
// Leur agenda ne remplit pas le prix, fiche par fiche. Chaque ligne de prix-reseaux.json a sa phrase et sa page officielle.
// Jamais de déduction : une bibliothèque sans cette phrase n'entre pas dans la liste (à Quimperlé, une conférence coûte 9 €).
// Seulement les sorties publiées par l'agenda du réseau lui-même, DANS une de ses bibliothèques, sans prix ni mot qui parle d'argent.
// Lignes « lien » (billetterie officielle) : la page de CETTE sortie écrit son prix ; il vaut pour toutes les séances qui ouvrent
// exactement la même page (musée des Augustins, opéra de Bordeaux, théâtre de Saint-Quentin-en-Yvelines…). Jamais pour une autre page.
// Pour annuler : supprimer prix-reseaux.json, puis lancer « Découper les données par ville ».
"use strict";
const fs = require("fs");
const { sansPrix, enVente } = require("./prix.js");
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const ARGENT = /€|\beuros?\b|\bpayante?s?\b|\btarifs?\b|\bbilletterie\b|\bparticipation (?:financiere|libre|demandee)\b|\bprix (?:d'entree|libre)\b/;
const charger = (f) => { try { const j = JSON.parse(fs.readFileSync(f || "prix-reseaux.json", "utf8")); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
// une ligne « lien » remplace aussi un champ prix sans montant : adresse de billetterie, « Événement payant »… Jamais un montant ou un « Gratuit ».
const sansMontantEcrit = (p) => sansPrix(p) || /^https?:\/\//i.test(p) || !/\d|gratuit|libre|offert/.test(fold(p));
function appliquer(items, reseaux) {
  let n = 0; const par = new Map(reseaux.filter((r) => r.agenda).map((r) => [r.agenda, { ...r, re: new RegExp(r.lieu) }]));
  const liens = new Map(reseaux.filter((r) => r.lien).map((r) => [r.lien, r]));
  if (!par.size && !liens.size) return n;
  for (const e of items) {
    if (e.isPlace) continue;
    const l = liens.get(e.billetterie) || liens.get(e.link);
    if (l && sansMontantEcrit(e.price)) { e.price = l.prix; e.priceSource = l.source; n++; continue; }
    if (!sansPrix(e.price)) continue;
    const a = /^https?:\/\/(?:www\.)?openagenda\.com\/(?:[a-z]{2}\/)?([^/]+)\/events\//.exec(e.link || ""), r = a && par.get(a[1]);
    if (!r || !r.re.test(fold(e.place)) || enVente(e.billetterie) || ARGENT.test(fold(e.title + " " + (e.description || "")))) continue;
    e.price = r.prix; e.priceSource = r.source; n++;
  }
  return n;
}
module.exports = { charger, appliquer };
