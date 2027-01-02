// Détail d'un souvenir : la place de la photo est gardée avant son arrivée, les boutons ne descendent pas sous le doigt (souvenirs.js). 2 janvier 2027.
// Lancer :  node tests/souvenir-place-photo.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), src = fs.readFileSync(path.join(__dirname, "..", "souvenirs.js"), "utf8");
const m = /  function formeConnue\(url\) \{[\s\S]*?\n  \}\n/.exec(src); assert.ok(m, "formeConnue() a changé de place");
const forme = (images) => new Function("document", m[0] + "return formeConnue('u');")({ images }), im = (u, w, h) => ({ naturalWidth: w, naturalHeight: h, getAttribute: () => u });
assert.strictEqual(forme([]), "auto 1 / 1", "photo inconnue : un carré en attendant"); assert.strictEqual(forme([im("u", 0, 0)]), "auto 1 / 1", "vignette pas encore arrivée");
assert.strictEqual(forme([im("autre", 10, 20), im("u", 1200, 900)]), "1200 / 900", "vignette à l'écran : sa vraie forme");
assert.ok(src.includes("aspect-ratio:' + formeConnue(s.photoUrl) + '") && src.includes('photo.style.aspectRatio = "auto"'), "et rien de gardé si la photo est perdue");
console.log("Place de la photo d'un souvenir : tests réussis");
