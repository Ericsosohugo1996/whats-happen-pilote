// dernier-jour.js — le dernier jour oublié par le fichier officiel du tourisme (23/12/2026)
// DATAtourisme donne des dates (« du 14 au 17 janvier ») et des jours d'ouverture (« jeudi, vendredi, samedi »). Pour certaines
// sorties courtes (surtout en Normandie), le DERNIER jour manque dans la liste : le Salon de la Plongée, le Festival Le Goût des
// Autres… disparaissaient du site le dimanche. Mesuré le 23/12/2026 : 131 fiches où seul le dernier jour manque, 6 où seul le premier manque.
// Règle (prudente) : période de 3 à 7 jours, tous les jours ouverts sauf le dernier -> le dernier jour est ouvert aussi.
// Période de 2 jours : souvent UNE seule soirée qui finit après minuit (concert, réveillon). On n'ajoute le 2e jour que si
// c'est un samedi-dimanche ou si l'heure prouve que cela se passe en journée ; jamais pour une soirée.
// Les fichiers des robots ne sont pas modifiés : la correction se fait au découpage par ville (split-data.js).
"use strict";
const R = require("./recurrence.js");
const nbJours = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
const NUIT = /r[ée]veillon|saint[- ]sylvestre|nuit|nocturne|soir[ée]e|messe/i;

function enJournee(ev, a) {
  const h = ev.horaires || {}, d = h.debut || (ev.time && ev.time !== "00:00" ? ev.time : ""), f = h.fin || "";
  if (NUIT.test(ev.title || "") || (d && d >= "17:00") || (d && f && f <= d)) return false;
  return !!d || R.dow(a) === 6;
}
// jours de la semaine à ajouter ([] si rien à corriger)
function joursManquants(ev) {
  const j = ev && ev.jours;
  if (!Array.isArray(j) || !j.length || j.length > 6) return [];
  const P = (Array.isArray(ev.periodes) && ev.periodes.length ? ev.periodes : ev.dateDebut && ev.dateFin ? [[ev.dateDebut, ev.dateFin]] : []).filter((p) => p && p[0] && p[1]);
  const plus = new Set();
  for (const [a, b] of P) {
    const n = nbJours(a, b), fin = R.dow(b);
    if (!(n >= 2 && n <= 7) || j.includes(fin) || (n === 2 && !enJournee(ev, a))) continue;
    let tous = true;
    for (let i = 0; i < n - 1; i++) if (!j.includes(R.dow(R.addDays(a, i)))) tous = false;
    if (tous) plus.add(fin);
  }
  // « jours » vaut pour toutes les périodes : on n'ajoute pas un jour qui en ouvrirait un autre à tort
  for (const d of [...plus]) for (const [a, b] of P) {
    const n = nbJours(a, b);
    for (let i = 0; i < Math.min(n, 7); i++) { const x = R.addDays(a, i); if (R.dow(x) === d && (x !== b || n > 7)) plus.delete(d); }
  }
  return [...plus];
}
function completer(items) {
  let n = 0;
  for (const ev of items || []) {
    if (!ev || ev.source !== "datatourisme") continue;
    const plus = joursManquants(ev);
    if (!plus.length) continue;
    n++; const j = [...new Set(ev.jours.concat(plus))].sort();
    if (j.length < 7) ev.jours = j; else delete ev.jours;
  }
  return n;
}
module.exports = { completer, joursManquants };
