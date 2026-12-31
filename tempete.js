// tempete.js — tempête Éric, vendredi 1er janvier 2027 (31 déc. 2026). Appelé par split-data.js. À supprimer après le 1er janvier.
// 1) fermetures() : un marché ou un village de Noël que la ville ferme ce jour-là perd ce jour, et lui seul ; ses autres dates restent.
// 2) prevenir() : une sortie en plein air prévue ce jour-là, dans un département en vigilance orange, dit en tête de son texte de vérifier avant de partir.
//    La phrase ne nomme pas le jour de la semaine : jours-marche.js y lirait un jour de marché.
//    Rien n'est annoncé annulé sans page officielle. Départements : carte de Météo-France du 31 décembre au matin (table tempete.json).
"use strict";
const { joursDe, champs } = require("./representations.js");
const REC = require("./recurrence.js");
const { preuve } = require("./jours-marche.js");
const COMMUNES = require("./communes-recherche.json");
const LONG = 400;
// « Marché de Noël », « patinoire », « balade »… dans le titre ; une exposition, un menu, un spectacle, une médiathèque restent à l'abri
const DEHORS = /\bbains?\b (?:de |du |givr|gel|solidaire)|baignade|march[ée]s?(?![a-zà-ÿ])|village de no[ëe]l|no[ëe]l (?:à|au|en) |patinoire|piste de luge|f[êe]te foraine|foire|balades?\b|randonn[ée]e|marche\b|zoo|plein air|feux? d.artifice|illumin[ée]e?s?\b|lumineu|lanternes|magie de no[ëe]l|lumi[èe]res|jardin|\bparcs?\b|nettoyage de plage|trail|course|chiens? de tra[iî]neau|p[ée]tanque|brocante|vide.grenier/i;
const DEDANS = /expo|menu|buffet|brunch|d[îi]ner|repas|r[ée]veillon|atelier|conte|spectacle|concert|th[ée][âa]tre|cin[ée]|livre|m[ée]diath|biblioth|visite (?:libre|guid[ée]e) (?:du|de la|de l) ?(?:mus|ch[âa]t)|escape|jeu|cours\b|offre|photo|peinture|march[ée] couvert|halles?\b|accor arena|mus[ée]e|\bcaves?\b|cr[èe]che|œuvre|bassins des lumi|cirque|orsay|grand h[ôo]tel|aquarium|tuffeau|p[âa]tisser|(?:à|de) l.[ée]glise/i;
const departement = (lat, lng) => {
  let m = null, d = 0.02;   // au plus 15 km environ du centre d'une commune
  for (const c of COMMUNES) { const y = c[2] - lat; if (y > 0.14 || y < -0.14) continue; const x = (c[3] - lng) * 0.68, k = x * x + y * y; if (k < d) { d = k; m = c[1]; } }
  return m;
};
function prevenir(items, T, aujourdhui) {
  if (aujourdhui > T.jour) return 0;
  const vent = new Set(T.vent), pluie = new Set(T.pluie); let n = 0;
  for (const e of items) {
    if (e.isPlace || !isFinite(e.lat) || !isFinite(e.lng) || String(e.date || "").slice(0, 10) > T.jour || !DEHORS.test(e.title || "") || DEDANS.test(e.title)) continue;
    if (/tempête/i.test(String(e.description || "").slice(0, 200)) || !joursDe(e, LONG).includes(T.jour)) continue;
    const p = /march/i.test(e.title) && preuve(e); if (p && !p.includes(REC.dow(T.jour))) continue;   // marché du samedi : pas concerné
    const d = departement(e.lat, e.lng), quoi = vent.has(d) ? "Tempête annoncée" : pluie.has(d) ? "Fortes pluies annoncées" : "";
    if (!quoi) continue;
    e.description = quoi + " le 1er janvier : vérifie auprès de l'organisateur avant de te déplacer.\n\n" + String(e.description || ""); n++;
  }
  return n;
}
function fermetures(items, T, aujourdhui) {
  const t = new Map(T.fermes.map((x) => [x.id, x])); let n = 0;
  if (aujourdhui > T.jour) return { items, n };
  const r = [];
  for (const e of items) {
    const jours = t.has(e.id) ? joursDe(e, LONG) : [];
    if (!jours.includes(T.jour)) { r.push(e); continue; }
    n++; const reste = jours.filter((d) => d !== T.jour); if (!reste.length) continue;
    for (const k of ["dateDebut", "dateFin", "dateEnd", "periodes", "jours"]) delete e[k];
    Object.assign(e, champs(reste)); e.description = t.get(e.id).note + "\n\n" + String(e.description || ""); r.push(e);
  }
  return { items: r, n };
}
module.exports = { prevenir, fermetures, departement };
