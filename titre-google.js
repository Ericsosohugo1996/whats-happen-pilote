// titre-google.js — le titre d'une page de sortie dans Google (déc. 2026). Utilisé par sortie-pages.js.
// Constat du 27/12/2026 : la moitié des titres dépassaient 74 caractères, or Google en montre une soixantaine : la ville et la date étaient coupées.
// Règle : la ville et la date restent toujours, c'est le nom de la sortie qui est raccourci, au dernier mot entier ; « | Whazup » seulement s'il reste de la place.
// La page elle-même (h1), sa description et son adresse ne changent pas.
"use strict";
const MAX = 62, MIN = 32;   // MIN : le nom de la sortie garde au moins cette place, même si le tout dépasse un peu
const JOUR = /\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) (?=\d)/g;
// « du mercredi 3 février au vendredi 5 février » devient « du 3 au 5 février »
const date = (d) => String(d).replace(JOUR, "").replace(/^du (\S+) (\S+)( \d{4})? au (\S+) \2( \d{4})?$/, (m, a, mois, y, b, z) => (y || "") === (z || "") ? "du " + a + " au " + b + " " + mois + (z || "") : m);
function couper(t, n) {
  t = String(t).replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  let c = t.slice(0, n), m = c.replace(/\s+\S*$/, ""); if (/\s/.test(t[n - 1]) || /\s/.test(t[n])) m = c.trim();
  // ni ponctuation ni petit mot tout seul avant les points de suspension
  for (let av = ""; av !== m;) { av = m; m = m.replace(/[\s,;:.!?|/(\["«“&+–—-]+$/, "").replace(/\s+(?:le|la|les|l['’]|un|une|des?|du|d['’]|au|aux|à|a|en|et|ou|par|pour|avec|sur|dans|chez)$/i, ""); }
  return (m || c.trim()) + "…";
}
// quoi : nom de la sortie ; ville : vide si le nom la dit déjà ; quand : date en toutes lettres ; lieu : seulement pour départager deux pages au même titre
function titre({ quoi, ville, quand, lieu, entier }) {   // entier : le nom complet, quand c'est sa fin qui distingue deux pages (« pour les petits », « pour les grands »)
  const net = String(quoi).replace(/\s*(?:[-–—]\s*tourn[ée]e|\(tourn[ée]e\))\s*$/i, "").replace(/[\s,;:–—-]+$/, "") || String(quoi);
  const fin = (lieu ? " – " + couper(lieu, 28) : "") + (ville ? (lieu ? ", " : " – ") + ville : "") + ", " + date(quand);
  const t = (entier ? couper(net, 110) : couper(net, Math.max(MIN, MAX - fin.length))) + fin;
  return t.length + 9 <= MAX ? t + " | Whazup" : t;
}
module.exports = { titre, date, couper, MAX };
