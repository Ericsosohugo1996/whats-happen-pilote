// Prix justes : une sortie payante n'est jamais « Gratuit » dans l'appli (app.js) ; prix lisibles dans les pages de villes (city-pages.js) ;
// sorties complètes signalées sur leur page (titres-clairs.js, sortie-pages.js). Lancer : node tests/prix-justes.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const app = lire("app.js"), i = app.indexOf("function eventPriceType"), type = new Function(app.slice(i, app.indexOf("\n}", i) + 2) + ";return eventPriceType")();
const verifier = (attendu, l) => l.forEach((p) => assert.strictEqual(type({ price: p }), attendu, p));
verifier("paid", ["Placement libre, 45€", "Placement libre, plein tarif à 18€", "Tarif : 15€ Placement libre", "Tarif libre à partir de 12 €", "Tarif libre (5 euros mini)", "Visite libre 5 / 4 € - Visite guidée", "Entée libre à l'Hôtel de ville. Tarif 6,50 € à l'UOV", "Master-classe ouverte aux auditeurs libres", "Visite libre sans guide, inclue dans le billet", "Payant · Gratuit pour les adhérents - 5 €", "Voir sur place", "25 €", ""]);
verifier("libre", ["Prix libre", "Prix libre, conseillé entre 8 et 15€", "Participation libre", "libre, au chapeau", "Au chapeau", "Sur inscription, tarif libre et conscient", "- Prix libre: 0", "Libre participation aux frais"]);
verifier("free", ["Gratuit", "Gratuit sous conditions", "Gratuit (premier dimanche du mois)", "Entrée libre", "Accès libre", "Entrée libre (patinoire : 5 €)", "Libre", "Animations gratuites"]);
verifier("inscription", ["Sur inscription"]);

const { prixCourt } = require("../city-pages.js");
for (const [p, a] of [["Payant · Tarif plein : 14 € / Tarif réduit : 12 € / Gratuité : moins de 6 ans", "Tarif plein : 14 €"], ["Payant · De 25 à 80 euros.", "De 25 à 80 euros"], ["Sur inscription - 25 euros", "Sur inscription - 25 euros"], ["Payant · Gratuit, sur réservation au pavillon de la Sirène", "Payant"], ["Payant", "Payant"],
  ["Payant · Tarif plein en ligne : 27€ à 30€ selon la date", "Tarif plein en ligne : 27€"], ["8", ""], ["Payant · - Jusqu’au 30 juin : voir le site", "Payant"], ["Billet: 24", ""], ["Sur réservation au 02 51 78 98 60", "Sur réservation"], ["Payant · 9H - 19H. 6 € par adulte, gratuit pour les enfants.", "6 €"],
  ["Gratuit (premier dimanche du mois)", "Gratuit (premier dimanche du mois)"], ["Gratuit pour les moins de douze ans et sur présentation du pass", ""], ["Dès 8 €", "Dès 8 €"], ["Tarif : 39,00 € - 59,00 €", "39 € - 59 €"], ["Prix : voir la description", ""], ["CHF 15.- (Tarif 20 ans 20 francs), CHF 18.-", "CHF 15"], ["Payant · 10 € / 9 € / gratuit pour les moins de 6 ans", "10 € / 9 €"]])
  assert.strictEqual(prixCourt(p), a, p);

// « complet » : la même réponse dans l'appli et dans les pages
const w = { window: {}, CITIES: {}, Date, Math, RegExp, String, Object, Array }; vm.runInNewContext(lire("nouveau/selection.js"), w);
const { complet } = require("../titres-clairs.js");
for (const t of ["COMPLET - Réveillon", "[COMPLET] Visite", "Nuit du phare : complet", "Menu de fêtes - COMPLET", "Visite / COMPLET", "Réveillon Folk COMPLET", "Le calendrier complet des matchs", "Un artiste complet", "LE JEU COMPLET", "Sold out - Concert", ""])
  assert.strictEqual(complet({ title: t }), w.window.WzSelection.complet({ title: t }), t);
assert(complet({ title: "Nuit du phare : complet" }) && !complet({ title: "Un artiste complet" }));
console.log("prix justes : OK");
