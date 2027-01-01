// première photo plus tôt sur un téléphone lent (janv. 2027) : ce qui n'est pas urgent ne passe plus devant
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const n = lire("nouveau/nouveau.js"), d = lire("data-loader.js"), h = lire("index.html");
const charge = (w, pos, route) => new Function("window", "S", "enRoute", n.match(/function charge\(\).*/)[0] + "return charge();")(w, () => ({ userPos: pos }), () => route);
assert.strictEqual(charge({ __wzDataLoading: true, __wzSortiesLa: true }, null, false), false, "sorties reçues : le moment est choisi sans attendre les lieux et les bars");
assert.strictEqual(charge({ __wzDataLoading: true, __wzSortiesLa: false }, null, false), true, "sorties pas encore là : on attend");
assert.strictEqual(charge({ __wzDataLoading: true, __wzSortiesLa: true }, null, true), true, "changement de ville : on attend les sorties de la nouvelle ville");
assert.strictEqual(charge({ __wzDataLoading: true, __wzSortiesLa: true }, { lat: 1, lng: 1 }, false), true, "autour d'une commune : plusieurs villes, on attend tout");
assert.strictEqual(charge({ __wzDataLoading: false }, null, false), false, "tout est là");
assert(/"wz-tonight" : charge\(\) \? "" : \["today"/.test(n));
// lieux et bars : jamais oubliés, seulement après la première photo (__wzApresPhoto part aussi au premier toucher, et au plus tard après 8 s)
assert(/window\.__wzApresPhoto\(ok\); else ok\(\)[^\n]*loadKey\("places", k\), loadKey\("bars", k\)/.test(d));
assert(d.indexOf("var villeDepart = backCity") < d.indexOf("var v = villeDepart"));
// les polices ne passent plus devant le bonhomme et les scripts
assert.strictEqual((h.match(/rel="preload" as="font"[^>]*fetchpriority="low"/g) || []).length, 2);
console.log("ok première photo");
