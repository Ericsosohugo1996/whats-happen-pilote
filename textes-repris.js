// textes-repris.js — reprendre la description de la même sortie, publiée par une autre source (déc. 2026). Utilisé par split-data.js.
// Beaucoup de fiches de billetterie n'ont pour texte que « Billetterie : nom de la salle », alors qu'une autre source décrit la même sortie.
// Même titre ET même lieu (400 m) exigés. Autre jour : seulement si le titre est précis et si le texte ne cite ni date ni heure
// (il annoncerait la mauvaise). Le texte n'est jamais réécrit (seuls les signes techniques « <p> » sont ôtés) ; « texteSource » dit d'où il vient.
// Appelé APRÈS les prix : un texte repris ne sert pas à deviner un prix.
// Pour annuler : retirer la ligne « textes-repris.js » de split-data.js.
"use strict";
const { cleanDescription, decoller } = require("./tidy-text.js");   // le texte brut d'une source peut contenir des « <p> »
const plie = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
const VIDE = /^(source :|evenement importe|billetterie :|sortie pres de chez|brocante vide grenier)/i;
const sansTexte = (e) => { const d = String(e.description || "").trim(); return d.length < 40 || VIDE.test(d.normalize("NFD").replace(/[\u0300-\u036f]/g, "")); };
const COURANT = /^((grand |petit )?(marche|loto|concert|spectacle|exposition|expo|atelier|brocante|vide grenier|bal|messe|reveillon|soiree|visite guidee|visite|conference|projection|fete|animation|theatre|menu|repas)s?( .*)?)$/;
const DATE = /\b\d{1,2} ?h ?(\d{2})?\b|\b\d{1,2}:\d{2}\b|\b\d{1,2}(er)? (janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)|\b\d{1,2}\/\d{1,2}\b|\b(ce soir|demain|aujourd'hui|(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d)/;
const BALISES = /\[\/?(color|b|i|u|url|size|font|img)\b/i; // texte mal exporté : pas repris
const metres = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((+a.lat + +b.lat) / 2 * r), y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * 6371000; };

function reprendreTextes(items, sources) {
  const parTitre = new Map(); let n = 0;
  for (const l of sources) for (const e of l || []) {
    if (!e || sansTexte(e) || BALISES.test(e.description) || !isFinite(e.lat) || !isFinite(e.lng)) continue;
    const t = plie(e.title); if (!t) continue;
    if (!parTitre.has(t)) parTitre.set(t, []); parTitre.get(t).push(e);
  }
  for (const ev of items) {
    if (ev.isPlace || !isFinite(ev.lat) || !isFinite(ev.lng) || !sansTexte(ev)) continue;
    const t = plie(ev.title), precis = t.length >= 10 && !COURANT.test(t);
    const l = (parTitre.get(t) || []).filter((e) => metres(e, ev) <= 400);
    const a = l.find((e) => e.date === ev.date) || (precis && l.find((e) => !DATE.test(e.description.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase())));
    if (!a) continue;
    ev.description = decoller(cleanDescription(a.description)); ev.texteSource = a.source; n++;
  }
  return n;
}
module.exports = { reprendreTextes, sansTexte };
