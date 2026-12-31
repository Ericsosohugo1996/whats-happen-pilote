// Ajout des lieux essentiels à la liste (photo-verifiee.js) : même résultat que la règle écrite simplement, et comparaisons gardées en mémoire.
// Aucun accès réseau. Lancer :  node tests/lieux-essentiels-liste.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "photo-verifiee.js"), "utf8");
const a = src.indexOf("  var VOULUS = {}"), b = src.indexOf("  function verified(ev)", a); assert(a > 0 && b > a);
const pli = (t) => String(t || "").toLowerCase(); let compares = 0;
const memeLieu = (p, near) => { compares++; return near.some((e) => Math.abs(e.lat - p.lat) < 0.002 && pli(e.title).split(" ")[0] === pli(p.title).split(" ")[0]); };
const ESS = {}, addEss = new Function("ESS", "pli", "memeLieu", src.slice(a, b) + "; return addEss;")(ESS, pli, memeLieu);
function simple(list) {   // la règle : ni même numéro, ni même nom dans la ville, ni même lieu tout près
  const add = [];
  Object.keys(ESS).forEach((c) => (ESS[c] || []).forEach((p) => {
    if (!list.some((e) => e && (e.id === p.id || (e.city === c && pli(e.title) === pli(p.title)))) && !memeLieu(p, list.filter((e) => e && e.isPlace && e.city === c))) add.push(p);
  }));
  return list.concat(add);
}
let g = 7; const h = (n) => (g = (g * 16807) % 2147483647) % n;   // hasard toujours identique
const lieu = (i, isPlace) => ({ id: "n" + h(60), title: ["Musée", "Parc", "Tour", "Pont"][h(4)] + " " + h(25), city: ["paris", "lyon"][h(2)], lat: 48 + h(20) / 1000, isPlace, i });
for (let tour = 0; tour < 200; tour++) {
  ESS.paris = Array.from({ length: h(12) }, (_, i) => lieu(i, true)); if (h(2)) ESS.lyon = Array.from({ length: h(8) }, (_, i) => lieu(i, true)); else delete ESS.lyon;
  const list = Array.from({ length: h(40) }, (_, i) => (h(15) ? lieu(i, !!h(2)) : null));
  for (let k = 0; k < 4; k++) {
    assert.deepStrictEqual(addEss(list), simple(list));
    if (h(2)) list.push(lieu(99, true)); else if (list.length) list.splice(h(list.length), 1);   // la liste change entre deux appels
  }
}
console.log("ok — 800 listes : même résultat que la règle simple, dans le même ordre");
ESS.lyon = null; ESS.paris = [{ id: "z1", title: "Musée neuf", city: "paris", lat: 1 }]; const l = [{ id: "a", title: "Parc 1", city: "paris", lat: 48, isPlace: true }];
compares = 0; addEss(l); addEss(l.slice()); assert.strictEqual(compares, 1); l.push({ id: "b", title: "Musée 3", city: "paris", lat: 1, isPlace: true });
assert.strictEqual(addEss(l).length, 2); assert.strictEqual(compares, 2);
console.log("ok — lieux inchangés : rien n'est comparé une deuxième fois ; un lieu de plus : tout est revu");
