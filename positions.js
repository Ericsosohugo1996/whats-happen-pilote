// positions.js — sorties OpenAgenda dont la position est arrondie à l'unité (43, 7) : elles étaient rangées dans la mauvaise ville.
// Exemple du 30/12/2026 : le « Corso des fruits d'or » de Menton était montré à Ramatuelle, à 80 km de là.
// Quand latitude et longitude sont toutes deux entières, on ne s'y fie pas : la position vient de l'adresse écrite
// (table ADRESSES, vérifiée une à une avec la Base Adresse Nationale), sinon du centre de la commune (code postal + nom, communes.json).
// La ville de rattachement est ensuite la plus proche. À plus de 30 km de toutes nos villes : « loin », comme dans tourisme-loin.js.
// Commune introuvable : la fiche est laissée telle quelle. Les données des robots ne sont pas modifiées.
// Pour annuler : retirer la ligne « positions.js » de split-data.js.
"use strict";
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const ADRESSES = {
  "2 avenue felix faure 06500 menton": [43.773356, 7.499577],
  "promenade du soleil 06500 menton": [43.772297, 7.498339],
  "19 rue de vaugirard 75006 paris": [48.848891, 2.334074],
  "84 rue de trevise 59000 lille": [50.622312, 3.077058],
  "41 quai du leon 29600 morlaix": [48.583737, -3.834664],
};
const entiere = (e) => [e.lat, e.lng].every((x) => x !== "" && x != null && Number.isInteger(+x));
function position(place, communes) {
  const p = plat(place);
  for (const a in ADRESSES) if (p.endsWith(a)) return ADRESSES[a];
  const m = /\b(\d{2})\d{3} (.+)$/.exec(p); if (!m) return null;
  const nom = m[2].replace(/ (cedex|france)\b.*$/, "").replace(/ \d+$/, ""), c = communes.filter((x) => x[1] === m[1] && plat(x[0]) === nom);
  return c.length === 1 ? [c[0][2], c[0][3]] : null;
}
function corriger(items, communes, centres, km) {
  const n = { arrondies: 0, corrigees: 0, loin: 0 };
  for (const e of items) {
    if (!entiere(e)) continue;
    n.arrondies++;
    const p = position(e.place, communes); if (!p) continue;
    let ville = null, d = Infinity;
    for (const v in centres) { const x = km(p[0], p[1], centres[v][0], centres[v][1]); if (x < d) { d = x; ville = v; } }
    if (!ville) continue;
    e.lat = p[0]; e.lng = p[1]; e.city = ville; n.corrigees++;
    if (d > 30) { e.loin = true; n.loin++; }
  }
  return n;
}
module.exports = { corriger, position };
