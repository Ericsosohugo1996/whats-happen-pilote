// avis-texte.js — un avertissement écrit en tête d'une fiche reste visible (31 déc. 2026). Appelé par split-data.js.
// Constat, le 31/12 sur le vrai site : à Paris, le texte entier (data/textes/) est chargé à l'ouverture de la fiche et remplaçait le début
// du texte, avec l'avertissement ajouté devant (« Parc fermé le 1er janvier… », « Tempête annoncée… », « Complet »).
// Ici, cet avertissement est recopié dans « avis » ; fiche-texte.js le remet devant le texte entier.
// Pour annuler : retirer la ligne « avis-texte.js » de split-data.js.
"use strict";
function garder(items, sources) {
  const d = new Map(sources.map((e) => [e.id, String(e.description || "")])); let n = 0;
  for (const e of items) {
    delete e.avis; if (!e.texte) continue;
    const debut = (d.get(e.id) || "").slice(0, 40), i = debut.length < 10 ? -1 : String(e.description || "").indexOf("\n\n" + debut);
    if (i > 0) { e.avis = e.description.slice(0, i).trim(); n++; }
  }
  return n;
}
module.exports = { garder };
