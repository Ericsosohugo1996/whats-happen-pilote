// openagenda-etat.js — « Complet » et « Annulé », cochés par l'organisateur sur OpenAgenda (30 déc. 2026).
// Constat : le robot ne lisait pas « Complet » (Izïa et Pomme à Stereolux, Trust à Nantes, le TNBA à Bordeaux…), et la lecture du jeu de données ouvert
// gardait les sorties annulées (réveillon de Saint-Germain-au-Mont-d'Or, 31 décembre).
// Valeurs d'OpenAgenda (developers.openagenda.com/en/evenements/structure) : 1 prévu, 2 autre horaire, 3 en ligne, 4 reporté sans date, 5 complet, 6 annulé.
// Chez un revendeur (Fnac Spectacles, See Tickets, Shotgun), « Complet » veut seulement dire qu'il n'a plus de places : la salle peut en avoir. On ne le reprend pas.
// L'agenda à regarder est celui d'ORIGINE : Bordeaux Métropole et d'autres recopient des annonces de revendeurs. Origine inconnue : pas de « Complet ».
// Utilisé par openagenda-sync.js, openagenda-en-cours.js (etat) et split-data.js (relever).
"use strict";
const REVENDEURS = new Set(["1681273", "9364747", "9969608"]);
const numero = (s) => { if (typeof s === "string") { try { s = JSON.parse(s); } catch (e) { return 0; } } return Number(s && typeof s === "object" ? s.id : s) || 0; };
// "retirer" : annulée, reportée sans date ou en ligne seulement ; "complet" ; "" sinon
function etat(status, agenda) {
  const n = numero(status);
  return n === 3 || n === 4 || n === 6 ? "retirer" : n === 5 && agenda && !REVENDEURS.has(String(agenda)) ? "complet" : "";
}
// relevé fait avant la réunion des doublons : la fiche gardée peut venir d'une autre source (l'ancien identifiant la retrouve)
function relever(items) {
  const m = new Map();
  for (const e of items) if (e.etat) { if (e.etat === "complet") m.set(e.id, String(e.date).slice(0, 10)); delete e.etat; }
  return (e) => [e.id].concat(e.anciensIds || []).some((id) => m.has(id) && (id === e.id || m.get(id) === String(e.date).slice(0, 10)));
}
module.exports = { etat, relever };
