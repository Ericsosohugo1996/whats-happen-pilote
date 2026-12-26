// Fiabilité des sorties, appliquée par split-data.js à toutes les sources, juste avant la publication.
// Les fichiers des robots ne sont pas modifiés et aucun identifiant ne change.
//  1) outre-mer : date et heure du lieu (voir fuseaux.js)
//  2) ce qui n'est pas une sortie est retiré : don du sang, permanences, groupes de parole, recrutement, visio, visites pour les classes, sorties annulées, fiches d'essai
//  3) options de billetterie retirées : parking, navettes, abonnements ; « Package… » seulement si le concert est déjà là
//  4) billets datés d'un parc (une fiche par jour) : une seule carte, avec toutes ses dates
//  5) ateliers, stages et cours : dans « Autres sorties » (ou « Famille » pour les enfants), plus dans Spectacles / Musique / Soirée
//  6) « 00:00 » du fichier du tourisme : heure inconnue, on n'affiche rien
// Pour annuler : retirer la ligne « fiabiliser » de split-data.js.
"use strict";
const REC = require("./recurrence.js");
const { fuseauVille, parisVersLocal } = require("./fuseaux.js");
const PAS_UNE_SORTIE = new RegExp([
  "\\bdons? (de|du) sang\\b", "\\bgroupes? de parole\\b", "\\bjob dating\\b", "^recrutement\\b", "\\bfrance ?(services|travail)\\b",
  "\\bpermanences? (d |de |du |sur |numerique|juridique|ecrivain|ecoute|mercredi|france)", "^permanences?$", "\\baide aux devoirs\\b", "\\bsoutien scolaire\\b", "\\becrivains? publics?$",
  "\\bassemblee generale\\b", "\\bconseil municipal\\b", "\\breunion publique\\b", "\\bprofil de competences\\b", "\\bimage pro\\b", "\\bdepistage\\b",
  "\\bappel a (candidatures?|projets?|benevoles?)\\b", "^conference en ligne\\b", "\\bwebinaires?\\b", "\\ben visio(conference)?\\b", "\\bexposition virtuelle\\b",
  "\\bouverture des inscriptions\\b", "^inscriptions? au\\b", "^tests? (fma|vit|expo|exposition|event|evenement)", "\\bservices en ligne\\b", "\\bdemarches en ligne\\b", "\\bannonce en ligne\\b", "\\badministratif en ligne\\b", "\\binterruption du service\\b",
  // relevé du 26/12/2026 : ce que l'organisateur réserve aux classes, ou qui relève d'une démarche
  "\\b(visites?|ateliers?|seances?|representations?) scolaires?\\b", "\\bpour les scolaires\\b", "\\bcollectes? de sang\\b", "\\bmercredi du maire\\b", "^permanan?ces? (litiges|acces|le 4 infos|mutuale|secours)", "\\bpermanence mediatheque\\b", "^permanance ",
  "^accueil (ecoute|informations)\\b", "\\baide (numerique|informatique)\\b", "^groupes? de soutien\\b", "^reunions? (generale|preparatoire|de lancement|futurs peres)\\b", "\\bbudget participatif\\b", "^inscriptions? pour (le|la|un) voyage\\b", "^visio ",
  "^appel a (films?|participation|lecteurs?|collecte)\\b", "\\bs informer sur les modes d accueil\\b", "^formations? (aux premiers secours|secourisme)\\b", "^(fermeture de|collecte de sapins)\\b", "\\bpoints paris emploi\\b", "^forum (de l )?emploi\\b",
].join("|"));
// relevé du 26/12/2026 : articles, guides et calendriers, affichés chaque jour comme s'il y avait une sortie ce jour-là ; centres de loisirs
const ARTICLE = /^que faire a \w+ quand on (aime|est)\b|^ou faire du (foot|football|sport)\b|\ble calendrier (complet|des matchs|20\d\d)\b|\ble calendrier \d{4} \d{4} des matchs\b|^calendrier (des messes|vacances)\b|\btout le programme$|^toutes les expositions\b|^ces creches\b|\ble programme des activites du week end$|^guide des festivals\b/;
// une salle, pas une sortie : « du 15/06/2020 au 15/06/2030 » (même jour, neuf ans ou plus). Attrape aussi une année de fin mal tapée (2202).
const unLieu = (e) => { const a = String(e.dateDebut || ""), b = String(e.dateFin || e.dateEnd || ""); return e.category !== "Marché" && a.length === 10 && b.length === 10 && a.slice(5) === b.slice(5) && b.slice(0, 4) - a.slice(0, 4) >= 9; };
const ANNULE = /^\s*[[(*!-]*\s*annul[ée]e?s?\s*[\])*!:–-]|[[(–-]\s*annul[ée]e?s?\s*[\])!]*\s*$/i;   // « [ANNULÉ] … », « … - annulé » : l'organisateur le dit lui-même
// réservé aux groupes constitués (scolaires, autocars) : un visiteur seul ne peut pas y aller. « Rando de groupe », « visite en groupe » restent.
const POUR_GROUPES = /\(groupes?\)|\b(visites?|ateliers?)\b.*\bpour les groupes\b|\bvisite de groupe\b/i;
// lieux : « Musée Fenaille (groupes) » est la fiche des visites de groupe d'un vrai musée. On retire la mention ; la fiche seulement si le musée a déjà la sienne,
// si c'est une visite guidée réservée aux groupes, ou un gîte.
function lieuxGroupes(items, fq) {
  const nom = (e) => fq(String(e.title).replace(/\s*\(groupes?\)\s*/i, " ")), deja = new Set(items.filter((e) => !/\(groupes?\)/i.test(e.title)).map((e) => e.city + "|" + nom(e)));
  return items.filter((e) => {
    if (!/\(groupes?\)/i.test(e.title)) return true;
    if (/^visite/i.test(e.title) || /^g[iî]te\b/i.test(e.title) || deja.has(e.city + "|" + nom(e))) return false;
    e.title = String(e.title).replace(/\s*\(groupes?\)\s*/i, " ").trim(); deja.add(e.city + "|" + nom(e)); return true;
  });
}
const OPTION = /^(parking|navettes?|abonnements?)\b(?! \w+ parking)|\bpass saison\b/;
const PACKAGE = /^(packages?|pack)( vip| meet ?greet| meet greet)?\b\s*/;
const BILLET_DATE = /\bbillets? (date|open)\b|\b(parcs?|jours?) dates?$/;
const COURS = /^(ateliers?|stages?|cours|initiation|master ?class)\b|\bstages? (de |d )?(danse|theatre|chant|musique|dj)|\bateliers? (de |d )?(theatre|danse|chant|percussions?|djembe|guitare)\b/;
const ENFANTS = /\b(enfants?|parents?|famille|ados?|enfance|lutins?|\d+ \d+ ?ans)\b/;
const FETE = /\b(bals?|baleti|soirees?|party|concerts?|spectacles?|restitution|representation|repetition publique|dj set|jam|fest noz|scene ouverte|reveillon|clubbing)\b/;

const proche = (a, b) => Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lng - b.lng) < 0.015; // environ 1 km

function fiabiliser(items, o) {
  const fq = o.fq, garderId = o.rememberOldId, n = { heures: 0, pasSortie: 0, options: 0, billets: 0, cours: 0, minuit: 0, nuits: 0 };
  for (const e of items) {
    const tz = fuseauVille(e.city);
    if (tz && !e.heureLocale && /^(shotgun|openagenda)$/.test(String(e.source)) && e.date && /^\d{2}:\d{2}$/.test(String(e.time || ""))) {
      const p = parisVersLocal(e.date, e.time, tz);
      if (p) { e.date = p.date; e.time = p.time === "00:00" ? "" : p.time; if (e.dateFin && e.dateFin < e.date) e.dateFin = e.date; if (e.dateEnd && e.dateEnd < e.date) e.dateEnd = e.date; if (e.dateDebut && e.dateDebut > e.date) e.dateDebut = e.date; n.heures++; }
    }
    delete e.heureLocale;
    if (e.source === "datatourisme" && e.time === "00:00") { e.time = ""; n.minuit++; }
  }
  const T = new Map(items.map((e) => [e, fq(e.title)]));
  // concerts du même jour dans la même ville, pour savoir si un « Package… » répète une fiche présente
  const jour = new Map();
  for (const e of items) { const k = e.city + "|" + e.date; if (!jour.has(k)) jour.set(k, []); jour.get(k).push(e); }
  items = items.filter((e) => {
    const t = T.get(e);
    if (PAS_UNE_SORTIE.test(t) || /[([]\s*(séances?\s+|seances?\s+)?scolaires?\s*[)\]]/i.test(e.title) || ANNULE.test(e.title)) { n.pasSortie++; return false; }
    if (ARTICLE.test(t) || unLieu(e)) { n.articles = (n.articles || 0) + 1; return false; }
    if (POUR_GROUPES.test(e.title)) { n.groupes = (n.groupes || 0) + 1; return false; }
    if (OPTION.test(t)) { n.options++; return false; }
    if (PACKAGE.test(t)) {
      const base = t.replace(PACKAGE, "").trim();
      const vrai = base.length > 3 && jour.get(e.city + "|" + e.date).find((x) => x !== e && !PACKAGE.test(T.get(x)) && (T.get(x).startsWith(base) || base.startsWith(T.get(x))));
      if (vrai) { garderId(vrai, e); n.options++; return false; }
    }
    return true;
  });
  // soirée qui passe minuit : OpenAgenda la coupe en deux, et la fin de nuit devenait une deuxième sortie le lendemain, sans heure
  // (« Réveillon de la Saint-Sylvestre » annoncé le 1er janvier). Même numéro, veille au soir : une seule fiche, celle de la veille.
  const NUIT = /^(oa-\d+)-(\d{4}-\d\d-\d\d)-hx$/, veille = new Map();
  for (const e of items) if (e.date && String(e.time || "") >= "17:00") veille.set(String(e.id).slice(0, String(e.id).search(/-\d{4}-/)) + "|" + e.date, e);
  items = items.filter((e) => {
    const m = NUIT.exec(String(e.id)); if (!m || e.time || (e.dateFin && e.dateFin > e.date)) return true;
    const hier = REC.addDays(e.date, -1), base = veille.get(m[1] + "|" + hier);
    if (base) { garderId(base, e); n.nuits++; return false; }
    // la fiche de la veille est déjà partie (le lendemain matin) : seulement les réveillons
    if (m[2] === hier && !items.some((x) => x !== e && String(x.id).startsWith(m[1] + "-")) && /-01-01$/.test(e.date) && /reveillon|sylvestre|31 decembre|nouvel an|new year/.test(T.get(e))) { n.nuits++; return false; }
    return true;
  });
  // billets datés : même parc (même début de titre, même endroit)
  const parcs = new Map(), retires = new Set();
  for (const e of items) {
    const t = T.get(e); if (!BILLET_DATE.test(t)) continue;
    const nom = String(e.title).split(/\s+[-–—]\s+/)[0].replace(/\s+\d+\s+jours?\b.*$/i, "").trim(); if (nom.length < 4) continue;
    const court = fq(nom).replace(new RegExp(" " + e.city + "$"), e.city === "paris" ? " paris" : ""); // « … Rennes » et « … » : même parc
    const k = e.city + "|" + court + "|" + (+e.lat).toFixed(2) + "|" + (+e.lng).toFixed(2);
    if (!parcs.has(k)) parcs.set(k, { nom, court, l: [] }); parcs.get(k).l.push(e);
  }
  for (const { nom, court, l } of parcs.values()) {
    l.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.id) < String(b.id) ? -1 : 1));
    const garde = l[0], jours = new Set();
    for (const e of l) {
      const r = REC.ranges(e);
      if (r) for (const x of r) { for (let d = x[0], i = 0; d <= x[1] && i < 400; i++, d = REC.addDays(d, 1)) if (REC.isOpenOn(e, d)) jours.add(d); } else jours.add(e.date);
    }
    // la fiche normale du parc est déjà là (même endroit) et couvre toutes ces dates : elle suffit
    const fiche = items.find((x) => x.city === garde.city && !retires.has(x) && !BILLET_DATE.test(T.get(x)) && T.get(x).startsWith(court) && proche(x, garde) && [...jours].every((d) => (REC.ranges(x) ? REC.isOpenOn(x, d) : x.date === d)));
    if (fiche) { for (const e of l) { garderId(fiche, e); retires.add(e); n.billets++; } continue; }
    garde.title = nom;
    if (l.length < 2) continue;
    const p = REC.compress([...jours]);
    garde.dateDebut = p[0][0]; garde.dateFin = garde.dateEnd = p[p.length - 1][1]; delete garde.jours; delete garde.horaires;
    if (p.length > 1) garde.periodes = p; else delete garde.periodes;
    if (new Set(l.map((e) => e.time || "")).size > 1) garde.time = "";
    for (const e of l.slice(1)) { garderId(garde, e); retires.add(e); n.billets++; }
  }
  if (retires.size) items = items.filter((e) => !retires.has(e));
  for (const e of items) if (/^(Spectacles|Musique|Soirée)$/.test(e.category) && COURS.test(T.get(e)) && !FETE.test(T.get(e))) { e.category = ENFANTS.test(T.get(e)) ? "Famille" : "Divers"; e.scene = "festif"; n.cours++; }
  return { items, n };
}
// sortie annulée : le titre le dit (« Visite - Annulée », « Cancelada »), ou la toute première phrase de la description (« La conférence est annulée. »).
// Une première phrase avec un chiffre (« Le café du 19 décembre est annulé »), un « peut être », un « sauf »… parle d'autre chose : la sortie reste.
const ANNULEE = /\b(annulee?s?|annulation|cancelad[ao]s?|cancell?ed)\b/, AUTRE_CAS = /\d|\b(peut|peuvent|pourra|pourrait|si|sauf|cas|pas|non|sans|jamais|reservations?|frais|billets?|assurance|conditions?|gratuite?)\b/;
function estAnnulee(ev, fq) {
  if (ANNULEE.test(fq(ev.title))) return true;
  const phrase = fq(String(ev.description || "").trim().split(/[.!?\n]/)[0]);
  return phrase.length <= 100 && ANNULEE.test(phrase) && !AUTRE_CAS.test(phrase);
}
module.exports = { lieuxGroupes, fiabiliser, estAnnulee };
