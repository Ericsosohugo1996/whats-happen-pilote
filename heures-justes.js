// heures-justes.js — heures impossibles données par les sources (30 déc. 2026). Appelé par split-data.js, après horaires-texte.js.
// Constat : un réveillon « à 4 h » alors que son texte dit « à partir de 19 h », des expositions « à 0 h 30 », des horaires « 20h00-20h00 ».
// Règle : rien n'est deviné. Une heure impossible est retirée (la fiche dit alors « horaire à vérifier ») ; elle n'est remplacée que par une heure écrite dans le texte.
//  1. début et fin inversés : « 04:00 → 19:00 », et le texte dit « à partir de 19 h » : 19:00 → 04:00 ;
//  2. exposition, atelier, sport, sortie en famille… qui commencerait entre minuit et 5 h : heure retirée. Fêtes, nuits et marchés : jamais touchés ;
//  3. « 00:00 → 23:59 », « 05:00 → 23:59 » : la source remplit une case vide, heure retirée ;
//  4. même heure au début et à la fin : seule celle du début est gardée ;
//  5. réveillon sans heure dont le texte n'en donne qu'une pour la soirée, « à partir de 19h30 », « dès 20h », « ouverture des portes à 20h ».
// Pour annuler : retirer la ligne « heures-justes.js » de split-data.js.
"use strict";
const net = (s) => String(s || "").replace(/<[^>]*>/g, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ");
const NUIT = /\bnuits?\b|nocturne|reveillon|sylvestre|nouvel an|new ?year|\bnye\b|\bafter\b|\bclub|\bparty\b|\bdj\b|\brave\b|techno|minuit|etoile|\baube\b|lever du (?:soleil|jour)|24 ?h/;
const FETE = /reveillon|sylvestre|nouvel an/;
const DE_JOUR = /^(Expo|Famille|Sport|Divers|Spectacles)$/;
const DEBUT = "(?:a partir de|des|(?:ouverture (?:des portes )?|accueil (?:des convives )?|accueille |rendez-vous )a|\\bde) ?";
const enHeure = (h, m) => String(+h).padStart(2, "0") + ":" + (m || "00");
// les débuts de soirée annoncés par le texte (de 17 h à 22 h 59)
function soirs(t) { return new Set([...t.matchAll(new RegExp("\\b" + DEBUT + "(1[7-9]|2[0-2]) ?(?:h|:|heures?) ?([0-5]\\d)?(?!\\d)", "g"))].map((m) => enHeure(m[1], m[2]))); }
function corriger(items) {
  const n = { inversees: 0, retirees: 0, finsRetirees: 0, reveillons: 0 };
  for (const e of items) {
    if (e.isPlace || /^(shotgun|ticketmaster)$/.test(e.source)) continue;
    const h = e.horaires || {}, t = net(e.title + " . " + e.description), debut = h.debut || e.time || "";
    if (h.debut && h.fin && h.debut < "06:00" && h.fin >= "17:00" && soirs(t).has(h.fin)) { e.horaires = { debut: h.fin, fin: h.debut }; e.time = h.fin; n.inversees++; continue; }
    const vide = h.debut && h.debut <= "05:00" && /^(23:59|00:00)$/.test(h.fin || ""), jour = DE_JOUR.test(e.category) && !NUIT.test(t) && debut && debut < "05:00" && !(debut === "00:00" && !h.debut);
    if (vide && !NUIT.test(t) || jour) { delete e.horaires; delete e.time; n.retirees++; continue; }
    if (h.debut && h.debut === h.fin) { e.horaires = { debut: h.debut }; n.finsRetirees++; }
    const fin = e.dateFin || e.dateEnd || e.date;
    if (!debut && FETE.test(net(e.title)) && /-12-31$/.test(e.date || "") && Date.parse(fin) - Date.parse(e.date) <= 864e5) { const s = soirs(t); if (s.size === 1) { e.time = [...s][0]; n.reveillons++; } }
  }
  return n;
}
module.exports = { corriger };
