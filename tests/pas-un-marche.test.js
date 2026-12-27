// Sorties rangées à tort en « Marché » (categories.js) et fiches réservées aux groupes (fiabilite.js)
// Lancer :  node tests/pas-un-marche.test.js
"use strict";
const assert = require("assert"), { pasUnMarche } = require("../categories.js"), { lieuxGroupes, fiabiliser } = require("../fiabilite.js");
const t = (n, f) => { f(); console.log("ok", n); };
const c = (title, description) => pasUnMarche({ title, description: description || "" });
const fq = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
t("ce qui n'est pas un marché retrouve sa rubrique", () => {
  for (const [x, y] of [["Trail du soleil couchant", "Sport"], ["Nuits de Champagne // Patrick Fiori", "Musique"], ["Brunch du Nouvel An", "Divers"], ["Visite guidée du beffroi de Charleville", "Expo"], ["La Loi du marché - Théâtre d'Angoulême Scène Nationale", "Spectacles"], ["Saison Culturelle : Michaël Hirsch", "Spectacles"]]) assert.strictEqual(c(x), y, x);
  assert.strictEqual(c("Babel - Le Bon Marché, Paris", "Le Bon Marché invite le chorégraphe Mourad Merzouki"), "Spectacles");
  assert.strictEqual(c("La Cidrerie - Degrés de liberté", "Mise en scène : X"), "Spectacles");
});
t("un vrai marché, ou un doute : rien ne bouge", () => {
  for (const x of ["Marché hebdomadaire", "Marché de Noël : atelier et escape game", "Marché de l'Artisanat et des Métiers d'Art", "Marché de l’Atelier", "Halle du Mardi", "Fête de la truffe à Lalbenque", "Village de Noël – Biarritz", "Vente directe à la ferme", "Tout Ça Tout Ça", "Place aux Chalets, la Magie Continue", "Immersion au marché : visite et dégustations"]) assert.strictEqual(c(x), "", x);
});
t("lieux : la fiche « (groupes) » disparaît si le musée a déjà la sienne, sinon elle perd la mention", () => {
  const l = [["Musée Soulages", "a"], ["Musée Soulages (Groupes)", "b"], ["Musée Fenaille (groupes)", "c"], ["Visite guidée : le musée Fenaille (groupes)", "d"], ["Gite des Hospitaliers (groupes)", "e"]].map(([title, id]) => ({ title, id, city: "rodez" }));
  assert.deepStrictEqual(lieuxGroupes(l, fq).map((e) => e.id + " " + e.title), ["a Musée Soulages", "c Musée Fenaille"]);
});
t("sorties : réservées aux groupes retirées, « rando de groupe » gardée", () => {
  const e = (title, id) => ({ title, id, city: "rodez", date: "2026-12-28", time: "10:00", category: "Divers", source: "openagenda", lat: 44, lng: 2, place: "" });
  assert.deepStrictEqual(fiabiliser([e("Atelier cyanotype pour les groupes", "a"), e("Rando de groupe — Pointe de Pétalouse", "b"), e("Concert du groupe Noces", "c")], { fq, rememberOldId() {} }).items.map((x) => x.id), ["b", "c"]);
});
