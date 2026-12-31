// reveillons.js — les réveillons du 31 décembre vont dans « Soirée » (23/12/2026)
// Le tri automatique rangeait « Réveillon de la Saint-Sylvestre au Domaine du Lac » en « Expo » (domaine), « Menu du Nouvel An »
// en « Marché »… et environ 200 en « Divers », une rubrique qui n'a pas de bouton. Appelé par split-data.js, après categories.js.
// Prudent : seulement le 31 décembre, jamais un vrai spectacle, un concert, un marché, une sortie sportive, une fête pour enfants
// ou un repas à emporter. Aucun identifiant ne change. Pour annuler : retirer la ligne « reveillons.js » de split-data.js.
"use strict";
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const FETE = /reveillon|sylvestre|nouvel.?an\b|jour de l.an|new.?year|\bnye\b/;
const SAUF = /concert|spectacle|theatre|comedi|comedy|cabaret|humour|impro|show|cirque|\bmarches?\b|marche|\brando|\bvelo\b|course|corrida|foulee|trail|baignade|\bbain\b|enfant|kids|famille|\bmesse|emporter|brunch|dejeuner|petit.?dejeuner|bretzel|visite|exposition|atelier|\bfeu d.artifice/;
function rangerReveillons(items) {
  let n = 0;
  for (const ev of items || []) {
    if (ev.isPlace || !/-12-31$/.test(ev.date || "") || !/^(datatourisme|openagenda|paris-opendata)$/.test(ev.source)) continue;
    // « Spectacles » : seulement les fiches des offices de tourisme (souvent rangées là par erreur) ; ailleurs c'est un vrai spectacle
    if (!/^(Divers|Expo|Marché|Sport|Famille)$/.test(ev.category) && !(ev.category === "Spectacles" && ev.source === "datatourisme" && /^reveillon/.test(fold(ev.title)))) continue;
    const t = fold(ev.title);
    if (!FETE.test(t) || SAUF.test(t) || (ev.category === "Spectacles" && /theatre|comedie|cabaret|spectacle/.test(fold(ev.place)))) continue;
    ev.category = "Soirée"; ev.scene = "village"; n++;
  }
  return n;
}
// Une seule nuit, du 31 décembre au 1er janvier : la source écrit deux jours, et le site reproposait le réveillon le soir du 1er janvier (30/12/2026, environ 60 fiches).
// La fiche garde le 31 seulement si tout concorde : du 31/12 au 01/01, le soir, et une fin après minuit ou un texte qui parle du réveillon ou du 31.
// Texte qui parle du 1er janvier, du jour de l'an ou d'un brunch : rien ne change.
const DEUX_JOURS = /1 ?er janv|\b0?1[/.]0?1\b|brunch|\bles deux (?:soirs|jours)/, AUSSI_LE_1ER = /1 ?er janv|jour de l.an|brunch/, LE_31 = /\b31 ?(?:dec|\/ ?12)/, LA_NUIT = /reveillon|sylvest|soiree (?:du )?nouvel.an|\b31 ?(?:dec|\/ ?12)/;
function uneSeuleNuit(items) {
  let n = 0;
  for (const ev of items || []) {
    const a = ev.dateDebut || ev.date, b = ev.dateFin || ev.dateEnd;
    if (ev.isPlace || !/-12-31$/.test(a || "") || b !== (+a.slice(0, 4) + 1) + "-01-01" || ev.periodes && ev.periodes.length > 1) continue;
    const t = fold(ev.title), d = fold(ev.description), h = ev.horaires || {}, debut = String(ev.time || h.debut || ""), fin = String(h.fin || "");
    if (debut && debut !== "00:00" && debut < "17:00" && !(LE_31.test(t) && fin && fin <= "12:00" && fin < debut) || AUSSI_LE_1ER.test(t) || DEUX_JOURS.test(d)) continue;
    if (!(debut >= "17:00" && fin && fin <= "12:00") && !LA_NUIT.test(t) && !(debut >= "17:00" && LA_NUIT.test(d))) continue;
    ev.date = a; delete ev.dateDebut; delete ev.dateFin; delete ev.dateEnd; delete ev.periodes; delete ev.jours; n++;
  }
  return n;
}
module.exports = { rangerReveillons, uneSeuleNuit };
