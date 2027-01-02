// commune-fiche.js — la vraie commune d'une sortie dans le titre et le résumé de sa page (janv. 2027). Utilisé par sortie-pages.js, préparé par city-pages.js.
// Avant : une sortie était dite « – Strasbourg » dès que Strasbourg était la ville du site la plus proche, même pour un marché de Molsheim, à 19 km (13 000 pages sur 30 700).
// Règle : la commune écrite dans l'adresse, si la position la confirme (carnaval.js, commune). Une ville de 100 000 habitants ou plus, à 12 km au plus, est rappelée entre parenthèses quand il reste de la place.
// Commune inconnue : la ville du site à 12 km au plus, « près de … » au-delà. Rien n'est deviné, et l'adresse de la page ne change pas.
// Pour annuler : dans city-pages.js, ne plus donner communeDe à sortiePages.build.
"use strict";
const fs = require("fs"), path = require("path");
const { commune } = require("./carnaval.js"), A = require("./a-ville.js");
const PRES = 12, GRANDE = 1e5;   // km ; habitants
function creer({ byName, nameKey, km, coords, cities, habitants }) {
  const hab = habitants || lire(nameKey);
  const mot = (s) => " " + nameKey(s).replace(/\bste?s?\b/g, (m) => (/^ste/.test(m) ? "sainte" : "saint")).replace(/^(le|la|les|l) /, "") + " ";
  // rend { nom, grande, dit } : commune à écrire, grande ville toute proche (ou ""), et si le titre la nomme déjà
  return (e, key, titre) => {
    const ville = cities[key], c = commune(e, { byName, nameKey, km, coords, cities }), v = coords[key], d = v && e.lat && e.lng ? km(v[0], v[1], +e.lat, +e.lng) : 0, t = mot(titre);
    const nom = c ? (nameKey(c[0]) === nameKey(ville) ? ville : c[0]) : d > PRES ? "près " + A.de(ville) : ville;
    const grande = c && nom !== ville && d <= PRES && hab(ville, "") >= GRANDE && hab(ville, "") > 2 * hab(c[0], c[1]) ? ville : "";
    return { nom, grande, sure: !!c, dit: t.includes(mot(c ? c[0] : ville)) || !!grande && t.includes(mot(ville)) };
  };
}
// habitants des communes (communes-recherche.json) : « nom|département », ou la plus grande du même nom
function lire(nameKey) {
  const m = new Map();
  try { for (const c of JSON.parse(fs.readFileSync(path.join(__dirname, "communes-recherche.json"), "utf8"))) { const k = nameKey(c[0]); m.set(k + "|" + c[1], c[4]); m.set(k, Math.max(m.get(k) || 0, c[4])); } } catch (e) {}
  return (nom, dept) => { for (const k of [nameKey(nom), nameKey(nom).replace(/^(le|la|les|l) /, "")]) { const n = m.get(k + (dept ? "|" + dept : "")); if (n) return n; } return 0; };
}
module.exports = { creer, PRES };
