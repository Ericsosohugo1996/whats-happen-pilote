// Titres vagues complétés par la commune de la source (titres-clairs.js). Lancer : node tests/titres-clairs.test.js
const assert = require("assert"), T = require("../titres-clairs.js");
const e = (title, place, source) => ({ title, place, source: source || "datatourisme" });
assert.strictEqual(T.clair(e("Marché hebdomadaire", "Place de la mairie, Kilstett")), "Marché hebdomadaire – Kilstett");
assert.strictEqual(T.clair(e("Marché", "Le Port, La Ciotat")), "Marché – La Ciotat");
assert.strictEqual(T.clair(e("Marché de Noël", "Quai de la Fraternité, Marseille 1er Arrondissement")), "Marché de Noël – Marseille");
assert.strictEqual(T.clair(e("Loto", "Salle des fêtes, Barr")), "Loto – Barr");
for (const x of [e("Marché de Barr", "Place, Barr"), e("Concert de Vianney", "Zénith, Strasbourg"), e("Marché", "Place de la mairie"), e("Marché", "Halle, Commune-Inventée"), e("Loto", "13280 Raphèle", "openagenda"), e("Bal des pompiers", "Caserne, Barr")]) assert.strictEqual(T.clair(x), x.title, x.title + " / " + x.place);
const x = e("Marché", "Place, Barr"), a = JSON.stringify(x); T.clair(x); assert.strictEqual(JSON.stringify(x), a, "la fiche n'est pas modifiée");
console.log("titres-clairs : tout est bon");
