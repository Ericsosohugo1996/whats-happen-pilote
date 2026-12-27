// Liste refaite : une photo déjà chargée est remise en place sans rechargement (data-loader.js). Aucun accès réseau. Lancer :  node tests/liste-refaite.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "data-loader.js"), "utf8");
const a = src.indexOf("  var pretes = new Map();"), b = src.indexOf("  function prep(img)", a); assert(a > 0 && b > a);
const { done, reprendre, pretes } = new Function(src.slice(a, b) + "; return { done: done, reprendre: reprendre, pretes: pretes };")();
let ecrits = [];
function image(attrs, o) {
  const m = new Map(Object.entries(attrs)), i = { complete: true, naturalWidth: 800, isConnected: true, parentNode: { replaceChild(n, v) { this.mis = n; n.isConnected = true; v.isConnected = false; } }, classes: new Set() };
  i.classList = { add: (c) => i.classes.add(c), remove: (c) => i.classes.delete(c) };
  Object.defineProperty(i, "attributes", { get: () => [...m].map(([name, value]) => ({ name, value })) });
  i.getAttribute = (n) => (m.has(n) ? m.get(n) : null); i.hasAttribute = (n) => m.has(n); i.removeAttribute = (n) => { ecrits.push(n); m.delete(n); }; i.setAttribute = (n, v) => { ecrits.push(n); m.set(n, v); };
  return Object.assign(i, o);
}
const vieille = image({ src: "photos-local/1.webp", alt: "Orelsan", referrerpolicy: "no-referrer", loading: "eager" }, { _wz: { k: "640|u" } });
done(vieille); assert(vieille.classes.has("wz-in"));
const neuve = () => image({ src: "https://x.fr/u.jpg", alt: "Orelsan, Paris", referrerpolicy: "no-referrer", loading: "lazy" });
assert.strictEqual(reprendre(neuve(), "640|u"), false);   // encore affichée ailleurs : on n'y touche pas
vieille.isConnected = false; let n = neuve(); ecrits = [];
assert.strictEqual(reprendre(n, "640|u"), true); assert.strictEqual(n.parentNode.mis, vieille);
assert.deepStrictEqual(ecrits, ["alt"]);   // adresse et « referrerpolicy » jamais réécrits : la photo serait relue
assert.strictEqual(vieille.getAttribute("src"), "photos-local/1.webp");
vieille.classes.clear(); done(vieille); assert(!vieille.classes.has("wz-in"));   // pas de second fondu
vieille.isConnected = false; vieille.naturalWidth = 0; assert.strictEqual(reprendre(neuve(), "640|u"), false);   // photo cassée : chemin habituel
assert.strictEqual(reprendre(neuve(), "1000|u"), false);   // la grande image de la fiche ne reprend pas la petite
for (let i = 0; i < 200; i++) done(image({}, { _wz: { k: "k" + i } })); assert.strictEqual(pretes.size, 80);
console.log("ok — photos déjà chargées reprises telles quelles, 80 au plus");
