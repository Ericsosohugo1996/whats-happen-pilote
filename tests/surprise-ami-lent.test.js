// Surprise reçue d'un ami sur un réseau lent : la sortie ne s'affiche jamais avant l'enveloppe (share-event.js, home-v2.js). 2 janvier 2027.
// Lancer :  node tests/surprise-ami-lent.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), src = lire("share-event.js");
const m = /function enveloppe\(\) \{ return [^\n]*?; \}/.exec(src); assert.ok(m, "la fonction enveloppe() a changé de place");
const prete = (fermee, w, age) => new Function("fermee", "window", "t0", m[0] + "return enveloppe();")(fermee, w, Date.now() - age);
assert.strictEqual(prete(false, {}, 0), true, "un lien ordinaire n'attend rien");
assert.strictEqual(prete(true, {}, 5000), false, "aucun des deux fichiers : on attend");
assert.strictEqual(prete(true, { __wzEnveloppe() {} }, 5000), false, "idea.js manque encore");
assert.strictEqual(prete(true, { __wzEnveloppe() {}, __wzSurpriseApi: {} }, 5000), true, "les deux sont là : l'enveloppe");
assert.strictEqual(prete(true, {}, 31000), true, "jamais plus de 30 s : la fiche plutôt que rien");
assert.ok(/la\(\) && enveloppe\(\) \|\| ailleurs\(\)/.test(src), "l'ouverture attend l'enveloppe");
const chemins = /\["min\/nouveau\/surprise\.js", "min\/idea\.js"\]/; assert.ok(chemins.test(src));
assert.ok(lire("plus-tard.js").includes('"min/nouveau/surprise.js"') && lire("home-v2.js").includes('s.src="min/idea.js"'), "mêmes adresses : les fichiers ne sont pas téléchargés deux fois");
console.log("Surprise reçue sur un réseau lent : tests réussis");
