// Titres et résumés des pages de villes pour Google (city-pages.js, a-ville.js). Lancer : node tests/titres-villes.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), A = require("../a-ville.js");
for (const [nom, a, de] of [["Lyon", "à Lyon", "de Lyon"], ["Le Havre", "au Havre", "du Havre"], ["Les Sables-d'Olonne", "aux Sables-d'Olonne", "des Sables-d'Olonne"], ["La Rochelle", "à La Rochelle", "de La Rochelle"],
  ["Agen", "à Agen", "d’Agen"], ["Évreux", "à Évreux", "d’Évreux"], ["Hyères", "à Hyères", "d’Hyères"], ["Lens", "à Lens", "de Lens"]]) { assert.strictEqual(A.a(nom), a); assert.strictEqual(A.de(nom), de); }
const s = fs.readFileSync(path.join(__dirname, "../city-pages.js"), "utf8"), bout = (d, f) => { const i = s.indexOf(d); assert.ok(i >= 0, d); return s.slice(i, s.indexOf(f, i)); };
const { rubriques, enTitre } = new Function(bout("const CAT_PLURAL", "const nFr").replace(/const longDate.*\n/, "") + "return { rubriques, enTitre };")();
const l = (o) => Object.entries(o).flatMap(([category, n]) => Array.from({ length: n }, () => ({ category })));
assert.strictEqual(enTitre(l({ "Marché": 40, "Spectacles": 9, "Expo": 5, "Musique": 4, "Divers": 50 })), "Concerts, expos, spectacles");   // même ordre chaque nuit
assert.strictEqual(enTitre(l({ "Marché": 40, "Musique": 2 })), "Marchés");            // deux concerts sur 42 sorties : pas dans le titre
assert.strictEqual(enTitre(l({ "Musique": 1, "Famille": 2 })), "Concerts, famille");  // petite commune
assert.strictEqual(enTitre(l({ "Divers": 6 })), "");
assert.deepStrictEqual(rubriques(l({ "Marché": 4, "Expo": 6, "Divers": 9 })), ["expositions", "marchés"]);   // jamais une rubrique absente
// petites communes : 8 sorties variées ouvrent une page, 8 fois le même marché non
const { variee } = new Function("const nameKey = (x) => x;" + bout("const variee", "\n") + "; return { variee };")(), huit = (f) => Array.from({ length: 8 }, (_, i) => f(i));
assert.ok(variee(huit((i) => ({ title: "S" + i, category: i % 2 ? "Musique" : "Divers" }))));
assert.ok(!variee(huit(() => ({ title: "Loto", category: "Famille" }))) && !variee(huit((i) => ({ title: "S" + i, category: i < 5 ? "Marché" : "Expo" }))));
// petite commune : 5 sorties ouvrent une page si 4 titres sont différents et 3 ne sont ni des marchés ni des « Divers »
const { petite } = new Function("const nameKey = (x) => x;" + bout("const petite", "\n") + "; return { petite };")(), cinq = (c) => c.map((x, i) => ({ title: "S" + i, category: x }));
assert.ok(petite(cinq(["Musique", "Expo", "Famille", "Marché", "Divers"])) && !petite(cinq(["Musique", "Expo", "Marché", "Marché", "Divers"])) && !petite(cinq(["Musique", "Expo", "Famille"])));
assert.ok(!petite([1, 2, 3, 4, 5].map(() => ({ title: "Même atelier", category: "Famille" }))));
assert.ok(!/concerts, expositions, spectacles, marchés, soirées\. Ce soir/.test(s) && !/" à " \+ (esc\()?name/.test(s));
console.log("titres des villes : OK");
