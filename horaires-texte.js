// horaires-texte.js — horaire écrit dans la description (« de 8h à 13h ») mais absent de la fiche. Appelé par split-data.js.
// Règle : rien n'est deviné. Il faut UNE seule plage dans tout le texte et aucun mot qui la rende douteuse (vernissage, atelier, sauf,
// fermé, réservations, matin et après-midi…). Sinon la fiche garde « horaire à vérifier avec l'organisateur ».
// Pour annuler : retirer la ligne « horaires-texte.js » de split-data.js.
"use strict";
const HEURE = "([01]?\\d|2[0-4])\\s?(?:h|:|heures?)\\s?([0-5]\\d)?(?!\\d)";
const TOUTES = new RegExp("\\b" + HEURE, "gi");
const PLAGE = new RegExp("\\b" + HEURE + "\\s*(?:à|a|-|–|/|jusqu['’]à)\\s*" + HEURE, "i");
const DOUTE = /vernissage|inaugura|visites? guid|atelier|chorale|concert|spectacle|d[ée]part|rendez-vous|\brdv\b|p[èe]re no[ëe]l|s[ée]ance|nocturne|sauf|ferm[ée]|vacances|\bt[ée]l|r[ée]serv|permanence|conf[ée]rence|dur[ée]e|matin et|apr[èe]s-midi et|puis|projection|d[ée]dicace|\bmidi\b|appel/i;
function lireHoraire(texte) {
  const t = String(texte || "").replace(/\s+/g, " ");
  if ((t.match(TOUTES) || []).length !== 2 || DOUTE.test(t)) return null;
  const m = PLAGE.exec(t);
  if (!m) return null;
  const a = +m[1] * 60 + +(m[2] || 0), b = +m[3] * 60 + +(m[4] || 0);
  if (a < 6 * 60 || b - a < 60 || b > 24 * 60) return null;
  const hh = (h, mn) => String(+h % 24).padStart(2, "0") + ":" + (mn || "00");
  return { debut: hh(m[1], m[2]), fin: hh(m[3], m[4]) };
}
function completerHoraires(items) {
  let n = 0;
  for (const ev of items) {
    if (ev.isPlace || (ev.time && ev.time !== "00:00") || (ev.horaires && ev.horaires.debut)) continue;
    const h = lireHoraire(ev.description);
    if (!h) continue;
    ev.horaires = h; ev.time = h.debut; n++;
  }
  return n;
}
module.exports = { lireHoraire, completerHoraires };
