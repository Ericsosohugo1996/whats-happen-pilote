// Une adresse connue à peu près seulement (« approx: true ») : ni distance ni temps dans Surprends-moi et « Une idée ? ». 2 janvier 2027.
// Lancer :  node tests/distance-approx.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const S = lire("nouveau/surprise.js"), I = lire("idea.js"), f = (s, n) => { const m = new RegExp("\n  function " + n + "\\([^\n]*\n").exec(s); assert.ok(m, n + " a changé de place"); return m[0]; };
const de = (pos) => new Function("moi", f(S, "far") + f(S, "dist") + f(S, "aKm") + f(S, "velo") + f(S, "tropJuste") + "function api(){} return { dist: dist, aKm: aKm, velo: velo };")(() => pos);
for (const pos of [true, false]) { const a = de(pos);
  assert.strictEqual(a.dist({ distance: 3, approx: true }), ""); assert.strictEqual(a.velo({ distance: 3, approx: true }), ""); assert.strictEqual(a.aKm({ km: 3, ev: { approx: true } }), "");
  assert.ok(/3\u00a0km/.test(a.dist({ distance: 3 })) && /^ · .*3\u00a0km/.test(a.aKm({ km: 3, ev: {} })), "sinon la distance reste écrite"); }
const aller = new Function(f(I, "aller") + "return aller;")();
assert.strictEqual(aller({ distance: 1, approx: true }), ""); assert.strictEqual(aller({ distance: 1 }), "10 min à pied"); assert.strictEqual(aller({ distance: 4.2 }), "4,2 km");
console.log("Distances quand l'adresse est approximative : tests réussis");
