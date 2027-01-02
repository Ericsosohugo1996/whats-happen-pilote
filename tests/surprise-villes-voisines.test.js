// Surprends-moi sans position : une sortie de la ville voisine compte aussi, jusqu'à 25 km, comme avec une position (idea.js, pool). 2 janvier 2027.
// Lancer :  node tests/surprise-villes-voisines.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), src = fs.readFileSync(path.join(__dirname, "..", "idea.js"), "utf8");
const m = /      var vois = !state\.userPos[\s\S]*?S\.loin \|\| 20\)\) return;\n/.exec(src); assert.ok(m, "le tri des villes voisines a changé de place");
const garde = new Function("ev", "S", "state", "window", "km", "var nb = null, ref = {}, haversineKm = function () { return km; };" + m[0] + "return true;");
const hyeres = (S, km, ev, pos, voisines) => !!garde(Object.assign({ city: "toulon" }, ev), S, { city: "hyeres", userPos: pos ? {} : null, radiusKm: 20 }, { __wzNeighbors: () => voisines || [] }, km);
const SUR = { loin: 25 }, RECH = { large: true };
assert.ok(hyeres(SUR, 16), "un match à Toulon, à 16 km de Hyères"); assert.ok(hyeres(SUR, 25)); assert.ok(!hyeres(SUR, 26), "au-delà de 25 km : non");
assert.ok(hyeres(SUR, 16, {}, true), "pareil avec une position");
assert.ok(!hyeres(SUR, 5, { isPlace: true }) && !hyeres(SUR, 5, { isBar: true }), "les lieux et les bars des voisines : toujours non");
assert.ok(!hyeres(RECH, 16, {}, false, ["toulon"]) && hyeres(RECH, 14, {}, false, ["toulon"]) && !hyeres(RECH, 14), "la recherche ne change pas : villes voisines choisies, 15 km");
assert.ok(!hyeres({}, 5, {}, false, ["toulon"]), "les autres écrans ne changent pas");
console.log("Surprends-moi, villes voisines : tests réussis");
