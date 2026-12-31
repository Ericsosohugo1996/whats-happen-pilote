// L'alerte tempête reste visible quand la fiche charge son texte entier (31/12/2026). Lancer :  node tests/alerte-texte-entier.test.js
"use strict";
const assert = require("assert"), s = require("fs").readFileSync(require("path").join(__dirname, "..", "fiche-texte.js"), "utf8");
const d = s.indexOf("function alerte("), alerte = (desc, entier) => new Function("COMPLETS", s.slice(d, s.indexOf("  var bouton = null", d)) + "return alerte;")({ a: entier })({ id: "a", description: desc });
const p = "Parc fermé le 1er janvier à cause de la tempête Éric, par décision de la Ville de Paris.";
assert.strictEqual(alerte(p + "\n\nTexte court.", "Texte entier."), p + "\n\n"); assert.strictEqual(alerte(p + "\n\nCourt", p + "\n\nEntier"), "", "jamais deux fois");
assert.strictEqual(alerte("Tempête annoncée le 1er janvier : vérifie.\n\nx", "y"), "Tempête annoncée le 1er janvier : vérifie.\n\n"); assert.strictEqual(alerte("Fortes pluies annoncées le 1er janvier : vérifie.\n\nx", "y"), "Fortes pluies annoncées le 1er janvier : vérifie.\n\n");
assert.strictEqual(alerte("Un chapô.\n\nSuite", "Autre texte"), "", "les autres fiches ne changent pas"); assert.strictEqual(alerte(undefined, "y"), "");
assert(/alerte\(ev\) \+ COMPLETS/.test(s)); console.log("6 situations bonnes");
