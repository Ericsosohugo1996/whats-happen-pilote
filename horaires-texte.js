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
// SORTIE D'UN SEUL JOUR : l'heure de début, quand le texte ne laisse qu'une lecture possible. Deux cas seulement :
//  1. l'heure est écrite juste après la date de la sortie (« samedi 9 janvier 2027 à 17h ») ;
//  2. le texte entier ne contient qu'une heure (ou une plage), annoncée par « à », « dès », « de »… et sans mot qui la rend douteuse.
// Un texte qui cite un autre jour, une durée (« 1h40 », « durée : 2h »), un accueil ou un départ ne donne rien.
const MOIS = ["janvier", "f[ée]vrier", "mars", "avril", "mai", "juin", "juillet", "ao[uû]t", "septembre", "octobre", "novembre", "d[ée]cembre"];
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const FLOU = /vernissage|inaugura|d[ée]part|accueil|derni[èe]r|ouverture|portes|rendez-vous|\brdv\b|s[ée]ances?\b|sauf|ferm[ée]|annul|report|jusqu['’]?[àa]|avant\b|dur[ée]e|pendant|permanence|\bpuis\b|ensuite|retrait|inscription[^.]{0,40}\d\s?h|t[ée]l[^.]{0,40}\d\s?h|appel|cr[ée]neau|chaque heure|toutes les heures|\bmidi\b|minuit|tomb[ée]e de la nuit|24\s?h/i;
function lireDebut(titre, texte, date) {
  const t = (String(titre || "") + " . " + String(texte || "")).replace(/<[^>]*>/g, " ").replace(/\s+/g, " "), d = new Date(date + "T12:00:00Z");
  if (!/^\d{4}-\d\d-\d\d$/.test(date || "") || isNaN(d)) return null;
  const bon = (h, mn) => +h >= 7 && +h < 24 ? String(+h).padStart(2, "0") + ":" + (mn || "00") : null;
  const jour = "0?" + d.getUTCDate() + "(?:er)?\\s+" + MOIS[d.getUTCMonth()] + "(?:\\s+" + d.getUTCFullYear() + ")?";
  if (/annul|report[ée]/i.test(t)) return null;
  // 1. collée à la date
  const vues = [...t.matchAll(new RegExp("([^.]{0,30})\\b" + jour + "\\s*(?:,|:|-|–|\\|)?\\s*(?:à partir de |à |dès |de )?" + HEURE, "gi"))].filter((m) => !/jusqu|avant|inscri|r[ée]serv|vernis|inaug|d[ée]part/i.test(m[1]));
  if (vues.some((m) => JOURS.some((j, i) => i !== d.getUTCDay() && new RegExp("\\b" + j + "\\s*(?:le\\s*)?$", "i").test(m[1])))) return null;   // « vendredi 30 décembre » un mercredi : la date elle-même est douteuse
  if (vues.some((m) => new RegExp("^\\s*(?:et|ou|,|/|puis)\\s*(?:à |de )?" + HEURE, "i").test(t.slice(m.index + m[0].length)))) return null;   // deux séances
  if (vues.length) { const l = new Set(vues.map((m) => bon(m[2], m[3]))); return l.size === 1 ? [...l][0] : null; }
  // 2. seule heure du texte
  if (FLOU.test(t)) return null;
  const jours = JOURS.filter((j) => new RegExp("\\b" + j + "s?\\b", "i").test(t));
  if (jours.length && !(jours.length === 1 && jours[0] === JOURS[d.getUTCDay()])) return null;
  const dates = t.match(new RegExp("\\b\\d{1,2}(?:er)?\\s+(?:" + MOIS.join("|") + ")\\b", "gi")) || [];
  if (dates.some((x) => !new RegExp("^" + jour, "i").test(x))) return null;
  if (/\b\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?\b/.test(t.replace(/\b\d{2}(?:[ .]\d{2}){4}\b/g, ""))) return null;
  const n = (t.match(TOUTES) || []).length, p = PLAGE.exec(t);
  if (n === 2 && p && +p[3] > +p[1]) return bon(p[1], p[2]);
  // « à 17h », « dès 14h », « à partir de 19 h 30 », ou une phrase qui commence par l'heure (« 18h Requiem de Mozart ») ; pas « à 1h de route »
  const u = n === 1 && new RegExp("(?:(?:^|[\\s,(])(?:à|a|dès|à partir de|a partir de)\\s+|\\.\\s)" + HEURE + "(?!\\s*(?:de|d['’]|en)\\s*(?:route|marche|voiture|train|spectacle|jeu|cours|visite|concert|show|paris))", "i").exec(t);
  return u ? bon(u[1], u[2]) : null;
}
function completerHoraires(items) {
  let n = 0;
  for (const ev of items) {
    if (ev.isPlace || (ev.time && ev.time !== "00:00") || (ev.horaires && ev.horaires.debut)) continue;
    const h = lireHoraire(ev.description);
    const fin = ev.dateFin || ev.dateEnd;
    if (!h && !(fin && fin !== (ev.dateDebut || ev.date)) && !ev.periodes) { const deb = lireDebut(ev.title, ev.description, ev.date); if (deb) { ev.time = deb; n++; } }
    if (!h) continue;
    ev.horaires = h; ev.time = h.debut; n++;
  }
  return n;
}
module.exports = { lireHoraire, lireDebut, completerHoraires };
