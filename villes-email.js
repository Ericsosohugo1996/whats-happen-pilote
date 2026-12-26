// villes-email.js — « Ton week-end » : prévenir, au moment de l'inscription, dans les villes trop peu fournies (déc. 2026). Utilisé par city-pages.js et sortie-pages.js.
// L'email du jeudi ne part pas quand il y a moins de 2 sorties, même autour (weekend-email.js). Le visiteur l'apprend avant de donner son adresse,
// et on lui propose la page de la ville la plus proche qui a de quoi remplir l'email. Le formulaire (inscription-ville.js) ne change pas.
// Calcul refait chaque nuit, sur ce week-end et le suivant. Pour annuler : « inscrire » de city-pages.js redevient sortiePages.inscription.
"use strict";
const { fabriquer, villes } = require("./weekend-email.js");
const MAX_KM = 120, pauvres = new Map();
const km = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) * r / 2), y = (b.lat - a.lat) * r; return 6371 * Math.sqrt(x * x + y * y); };
async function preparer(today) {
  pauvres.clear();
  const V = villes(), vides = new Set();
  for (const v of Object.keys(V)) for (const j of [0, 7]) { const d = new Date(today + "T12:00:00"); d.setDate(d.getDate() + j); if (!(await fabriquer(v, d))) { vides.add(v); break; } }
  for (const v of vides) {
    const p = Object.keys(V).filter((x) => !vides.has(x)).map((x) => ({ cle: x, nom: V[x].nom, km: Math.round(km(V[v], V[x])) })).sort((a, b) => a.km - b.km)[0];
    pauvres.set(v, p && p.km <= MAX_KM ? p : null);
  }
  return pauvres.size;
}
// phrase à placer sous le formulaire, ou ""
function mot(cle, nom, esc, adresse) {
  if (!pauvres.has(cle)) return "";
  const p = pauvres.get(cle), u = p && adresse(p.cle), a = (n) => (/^Le /.test(n) ? "au " + n.slice(3) : "à " + n);
  return "<p class=\"email-peu\">En ce moment, il y a peu de sorties " + esc(a(nom)) + " : certaines semaines, tu ne recevras pas d’email." + (u ? " Tu peux aussi choisir <a href=\"" + esc(u) + "\">" + esc(p.nom) + "</a>, à " + p.km + "\u00a0km." : "") + "</p>\n";
}
module.exports = { preparer, mot };
