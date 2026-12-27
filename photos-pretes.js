// photos-pretes.js — un seul petit fichier de photos par ville, au lieu de cinq listes (déc. 2026).
// Avant d'afficher les sorties d'une ville, l'accueil attendait type-photos.json, photos-lieux-plus.json (toute la France), data/photos-verifiees/<ville>.json,
// photos-controlees/<ville>.json et photos-communes/<ville>.json : 76 Ko pour Lyon, plus lourd que les sorties elles-mêmes, et surtout pour des photos d'ailleurs ou refusées.
// Ici, même contenu utile et mêmes règles, réduit à ce qui sert à cette ville : data/photos-pretes/<ville>.json
//   v : photos vérifiées par le robot ET contrôlées à l'œil ; c : photos des communes ; b : bars ; s : salles ; g : à quel groupe appartient chaque photo d'illustration utilisée.
// Fabriqué à la fin de split-data.js, à partir des mêmes listes, qui restent les seules à modifier. Lu par photo-verifiee.js et photo-du-lieu.js.
// Fichier absent : les deux scripts reprennent les cinq listes, comme avant. Pour annuler : retirer la ligne « photos-pretes.js » de split-data.js et supprimer data/photos-pretes.
"use strict";
const fs = require("fs"), path = require("path");
const CHAMPS = ["u", "page", "auteur", "licence", "titre", "lat", "lng"];
const lire = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } };

function paquet(ville, l) {
  const v = {}, items = (l.verifiees && l.verifiees.items) || {}, ok = (l.controlees && l.controlees.valide) || {};
  for (const id of Object.keys(items)) {
    const x = items[id]; if (!x || !x.u || !x.file || ok[id] !== x.file) continue;
    const o = {}; for (const k of CHAMPS) if (x[k] !== undefined && x[k] !== "") o[k] = x[k];
    // la source du crédit seulement (Mapillary, DATAtourisme, Région Île-de-France ; sinon Wikimedia Commons)
    const h = /mapillary/i.test(x.how || "") ? "mapillary" : /datatourisme/i.test(x.how || "") ? "datatourisme" : ""; if (h) o.how = h;
    if (/^idf:/.test(x.file)) o.file = "idf:";
    v[id] = o;
  }
  const g = {}; for (const u of l.utilisees) { const k = l.groupes.get(u); if (k) (g[k] = g[k] || []).push(u); }
  for (const k of Object.keys(g)) g[k].sort();
  const p = l.plus || {};
  return { v, c: l.communes || {}, b: (p.bars && p.bars[ville]) || {}, s: (p.salles && p.salles[ville]) || [], g };
}

function fabriquer(racine) {
  const d = (...x) => path.join(racine, ...x), sortie = d("data", "photos-pretes"), groupes = new Map(), plus = lire(d("photos-lieux-plus.json")), t = lire(d("type-photos.json"));
  if (!plus || !t) return { villes: 0, change: 0 };   // une liste illisible : on ne touche à rien
  for (const k of Object.keys(t)) if (Array.isArray(t[k])) for (const x of t[k]) if (x && x.u) groupes.set(x.u, k);
  const villes = new Set(); for (const k of ["events", "places", "bars", "lieux-essentiels", "photos-verifiees"]) if (fs.existsSync(d("data", k))) for (const f of fs.readdirSync(d("data", k))) if (/^[a-z0-9-]+\.json$/.test(f)) villes.add(f.slice(0, -5));
  let change = 0; fs.mkdirSync(sortie, { recursive: true });
  for (const v of villes) {
    const utilisees = new Set();
    for (const k of ["events", "places", "bars", "lieux-essentiels"]) for (const e of [].concat(lire(d("data", k, v + ".json")) || [])) if (e && groupes.has(e.photo)) utilisees.add(e.photo);
    const j = JSON.stringify(paquet(v, { verifiees: lire(d("data", "photos-verifiees", v + ".json")), controlees: lire(d("photos-controlees", v + ".json")), communes: lire(d("photos-communes", v + ".json")), plus, groupes, utilisees })), f = path.join(sortie, v + ".json");
    if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== j) { fs.writeFileSync(f, j); change++; }
  }
  for (const f of fs.readdirSync(sortie)) if (!villes.has(f.slice(0, -5))) { fs.unlinkSync(path.join(sortie, f)); change++; }
  return { villes: villes.size, change };
}
module.exports = { fabriquer, paquet };
if (require.main === module) console.log("photos prêtes :", JSON.stringify(fabriquer(__dirname)));
