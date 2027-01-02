// photos-mortes.js — un site d'images qui a fermé ne laisse plus de fiche avec une photo cassée (déc. 2026).
// Constat du 24/12/2026 : cdt66.tourinsoft.com (office de tourisme, autour de Perpignan) répond « 404, introuvable » pour toutes ses images.
// Rien n'est supposé : à chaque passage, on demande jusqu'à 5 images du site surveillé. C'est seulement si aucune ne s'affiche (404, ou pas de réponse) qu'on oublie
// ses photos ; les étapes suivantes (photo de la salle, de la commune…) prennent le relais. Si le site revient, ses photos reviennent seules.
// Panne de réseau, lenteur, autre réponse : on ne touche à rien. Le 31/12/2026, une image sur deux répondait 404 et l'autre ne répondait pas du tout :
// selon les passages, plus de 200 fiches reprenaient leur photo cassée. Deux 404 au moins, et aucune image qui répond autre chose, suffisent maintenant. Pour annuler : retirer la ligne « photos-mortes.js » de split-data.js.
"use strict";
const { execFileSync } = require("child_process");
const SITES = ["cdt66.tourinsoft.com"], ESSAIS = 5;
const vus = new Map();   // une seule vérification par site et par passage du robot

function reponse(u) {
  try { return execFileSync("curl", ["-s", "-I", "-m", "10", "-o", "/dev/null", "-w", "%{http_code}", "--", u], { encoding: "utf8", timeout: 15000 }).trim(); } catch (e) { return ""; }
}
function oublierPhotosMortes(items, demander) {
  const memo = demander ? new Map() : vus; demander = demander || reponse;
  let n = 0;
  for (const site of SITES) {
    const l = items.filter((e) => typeof e.photo === "string" && e.photo.startsWith("https://" + site + "/"));
    if (!memo.has(site)) {
      const adresses = [...new Set(l.map((e) => e.photo))];
      if (adresses.length < 3) continue;   // trop peu d'images pour conclure que c'est le site entier
      const pas = Math.max(1, Math.floor(adresses.length / ESSAIS));
      const rep = adresses.filter((u, i) => i % pas === 0).slice(0, ESSAIS).map((u) => demander(u));
      memo.set(site, rep.filter((r) => r === "404").length >= 2 && rep.every((r) => r === "404" || r === "000" || r === ""));
    }
    if (!memo.get(site)) continue;
    for (const e of l) { delete e.photo; delete e.photoCredit; delete e.photoDt; n++; }
  }
  return n;
}
module.exports = { oublierPhotosMortes };
