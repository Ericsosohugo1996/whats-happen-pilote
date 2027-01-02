// positions-salles.js — la salle est placée au mauvais endroit par la billetterie ou par l'agenda (31 déc. 2026).
// Exemples : le Palais des Festivals de Cannes à 4 km de la Croisette ; un auditorium de Haute-Savoie rangé à Toulouse, à 447 km.
// Conséquences : distance et trajet faux, sortie montrée dans la mauvaise ville, doublons non reconnus.
// Règle : seulement les adresses de positions-salles.json, lues avec le service officiel de géocodage (Géoplateforme, IGN) : même numéro,
// même rue, même commune, même code postal. On ne corrige que si l'écart dépasse 800 m. Les offices de tourisme (DATAtourisme) ne sont
// pas touchés : leur point est souvent posé exprès, à l'entrée. Déplacée de plus de 15 km : la sortie rejoint la ville la plus proche.
// Pour annuler : retirer la ligne « positions-salles.js » de split-data.js.
"use strict";
const { adresse } = require("./positions-adresses.js");
const ECART_KM = 0.8, AUTRE_VILLE_KM = 15, LOIN_KM = 30;
function corriger(items, table, centres, km) {
  const n = { corrigees: 0, autreVille: 0 };
  for (const e of items) {
    if (e.isPlace || !e.lat || String(e.id).startsWith("dt-")) continue;
    const a = adresse(e.place), p = a && Object.hasOwn(table, a.cle) && table[a.cle]; if (!p || p[2] && !String(e.place).includes(p[2])) continue;
    const d = km(+e.lat, +e.lng, p[0], p[1]); if (!(d > ECART_KM)) continue;
    e.lat = p[0]; e.lng = p[1]; n.corrigees++;
    if (d < AUTRE_VILLE_KM) continue;
    let ville = null, m = Infinity; for (const v in centres) { const x = km(p[0], p[1], centres[v][0], centres[v][1]); if (x < m) { m = x; ville = v; } }
    if (ville && ville !== e.city) { e.city = ville; n.autreVille++; }
    if (m > LOIN_KM) e.loin = true; else delete e.loin;
  }
  return n;
}
module.exports = { corriger };
