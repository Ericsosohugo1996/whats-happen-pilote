// Jours de fermeture lus comme des jours d'ouverture (fichier du tourisme, DATAtourisme).
// Certaines fiches sans aucune heure donnent un ou deux jours de la semaine qui sont en fait ceux où le lieu est FERMÉ :
// musée d'Orsay « lundi », Louvre « mardi », médiathèques « dimanche et lundi », archives « samedi et dimanche ».
// Contrôle du 27/12/2026 : là où une autre source connaît le même musée, 22 expositions sur 24 avaient des jours opposés.
// Sans correction, l'exposition n'était montrée QUE le jour de fermeture.
//  - jours où une exposition n'ouvre pas en général (lundi, mardi, dimanche + lundi…) : comptés comme fermés ;
//  - dimanche seul, samedi + dimanche : fermés dans un lieu public (médiathèque, mairie, archives…) ; ailleurs on ne sait pas,
//    on ne retient aucun jour ;
//  - dans tous les cas, le texte dit que les jours sont à vérifier, et Surprends-moi ne propose pas la fiche ;
//  - une exposition qui a une heure n'est corrigée que pour ces jours-là (Mucem « mardi, 10 h à 19 h », Confluences « lundi ») ;
//  - les sorties courtes, les marchés, les ateliers et la plupart des visites ne changent pas.
// Pour annuler : retirer la ligne « jours-ouverture » de split-data.js.
"use strict";
const NOTE = "Jours d'ouverture à vérifier auprès du lieu";
const NOMS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const FERMES = new Set(["1", "2", "0,1", "1,2", "0,1,2"]), PEUT_ETRE = new Set(["0", "0,6"]);
const net = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[’`]/g, "'").toLowerCase();
const PUBLIC = /\b(musees?|mediatheques?|bibliotheques?|archives|mairie|hotel de ville|office de tourisme|centre culturel|maison pour tous|foyer|conservatoire|maison cantonale|maison du terroir|scene nationale?|hotel du departement|maison de quartier|maison des services publics)\b/;
// une activité qui a vraiment lieu ce jour-là chaque semaine
const ACTIVITE = /\b(marches?|foires?|bourses?|brocantes?|salon|fetes?|chasse|projections?|concerts?|ateliers?|cours|stages?|concours|don du sang|belote|loto|lecteurs?|conte|sophrologie|yoga|running|randonnees?|balades?|initiation|presentation|rencontres?|conferences?|soirees?|jeux|patins?|horse|championnats?)\b/;
const VISITE = /\bvisites?\b/;
const EXPO = /\b(expositions?|expos?|retrospective|photographies|peintures?|sculptures?|commissariat)\b/;
const MUSEE = /\b(musees?|museums?|palais|philharmonie|monnaie de paris|cinemat\w*|ecole des arts|chateau de fontainebleau|chateau de versailles|mucem|luma arles|centre d'arts?|chateau de l'emperi|77 rue de varenne)\b/;
const jourDe = (t) => (Date.parse(String(t).slice(0, 10) + "T00:00:00Z") / 864e5);

// "ferme" (les jours donnés sont des jours de fermeture), "inconnu" (on ne sait pas), ou "" (rien à changer)
// un festival du mercredi au dimanche dont la fiche ne garde que « dimanche » (Salon de l'Automobile de Lyon, Shen Yun, Nuits Sonores, 31/12/2026) : le jour
// d'ouverture lui-même n'y est pas, sans aucune heure. Ces jours ne disent pas quand on peut venir : on garde les dates de l'office, « jours à vérifier »
function courteSansDebut(e) {
  if (!e || e.source !== "datatourisme" || !Array.isArray(e.jours) || !e.jours.length || e.time || e.horaires || !e.dateDebut || !e.dateFin || /\bmarches?\b|\bbrocantes?\b/.test(net(e.title))) return false;
  const duree = jourDe(e.dateFin) - jourDe(e.dateDebut);
  return duree >= 1 && duree <= 8 && !e.jours.includes(new Date(e.dateDebut + "T12:00:00Z").getUTCDay()) && !(e.periodes || []).length;
}
function cas(e) {
  if (courteSansDebut(e)) return "inconnu";
  if (!e || e.source !== "datatourisme" || !Array.isArray(e.jours) || e.category === "Marché" || e.category === "Brocante") return "";
  const k = [...new Set(e.jours)].sort((a, b) => a - b).join(","), titre = net(e.title), texte = net(e.description);
  if (!FERMES.has(k) && !PEUT_ETRE.has(k)) return "";
  const duree = jourDe(e.dateFin) - jourDe(e.dateDebut || e.date);
  if (!(duree >= (FERMES.has(k) ? 7 : 14))) return "";                        // une expo d'un week-end est bien ouverte le week-end
  if ((e.periodes || []).length > 2 && e.periodes.every((p) => p[0] === p[1])) return "";   // des dates précises, une par une
  const musee = FERMES.has(k) && duree >= 28 && MUSEE.test(net(e.place) + " " + texte);
  const expo = e.category === "Expo" || musee || EXPO.test(titre + " " + texte);
  // « Exposition des artistes des ateliers » : une exposition, pas un atelier
  if (ACTIVITE.test(titre.replace(/expositions?|expos?/g, " ")) && !(FERMES.has(k) && /^exposition\b/.test(titre))) return "";
  // ouvert sept heures de suite pendant des semaines, un seul jour : c'est le jour de fermeture (Mucem et LUMA « mardi, 10 h à 18 h », Hôtel du Département « samedi et dimanche, 8 h à 17 h 30 »), 30/12/2026
  const hj = e.horaires || {}, journee = hj.fin && parseInt(hj.fin, 10) - parseInt(hj.debut, 10) >= 7;
  if (journee && duree >= 14 && !VISITE.test(titre) && !e.jours.some((d) => new RegExp("\\b" + NOMS[d] + "s?\\b").test(titre + " " + texte))) return FERMES.has(k) || PUBLIC.test(net(e.place)) ? "ferme" : "inconnu";
  // avec une heure, « lundi à 14 h » peut être une vraie séance : seulement une exposition, ou un musée ouvert quatre heures de suite ou plus
  if (e.time || e.horaires) {
    const h = e.horaires || {}, large = h.fin && parseInt(h.fin, 10) - parseInt(h.debut, 10) >= 4;
    if (!FERMES.has(k) || VISITE.test(titre) || !(e.category === "Expo" || /\bexpo(sition)?s?\b/.test(titre) || (large && duree >= 28 && MUSEE.test(net(e.place))))) return "";
  }
  // le texte donne lui-même ce jour comme un jour d'ouverture : on le croit
  if (e.jours.some((d) => new RegExp("\\b(tous|chaque|ouvert[es]*|visible)\\b[^.;!]{0,40}\\b" + NOMS[d]).test(texte)) && !/ferme/.test(texte)) return "";
  if (k === "0,1" || k === "0,1,2") return "ferme";                           // expositions, et visites de chais ou de distilleries
  if (!expo || (VISITE.test(titre) && !(musee && MUSEE.test(net(e.place))))) return "";
  if (FERMES.has(k)) return "ferme";
  return PUBLIC.test(net(e.place)) ? "ferme" : "inconnu";
}

function corriger(items) {
  const n = { fermes: 0, inconnus: 0 };
  for (const e of items) {
    const c = cas(e); if (!c) continue;
    const donnes = [...new Set(e.jours)];
    // « date » était le prochain jour de fermeture : on repart du début, l'étape des périodes trouve le prochain jour possible
    if (e.dateDebut) e.date = e.dateDebut;
    let note = NOTE;
    if (c === "ferme") {
      e.jours = [0, 1, 2, 3, 4, 5, 6].filter((d) => !donnes.includes(d)); n.fermes++;
      note += " (sans doute fermé le " + donnes.sort((a, b) => (a || 7) - (b || 7)).map((d) => NOMS[d]).join(" et le ") + ")";
    } else { delete e.jours; n.inconnus++; }
    e.__noteJours = note + ".";
  }
  return n;
}
// à la fin : la phrase est mise en tête du texte (après la reprise des textes manquants, qui cherche les fiches sans texte)
function noter(items) {
  let n = 0;
  for (const e of items) {
    if (!e.__noteJours) continue;
    const d = String(e.description || "").replace(/^Événement importé depuis DataTourisme[^\n]*$/, "").trim();
    e.description = e.__noteJours + (d ? "\n\n" + d : ""); delete e.__noteJours; n++;
  }
  return n;
}
module.exports = { corriger, noter, cas, NOTE };
