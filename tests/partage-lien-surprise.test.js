// Le lien d'un partage est écrit dans le texte, jamais à part : sinon WhatsApp sur iPhone envoie le message sans l'affiche.
// Lancer :  node tests/partage-lien-surprise.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
for (const [f, combien] of [["idea.js", 3], ["nouveau/surprise.js", 1]]) {
  const appels = fs.readFileSync(path.join(__dirname, "..", f), "utf8").match(/navigator\.share\(\{[^}]*\}\)/g) || [];
  assert.strictEqual(appels.length, combien, f + " : nombre de partages");
  for (const a of appels) { assert.ok(!/\burl:/.test(a), f + " : lien donné à part, " + a); assert.ok(/\+ url \}/.test(a), f + " : lien absent du texte, " + a); }
}
console.log("Partages : lien dans le texte, tests réussis");
