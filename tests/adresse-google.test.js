// Commune donnée à Google dans l'adresse d'une sortie : seulement si elle est écrite. Lancer : node tests/adresse-google.test.js
const assert = require("assert"), { commune: c } = require("../sortie-pages.js");
assert.strictEqual(c("Theatre Bo, 19 Boulevard Saint-Martin, 75003 Paris", "Paris"), "Paris");
assert.strictEqual(c("Salle Malraux, Place du Barlet, 59500, Douai", "Lille"), "Douai");
assert.strictEqual(c("Rue de Bernet, Boulogne-sur-Mer", "Calais", "datatourisme"), "Boulogne-sur-Mer");
assert.strictEqual(c("Le Bistrot, Lyon", "Lyon"), "Lyon");
for (const p of ["Rue de Bernet, Salle des fêtes", "Paris", "", null, "12 rue X, 75011"]) assert.strictEqual(c(p, "Lyon"), "", String(p));
console.log("adresse-google : tout est bon");
