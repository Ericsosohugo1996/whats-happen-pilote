// photos-reprises.js — reprendre la vraie photo de la même sortie, publiée par une autre source (déc. 2026). Utilisé par split-data.js.
// Quand deux fiches de la même sortie étaient réunies, on gardait la plus complète ; si la photo était sur l'autre, elle était perdue,
// et la fiche recevait une photo d'illustration.
// Même titre ET même lieu (400 m) exigés. Une pièce jouée dans une autre ville n'est PAS reprise : ce peut être une autre troupe.
// Titre court ou passe-partout (« Marché », « Loto »…) : même jour exigé en plus.
// Pour annuler : retirer la ligne « photos-reprises.js » de split-data.js.
"use strict";
const plie = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
const COURANT = /^((grand |petit )?(marche|loto|concert|spectacle|exposition|expo|atelier|brocante|vide grenier|bal|messe|reveillon|soiree|visite guidee|visite|conference|projection|fete|animation|theatre)s?( (de|du|des|d|la|le|les|l|noel|producteurs?|hebdomadaire|nouvel an|an|saint sylvestre|jazz|gospel|createurs?|puces|dansante?|musique|quartier))*)$/;
const metres = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((+a.lat + +b.lat) / 2 * r), y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * 6371000; };
const vraie = (e) => typeof e.photo === "string" && /^https:\/\//.test(e.photo) && !e.photoGeneric && !e.photoVenue && !e.photoArtist;

function reprendrePhotos(items, sources) {
  const parTitre = new Map(); let n = 0;
  for (const l of sources) for (const e of l || []) {
    if (!e || !vraie(e) || !isFinite(e.lat) || !isFinite(e.lng)) continue;
    const t = plie(e.title); if (!t) continue;
    if (!parTitre.has(t)) parTitre.set(t, []); parTitre.get(t).push(e);
  }
  for (const ev of items) {
    if (ev.isPlace || ev.photo || !isFinite(ev.lat) || !isFinite(ev.lng)) continue;
    const t = plie(ev.title), passePartout = t.length < 10 || COURANT.test(t);
    const l = (parTitre.get(t) || []).filter((e) => metres(e, ev) <= 400 && (!passePartout || e.date === ev.date));
    const a = l.find((e) => e.date === ev.date) || l[0]; if (!a) continue;
    ev.photo = a.photo; if (a.photoCredit) ev.photoCredit = a.photoCredit; n++;
  }
  return n;
}
module.exports = { reprendrePhotos };
