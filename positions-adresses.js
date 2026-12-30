// positions-adresses.js — l'adresse est écrite, mais la source donne à tout le monde le même point « centre-ville » (30 déc. 2026).
// Exemple : à Nancy, le musée, le conservatoire et une médiathèque de quartier étaient tous au même endroit ; « à 5 min à pied » et le trajet étaient faux.
// Règle : on ne corrige que les points partagés par au moins 3 rues différentes, et seulement quand l'adresse écrite est dans
// positions-adresses.json, table remplie avec le service officiel de géocodage (Géoplateforme, IGN) : même rue, même commune, bon score.
// Une adresse absente de la table ne change rien. Les données des robots ne sont pas modifiées.
// Pour annuler : retirer la ligne « positions-adresses.js » de split-data.js.
"use strict";
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const VOIE = "(?:rue|avenue|av|boulevard|bd|place|quai|route|chemin|impasse|cours|allees?|square|esplanade|passage|faubourg|promenade|parvis)";
const RUE = new RegExp("(?:\\b(\\d{1,4})\\s*(bis|ter)?,?\\s+)?\\b(" + VOIE + "\\b[^,|(]{3,60})", "i");
const UTILE = (s) => plat(s).split(" ").filter((x) => x.length > 2 && !/^(des|les|sur|aux|bis|ter)$/.test(x) && !/^\d+$/.test(x) && !new RegExp("^" + VOIE + "$").test(x));
// « 325 avenue Pinchard, Nancy » : ce qu'on demande au service ; null si ni rue ni commune
function adresse(place) {
  const parts = String(place || "").replace(/\s+/g, " ").split(/\s*,\s*/).filter((x) => x && !/^france$/i.test(x)); if (parts.length < 2) return null;
  const brut = parts.pop().replace(/\s+france$/i, "").replace(/\s+cedex.*$/i, "").trim(), avant = parts.join(", ").normalize("NFC"), m = RUE.exec(avant.replace(/(\d)(bis|ter)\b/i, "$1 $2"));
  if (!m || !brut || /\d{1,4}\s*(rue|avenue)/i.test(brut)) return null;
  const mots = m[3].replace(/\s+(?:-|–)\s+.*$/, "").trim().split(" "), num = [m[1], m[2]].filter(Boolean).join(" "), texte = (num ? num + " " : "") + mots.join(" ") + ", " + brut;
  // DATAtourisme colle la salle derrière la rue (« 34 rue Sainte-Catherine Muséum-Aquarium de Nancy ») : on essaie des noms de rue de plus en plus courts
  const essais = []; for (let i = Math.min(mots.length, 7); i >= 2; i--) if (UTILE(mots.slice(1, i).join(" ")).length) essais.push({ rue: mots.slice(0, i).join(" "), q: (num ? num + " " : "") + mots.slice(0, i).join(" ") + ", " + brut });
  return essais.length ? { texte, essais, cle: plat(texte) } : null;
}
const memeCommune = (texte, ville) => { const c = plat(texte.split(",").pop()).replace(/\b\d{5}\b/g, "").trim(), v = plat(ville); return !!v && (c === v || c.startsWith(v + " ") || v.startsWith(c + " ") && c.length > 3); };
// tous les mots du nom de rue trouvé sont écrits dans l'adresse, et l'inverse
const memeRue = (rue, nom) => { const t = UTILE(rue), n = UTILE(nom); return n.length > 0 && n.every((x) => t.includes(x)) && t.every((x) => n.includes(x)); };
const point = (e) => e.lat + "," + e.lng;
function pointsPartages(items) {
  const rues = new Map();
  for (const e of items) { if (e.isPlace || !e.lat) continue; const a = adresse(e.place); if (!a) continue; const k = point(e); if (!rues.has(k)) rues.set(k, new Set()); rues.get(k).add(a.cle.replace(/^\d+ (?:bis |ter )?/, "").split(" ").slice(0, 3).join(" ")); }
  return new Set([...rues].filter(([, s]) => s.size >= 3).map(([k]) => k));
}
function corriger(items, table) {
  const pts = pointsPartages(items); let n = 0;
  for (const e of items) {
    if (e.isPlace || !pts.has(point(e))) continue;
    const a = adresse(e.place), p = a && table[a.cle]; if (!p) continue;
    e.lat = p[0]; e.lng = p[1]; n++;
  }
  return { points: pts.size, corrigees: n };
}
module.exports = { adresse, memeCommune, memeRue, pointsPartages, corriger };
