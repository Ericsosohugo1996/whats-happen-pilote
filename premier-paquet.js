// premier-paquet.js — très grande ville (Paris) : les meilleures sorties des prochains jours, dans un tout petit fichier demandé en premier (déc. 2026).
// Le petit paquet de Paris pèse 285 Ko : sur un téléphone lent, les vraies sorties n'arrivaient qu'après 8 s. Celui-ci en pèse une cinquantaine :
// ce que « À ne pas manquer » choisirait (nouveau/selection.js, même note), plus de quoi remplir les premières cartes. Le petit paquet le remplace ensuite, puis le calendrier complet.
// Écrit par split-data.js dans data/events-vite/<ville>.json, lu par data-loader.js. Fichier absent : tout se passe comme avant.
// Pour annuler : dans split-data.js, retirer la ligne « PREMIER.ecrire » (le site n'en a plus trace dans data/index.json et reprend le petit paquet).
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const JOURS = 28, PAR_GENRE = 6;
const places = (n) => n < 3 ? 45 : n < 9 ? 15 : 3;   // par jour ; les grands rendez-vous plus lointains passent parfois devant (« Toutes les dates »)

function noter(racine) {
  const w = { window: {}, CITIES: {}, Date, Math, RegExp, String, Object, Array };
  vm.runInNewContext(fs.readFileSync(path.join(racine, "nouveau", "selection.js"), "utf8"), w);
  return w.window.WzSelection.note;
}
// pour chaque jour : les mieux notées, et les premières de chaque genre et de chaque moment de la journée (on ouvre Whazup à toute heure)
function choisir(liste, jourDe, note) {
  const garde = new Set();
  for (let n = 0; n < JOURS; n++) {
    const j = jourDe(n), l = liste.filter((e) => e.date === j).map((e) => ({ e, n: note(e, "") })).filter((x) => x.n !== null).sort((a, b) => b.n - a.n), vus = {};
    l.forEach((x, i) => {
      const h = String(x.e.time || ""), moment = !h || h === "00:00" ? "?" : h < "14:00" ? "matin" : h < "18:00" ? "jour" : h < "20:30" ? "soir" : h < "22:00" ? "tard" : "nuit";
      const k = x.e.category + "|" + moment; vus[k] = (vus[k] || 0) + 1;
      if (i < places(n) || (n < 2 && vus[k] <= PAR_GENRE)) garde.add(x.e);
    });
  }
  return liste.filter((e) => garde.has(e));
}
function ecrire(racine, ville, liste, jourDe, leger) {
  const l = choisir(liste, jourDe, noter(racine)).map(leger), d = path.join(racine, "data", "events-vite"), f = path.join(d, ville + ".json"), j = JSON.stringify(l);
  if (l.length < 100) return 0;   // trop peu : on garde le chemin habituel
  fs.mkdirSync(d, { recursive: true });
  if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== j) fs.writeFileSync(f, j);
  return l.length;
}
module.exports = { choisir, noter, ecrire };
