// « Aujourd'hui » juste sur les pages de villes (jour-exact.js). Lancer : node tests/jour-exact.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { titre } = require("../jour-exact.js");
assert.strictEqual(titre("2026-12-25", "2026-12-25"), "Aujourd’hui · vendredi 25 décembre"); assert.strictEqual(titre("2026-12-26", "2026-12-25"), "Demain · samedi 26 décembre");
assert.strictEqual(titre("2027-01-01", "2026-12-31"), "Demain · vendredi 1er janvier"); assert.strictEqual(titre("2026-12-27", "2026-12-25"), "Dimanche 27 décembre"); assert.strictEqual(titre("2026-12-24", "2026-12-25"), "");
// les mêmes mots que city-pages.js, sinon les titres changeraient sous les yeux du visiteur
const s = fs.readFileSync(path.join(__dirname, "../city-pages.js"), "utf8"), f = new Function(s.slice(s.indexOf("function addDays"), s.indexOf("function shortDate")) + "return dayLabel")();
for (let i = 0; i < 400; i++) { const d = new Date(Date.UTC(2026, 11, 25 + i)).toISOString().slice(0, 10); assert.strictEqual(titre(d, "2026-12-25"), f(d, "2026-12-25")); }
console.log("jour exact : OK");
