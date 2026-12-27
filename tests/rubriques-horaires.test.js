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
// une seule journée : heure de début, seulement si le texte ne laisse qu'une lecture
const D = require("../horaires-texte.js").lireDebut;
assert.strictEqual(D("Théâtre", "Samedi 9 janvier 2027 à 17h à la salle de la Tuilerie, durée 1h40", "2027-01-09"), "17:00");
assert.strictEqual(D("Match", "Dimanche 7 février, 14h30 au stade", "2027-02-07"), "14:30");
assert.strictEqual(D("Bal", "Bal à la salle des fêtes à partir de 19 h 30. Renseignements 06 73 70 39 07.", "2027-01-09"), "19:30");
assert.strictEqual(D("Visite", "Samedi 2 janvier 2027 à 14h30 Dimanche 21 février 2027 à 10h", "2027-01-02"), "14:30");
for (const [t, j] of [["Vendredi 30 décembre 2026 à 18h", "2026-12-30"], ["Mardi 29 décembre 2026 à 17h30 et 18h30", "2026-12-29"], ["Rencontre le samedi 21 novembre à 10h30", "2026-12-29"], ["Durée : 1h", "2026-12-30"],
  ["7000 ans en 1h", "2027-01-10"], ["Réserve ta session, 1er créneau à 18h !", "2027-01-08"], ["Tous les samedis à 10h30", "2027-01-08"], ["Spectacle de 1h40", "2027-01-07"], ["Inscriptions jusqu'au 9 janvier à 12h", "2027-01-09"], ["À 1h de route", "2027-01-09"], ["REPORTÉ. Samedi 9 janvier à 17h", "2027-01-09"], ["Mercredi : 9h45 ou 11h", "2027-01-06"], ["", "2027-01-06"], ["à 17h", ""]])
  assert.strictEqual(D("Titre", t, j), null, t);
const u = [{ time: "", date: "2027-01-09", dateFin: "2027-02-09", description: "Bal à 19h" }, { time: "", date: "2027-01-09", description: "Bal à 19h" }];
assert.strictEqual(completerHoraires(u), 1); assert.strictEqual(u[0].time, ""); assert.strictEqual(u[1].time, "19:00");
console.log("ok");
