// Chaque lieu a son propre numéro : 45 bars de Paris et 11 de Marseille portaient celui d'un autre, et leur carte ouvrait la fiche de l'autre bar.
const fs = require("fs"), path = require("path"), assert = require("assert");
let n = 0; const vus = {};
for (const f of fs.readdirSync(path.join(__dirname, "..")).filter((x) => /-places\.js$/.test(x))) {
  for (const m of fs.readFileSync(path.join(__dirname, "..", f), "utf8").matchAll(/\{ ?id: "([^"]+)"/g)) { n++; assert.ok(!vus[m[1]], m[1] + " deux fois (" + vus[m[1]] + ", " + f + ")"); vus[m[1]] = f; }
}
assert.ok(n > 300 && vus["bar-paris-b1"] && vus["bar-paris-1"], n + " lieux lus");
console.log("numéros des lieux : OK (" + n + " lieux)");
