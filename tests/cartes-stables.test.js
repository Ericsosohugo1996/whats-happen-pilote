// « À ne pas manquer » : une carte déjà montrée ne change pas de place quand la suite des sorties arrive (vidéo d'Eric, 31/12/2026). Lancer : node tests/cartes-stables.test.js
const assert = require("assert"), fs = require("fs"), path = require("path");
const s = fs.readFileSync(path.join(__dirname, "..", "nouveau", "nouveau.js"), "utf8"), a = s.indexOf("  var montrees = "), b = s.indexOf("  function best(p) {");
assert(a > 0 && b > a);
const etat = { city: "paris", selectedCategories: new Set() }, passees = new Set(), annulees = new Set(); let q = "";
const F = new Function("window", "WzSelection", "S", "query", s.slice(a, b) + "return { retenir: retenir, gardees: gardees };")({ __wzIsoDay: () => "2026-12-31" }, { passee: (e) => passees.has(e.id), note: (e) => annulees.has(e.id) ? null : 1 }, () => etat, () => q);
const E = (id) => ({ id, date: "2026-12-31" }), ids = (l) => l.map((e) => e.id).join(""), A = E("A"), B = E("B"), C = E("C"), D = E("D"), T = "wz-tonight";
F.retenir(T, [A, B, C]);
assert.strictEqual(ids(F.gardees([A, B, C, D], T, [B, A, D, C])), "ABCD", "l'ordre montré est gardé, la nouvelle va au bout");
assert.strictEqual(ids(F.gardees([A, C, D], T, [C, A, D])), "ACD", "disparue des sorties reçues");
passees.add("A"); assert.strictEqual(ids(F.gardees([A, B, C, D], T, [B, D])), "BCD", "déjà commencée"); passees.clear();
annulees.add("B"); assert.strictEqual(ids(F.gardees([A, B, C, D], T, [D, A])), "ACD", "annulée"); annulees.clear();
assert.strictEqual(ids(F.gardees([A, B, C, D], "tomorrow", [D, A])), "DA", "autre moment : choix neuf");
q = "jazz"; assert.strictEqual(ids(F.gardees([A, B, C, D], T, [D, A])), "DA", "recherche : choix neuf"); q = "";
F.retenir("tomorrow", [B, A]); assert.strictEqual(ids(F.gardees([A, B], "tomorrow", [A, B, D])), "BAD");
console.log("cartes-stables : tout est bon");
