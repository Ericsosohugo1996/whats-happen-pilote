// prix-textes.js — troisième lecture des prix écrits dans le texte, seulement si prix.js n'a rien trouvé (30 déc. 2026). Appelé par split-data.js.
// Règle : rien n'est deviné. Chaque montant du texte doit être un prix d'entrée reconnu ; un seul montant douteux (lot, adhésion, supplément,
// acompte, manège…) et la fiche garde « Prix à vérifier avec l'organisateur ». Idem pour « gratuit » : jamais si une condition suit.
// Pour annuler : retirer la ligne « prix-textes.js » de split-data.js.
"use strict";
const { sansPrix, enVente } = require("./prix.js");
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’`]/g, "'").replace(/[^\S\n]+/g, " ");
const MONTANT = /(\d{1,3})(?:[.,](\d{1,2}))? ?(?:€|euros?\b)/g;
const euros = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",")) + " €";
// textes où un montant ou un « gratuit » parle souvent d'autre chose
const JAMAIS = /\b(lotos?|quines?|bingo|tombola|gagner|bons? d'achat|adhesion|cotisation|abonnement|supplement|en plus\b|acompte|caution|reverses?|carnet|manege|location|valeur|remise|au lieu de|formules?|options?|exposants?|stand|emplacement|annee|trimestre|avec le pass)\b(?!s? d'ouverture)|\/ ?h(?:eure)?\b/;
const QUI = "(?:adultes?|adherents?|non[- ]adherents?|enfants?|jeunes?|tarif(?: plein| reduit| unique| normal)?|plein(?: tarif)?|reduit|menu adulte|menu enfant|menu)";
const AVANT = new RegExp("\\b" + QUI + "(?: \\([^)]{0,25}\\))? ?:? ?(?:a )?$");
const APRES = /^ ?(?:(?:\/|par) ?(?:pers(?:onnes?)?\b|parsonne|adultes?\b|enfants?\b|participante?s?\b|equipes?\b|ateliers?\b|seances?\b|familles?\b)|la seance\b|pers(?:onnes?|\.)|adultes?\b|(?:pour les )?(?:enfants?|jeunes|non[- ]adherents?|adherents?|\d{1,2} ?[-a] ?\d{1,2} ans)\b|\((?:adherents?|reduit|droit de bouchon)|tarif (?:plein|reduit|unique))/;
function montant(t, titre) {
  if (JAMAIS.test(t)) return "";
  const l = [...t.matchAll(MONTANT)].map((m) => ({ v: parseFloat(m[1] + "." + (m[2] || "0")), i: m.index, fin: m.index + m[0].length })); if (!l.length || l.length > 6) return "";
  // « 4,50 € à 7 € », « 45 € / 40 € » : le second montant est de la même nature que le premier
  const lie = (a, b) => /^ ?(?:a|\/|-|–|ou|et) ?$/.test(t.slice(a.fin, b.i));
  const sur = l.map((x) => AVANT.test(t.slice(Math.max(0, x.i - 45), x.i)) || APRES.test(t.slice(x.fin, x.fin + 30)));
  for (let k = 0; k < l.length; k++) { if (k && lie(l[k - 1], l[k]) && (sur[k] || sur[k - 1])) sur[k] = sur[k - 1] = true; }
  if (!sur.every(Boolean) || l.some((x) => x.v <= 0 || x.v > 250 || /(?:\+|moins de|jusqu'a|plus de|dont) ?$/.test(t.slice(Math.max(0, x.i - 10), x.i)))) return "";
  if (/\b(menu|repas)\b/.test(t) && !/repas|menu|reveillon|sylvestre|diner|dejeuner|restaurant|nouvel an/.test(titre)) return "";
  if (/^ ?:? ?pour les (?:adherents|moins)/.test(t.slice(l[0].fin, l[0].fin + 30))) return "";
  // le menu ou la place d'un enfant n'est pas le prix de la sortie quand celui de l'adulte est écrit
  const enfant = (x) => /\benfants?(?: \([^)]{0,25}\))? ?[:(]? ?(?:a )?$/.test(t.slice(Math.max(0, x.i - 45), x.i)) || /^ ?(?:(?:\/|par|pour les) ?)?(?:enfants?|jeunes|\d{1,2} ?[-a] ?\d{1,2} ans)\b/.test(t.slice(x.fin, x.fin + 25));
  const grands = l.filter((x) => !enfant(x)); if (grands.length) l.splice(0, l.length, ...grands);
  const min = Math.min(...l.map((x) => x.v)), max = Math.max(...l.map((x) => x.v));
  return (min === max && !/\b(a partir de|des) ?$/.test(t.slice(Math.max(0, l[0].i - 14), l[0].i)) ? "" : "Dès ") + euros(min);
}
const AUTRE = /gratuit(?:e|es|s|ement)? (?:pour (?!tou)|aux|jusqu|avant|des|- ?\d|de moins|sous|le |la |les |avec|un |une |d'essai|a retirer|obligatoire|integre)|gratuit(?:e|es|s)? ?:|\b(?:parking|navettes?|bus|degustations?|application|livret|boissons?|cafe|vin|gouter|premier(?:e)? (?:cours|seance|soiree)[^.]{0,30}|cours d'essai|seance|animations?|activites|ateliers|reservation|inscriptions?|jeu bonus|expertise|estimations?|concours)[^.!?\n]{0,14} gratuit|\bpayant|\bbillet|\btarif|\bpas gratuit|\bnon gratuit|\bchapeau\b|gratuite de/;
const OUI = /(?:^|[.!?\n>] ?)gratuite?(?= ?(?:$|[.!?\n]|-->|et pour toute|tous les jours|reservation|sur inscription|inscription conseillee|par le service|visite des lieux))|(?<!mega )\b(?:spectacle|concert|atelier|visite|exposition|randonnee|sortie|conference|demonstration|bal et concert)(?: [a-z']+){0,3} gratuite?\b|\bentierement gratuite?\b|\bgratuite?s? et ouverte?s? a tous\b|\bouverte?s? a tous et gratuite?s?\b/;
function gratuit(t) { return !/€|\beuros?\b/.test(t) && !AUTRE.test(t) && OUI.test(t) ? "Gratuit" : ""; }
function lire(ev) {
  const texte = String(ev.description || "").replace(/source : [^\n]*$/i, "").replace(/<[^>]*>/g, " "), titre = fold(ev.title), t = titre + "\n" + fold(texte);
  return montant(t, titre) || (enVente(ev.link) || enVente(ev.billetterie) ? "" : gratuit(t));
}
function completer(items) {
  const n = { prix: 0, gratuits: 0 };
  for (const e of items) { if (e.isPlace || !sansPrix(e.price)) continue; const p = lire(e); if (!p) continue; e.price = p; e.priceSource = "description"; n[p === "Gratuit" ? "gratuits" : "prix"]++; }
  return n;
}
module.exports = { lire, completer };
