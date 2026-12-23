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
module.exports = { rangerReveillons };
