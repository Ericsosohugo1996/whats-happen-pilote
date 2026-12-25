// Rubrique donnée par le premier mot du titre (categories.js) et horaire écrit dans la description (horaires-texte.js).
// Lancer : node tests/rubriques-horaires.test.js
"use strict";
const assert = require("assert");
const { corrigerCategories } = require("../categories.js");
const { lireHoraire, completerHoraires } = require("../horaires-texte.js");
const cat = (title, category, source) => { const e = { id: "x", title, category, source: source || "datatourisme", place: "" }; corrigerCategories([e]); return e.category; };
assert.strictEqual(cat("Marché hebdomadaire de Thônes", "Expo"), "Marché");
assert.strictEqual(cat("Marché de Gennes", "Expo"), "Marché");
assert.strictEqual(cat("Marche nordique à Gennes", "Sport"), "Sport");
assert.strictEqual(cat("Marché de l'art", "Expo"), "Expo");
assert.strictEqual(cat("Marché de Noël So Nadal: Jeux et DJ", "Musique"), "Musique");
assert.strictEqual(cat("Pièce de théâtre : Au café de Paris", "Sport"), "Spectacles");
assert.strictEqual(cat("Théâtre : Chansons déglinguées", "Musique"), "Musique");
assert.strictEqual(cat("Théâtre des Aspres - Saison culturelle : Carmen", "Musique"), "Musique");   // un nom de salle ne dit pas le genre
assert.strictEqual(cat("Concert de musique classique : Résonances romantiques", "Expo"), "Musique");
assert.strictEqual(cat("Exposition \"Pollen\"", "Famille"), "Expo");
assert.strictEqual(cat("Expo « Stickers » par Lhomé / Concert Vernissage", "Musique"), "Musique");
assert.strictEqual(cat("Marché de Gennes", "Expo", "ticketmaster"), "Expo");

assert.deepStrictEqual(lireHoraire("Le mardi matin de 8h à 13h sur la place du 8 mai"), { debut: "08:00", fin: "13:00" });
assert.deepStrictEqual(lireHoraire("de 09h00 à 12h30"), { debut: "09:00", fin: "12:30" });
assert.deepStrictEqual(lireHoraire("Le dimanche de 10 heures à 18 heures"), { debut: "10:00", fin: "18:00" });
for (const t of ["18h30 et 19h45 : contes", "de 11h à 12h30 et 14h30 à 19h30", "Ouvert de 9h à 18h sauf le lundi", "Vernissage de 18h à 20h", "Réservations de 9h à 12h", "à 11 h 30", "", null, "de 13h à 8h"])
  assert.strictEqual(lireHoraire(t), null, String(t));
const l = [{ time: "20:00", description: "de 8h à 13h" }, { time: "", description: "de 8h à 13h" }, { time: "", isPlace: true, description: "de 8h à 13h" }];
assert.strictEqual(completerHoraires(l), 1);
assert.strictEqual(l[0].time, "20:00"); assert.strictEqual(l[1].time, "08:00"); assert.strictEqual(l[2].time, "");
console.log("ok");
