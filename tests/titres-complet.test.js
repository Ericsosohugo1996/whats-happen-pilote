// Titres raccourcis à l'affichage et mention « Complet » (nouveau/selection.js) ; prix des repas (prix.js) ; titres sans balises (tidy-text.js).
// Lancer : node tests/titres-complet.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const w = { window: {}, CITIES: { lyon: { name: "Lyon" }, rodez: { name: "Rodez" }, paris: { name: "Paris" } }, Date, Math, RegExp, String, Object, Array };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../nouveau/selection.js"), "utf8"), w);
const { titre, complet } = w.window.WzSelection, t = (title, place, city) => titre({ title, place: place || "", city: city || "lyon", date: "2026-12-29" }, true);
assert.strictEqual(t("Duo Andaluz Guitare Violon, Espace culturel du Vieux Lyon - Lyon", "Espace culturel du Vieux Lyon, 45 Rue Saint-Georges, 69005 Lyon"), "Duo Andaluz Guitare Violon");
assert.strictEqual(t("Kiss My Erasmus - Lyon", "Café Oz"), "Kiss My Erasmus");
assert.strictEqual(t("L'arnaqueuse - Le Zygo Comédie, Vannes", "Le Zygo Comédie, 14 Rue du Lieutenant-Colonel Maury, 56000, Vannes"), "L'arnaqueuse");
assert.strictEqual(t("Marché de Noël – Bozouls", "rue Elie Plegat, 12340, Bozouls", "rodez"), "Marché de Noël – Bozouls");   // sans la ville, le titre ne dirait plus rien
assert.strictEqual(titre({ title: "Paris Saint-Germain - Lyon", category: "Sport", place: "Groupama Stadium", city: "lyon", date: "2026-12-29" }, true), "Paris Saint-Germain - Lyon");   // l'adversaire reste
assert.strictEqual(t("Roméo et Juliette, l'amour toujours", "Théâtre"), "Roméo et Juliette, l'amour toujours");
assert.strictEqual(t("COMPLET - Réveillon dansant", "Salle"), "Réveillon dansant");
for (const x of ["COMPLET - Réveillon dansant", "[COMPLET] Visite guidée", "COMPLET ! - Réveillon", "Bal Réveillon du Nouvel An : Complet", "Réveillon des Bals à Zerg COMPLET", "Menu de fêtes - COMPLET", "SOLD OUT - Soirée", "COMPLET : Réveillon"]) assert(complet({ title: x }), x);
for (const x of ["Paris Saint-Germain Handball : le calendrier complet des matchs", "Dictionnaire (presque) complet de la photographie", "Un artiste complet", "Complètement fou", "LE JEU COMPLET"]) assert(!complet({ title: x }), x);
const { fauxGratuit } = require("../prix.js"), g = (title, description) => fauxGratuit({ price: "Gratuit", title, description });
assert.strictEqual(g("Menu de la St Sylvestre", "Le menu : 80€/personne"), "Dès 80 €"); assert.strictEqual(g("Dîners du 24 et du 31/12/2026", "Dîners à 64€/ pers. Acompte de 20€ demandé"), "Dès 64 €");
assert.strictEqual(g("Soirée réveillon avec DJ", "Menu 75€/pers"), "Prix : voir la description"); assert.strictEqual(g("Kiss My Erasmus", "Entrée gratuite avt 00:30 à la découverte du monde"), "Gratuit sous conditions");
assert.strictEqual(g("Concert", "Entrée libre. Planche à 12 € à partager"), "");
const { cleanTitle } = require("../tidy-text.js"); assert.strictEqual(cleanTitle("Tom <b>&amp;</b> Jerry"), "Tom & Jerry"); assert.strictEqual(cleanTitle("I <3 Lyon"), "I <3 Lyon");
console.log("titres, complet, repas : OK");
