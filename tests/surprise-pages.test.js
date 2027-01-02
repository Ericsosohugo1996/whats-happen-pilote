// Ligne « Surprends-moi à X » : villes du site seulement (une clé de commune n'ouvrirait rien), adresse page=surprise, aucune idée promise. Lancer : node tests/surprise-pages.test.js
"use strict";
const assert = require("assert"), s = require("fs").readFileSync(require("path").join(__dirname, "..", "city-pages.js"), "utf8");
const ligne = /const surprise = (\(key, name\) => .*);\n/.exec(s); assert.ok(ligne);
const f = new Function("esc", "A", "return " + ligne[1])(String, require("../a-ville.js"));
assert.strictEqual(f("lehavre", "Le Havre"), "<p class=\"lead\">Tu hésites ? <a href=\"/?ville=lehavre&amp;page=surprise\">Surprends-moi au Havre</a></p>\n");
const appels = s.split("\n").filter((l) => l.includes("surprise(key, name)"));
assert.strictEqual(appels.length, 3); assert.ok(appels.filter((l) => l.includes("E.kind === \"ville\"")).length === 2, "jamais sur une page de commune ; la troisième est dans pilotPage, réservée aux villes");
console.log("surprise-pages : OK");
