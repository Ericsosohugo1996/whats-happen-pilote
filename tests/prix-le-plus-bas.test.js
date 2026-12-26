// Cartes de l'accueil : « dès » suivi du montant le plus bas ; sorties annulées ; brocantes sans position. Lancer : node tests/prix-le-plus-bas.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const bloc = (s, debut, fin) => { const i = s.indexOf(debut); assert(i >= 0, debut); return s.slice(i, s.indexOf(fin, i) + fin.length); };
const app = lire("app.js"), type = bloc(app, "function eventPriceType", "\n}");
const carte = new Function(type + bloc(lire("home-v2.js"), "function prixTexte", "\n  }") + ";return prixTexte")();
const mini = new Function(type + bloc(lire("nouveau/recherche.js"), "function prixMini", "\n  }") + ";return prixMini")();

for (const [price, texte, bas] of [
  ["De 10 à 12€", "dès 10 €", 10], ["Payant · De 12,50 à 40 euros.", "dès 12,50 €", 12.5], ["10/12 euros", "dès 10 €", 10], ["Tarifs 6/13/18€", "dès 6 €", 6],
  ["6 - 26€", "dès 6 €", 6], ["Entrées 4 et 8€", "dès 4 €", 4], ["Dès 20 €", "dès 20 €", 20], ["15 €", "dès 15 €", 15], ["Tarif plein : 14 € / Tarif réduit : 12 €", "dès 12 €", 12],
  ["Payant · De 0 à 14 euros.", "de 0 à 14 €", 0], ["De 0 € à 214.71 €", "de 0 à 214,71 €", 0],
  ["Catégorie 1 – 45 € Catégorie 2 – 42 €", "dès 42 €", 42], ["49 € Carré or / 39 € Cat 1 / 35 € Cat 2.", "dès 35 €", 35],
  ["Gratuit", null, 0], ["Prix libre", null, 0], ["Voir sur place", "Voir sur place", null], ["Sur inscription", null, null],
]) { assert.strictEqual(carte({ price }), texte, price); assert.strictEqual(mini({ price }), bas, price); }

const { estAnnulee } = require("../fiabilite.js"), fq = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const annulee = (title, description) => estAnnulee({ title, description }, fq);
assert(annulee("Concert ANNULÉ") && annulee("Visita guiada : Casco viejo - Cancelada") && annulee("Conférence", "La conférence est annulée. Elle sera reprogrammée.") && annulee("Feu d'artifice", "Feu d'artifice annulé en raison du risque d'incendie."));
for (const d of ["Un événement peut être annulé en cas de mauvais temps.", "Le café culture du 19 décembre est annulé", "Réservation annulée sans frais", "Concert de rock. Le premier groupe a annulé sa venue.", "", undefined]) assert(!annulee("Marché", d), d);
assert(!annulee("[Reporté] Le Lac des Cygnes"));

assert(!/Math\.random/.test(bloc(app, "async function fetchBrocantesForCity", "\n}")), "une position n'est jamais tirée au hasard");
console.log("prix le plus bas, annulées, brocantes : OK");
