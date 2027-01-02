// Pages « En famille » : seulement des sorties pour les enfants (en-famille.js). Lancer : node tests/en-famille.test.js
"use strict";
const assert = require("assert"), { enFamille } = require("../en-famille.js");
const oui = (title, description, category) => assert.ok(enFamille({ title, description, category }), title), non = (title, description, category) => assert.ok(!enFamille({ title, description, category }), title);
oui("Heure du conte"); oui("Atelier porcelaine 6-12 ans : Roi ou Reine"); oui("La patte du chat", "Spectacle jeune public dès 6 ans"); oui("Visite éveil", "Une visite pour les tout-petits."); oui("Les petits âniers", "A partir de 5 ans, viens découvrir la vie des ânes.");
non("Chers Parents", "Une comédie satirique et grinçante", "Famille"); non("La voix des otakus", "club manga", "Famille"); non("Café-Parents", "Un moment convivial", "Famille"); non("Mères et enfants dans l’art", "Les conférences du musée", "Famille");
non("Entre adultes consentants", "Tout sur le libertinage… les dimanches en famille", "Spectacles"); non("Atelier Premiers Secours Bébé & Enfant", "", "Famille"); non("Ciné club", "Pour les 15 - 18 ans"); non("Marché en famille", "", "Marché"); non("Élodie Arnould - Bijou de Famille", "Élodie revient", "Spectacles");
console.log("en famille : OK");
