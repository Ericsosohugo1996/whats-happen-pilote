// iPhone : l'accueil se voyait derrière les écrans plein écran, sous la barre de Safari (vu par Eric le 31/12/2026)
const assert = require("assert"), fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const regle = /body:has\(> :is\(([^)]*)\)([^{]*)\) > main\{visibility:hidden;transition:visibility 0s \.25s\}/.exec(lire("nouveau/ecrans.css"));
assert.ok(regle, "règle présente dans nouveau/ecrans.css");
// un écran fermé qui reste dans la page ne doit jamais laisser l'accueil caché
assert.ok(regle[2].includes(':not([style*="display: none"])') && regle[2].includes(":not(.hidden)"));
for (const [f, id] of [["bars-publish.js", "wz-bars"], ["nouvel-an.js", "wz-ny-ov"], ["noel.js", "wz-nl-ov"], ["halloween.js", "wz-hw-ov"], ["decouvrir.js", "wz-dc"]]) {
  assert.ok(regle[1].split(",").includes("#" + id)); assert.ok(new RegExp('getElementById\\("' + id + '"\\);[^\\n]*style\\.display = "none"').test(lire(f)), f + " : fermé par display none");
}
console.log("accueil derrière un écran : bon");
