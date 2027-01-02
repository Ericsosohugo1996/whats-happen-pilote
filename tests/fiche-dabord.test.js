// Lien vers une sortie (Google, partage) : la fiche s'ouvre dès que les scripts sont prêts, sans attendre les images, et l'accueil n'est pas montré avant elle (02/01/2027).
// Aucun accès réseau. Lancer : node tests/fiche-dabord.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const s = lire("share-event.js"), i = lire("index.html"), w = lire("warm-theme.js"), fin = s.slice(s.indexOf('var evId') > 0 ? s.indexOf('var evId') : 0);
assert(/addEventListener\("DOMContentLoaded", function \(\) \{ setTimeout\(start, 50\)/.test(s) && !/addEventListener\("load", function \(\) \{ setTimeout\(start/.test(fin), "la fiche n'attend plus les images");
// le voile : vraie fonction ready() de index.html, avec et sans lien
const a = i.indexOf("  function ready(){"), b = i.indexOf("window.__wzHomeReady=ready;"); assert(a > 0 && b > a);
const pret = (ev, vu, age) => new Function("document", "window", "location", "t0", i.slice(a, b) + "return ready();")(
  { body: { classList: { contains: (c) => c === "wz-v2" } }, getElementById: (id) => id === "splash-screen" ? null : { sheet: {} } }, { __wzLienVu: vu }, { search: ev ? "?ev=x&v=gap" : "?ville=gap" }, Date.now() - age);
assert.strictEqual(pret(false, 0, 100), true, "accueil : comme avant");
assert.strictEqual(pret(true, 0, 3000), false, "lien : le voile attend la fiche");
assert.strictEqual(pret(true, 1, 3000), true, "fiche ouverte, ou sortie retirée : le voile part");
assert.strictEqual(pret(true, 0, 9500), true, "jamais plus de 9 secondes");
assert(/window\.__wzLienVu = 1/.test(s.slice(s.indexOf("function fire()"), s.indexOf("function fire()") + 500)) && /__wzLienVu && Date\.now\(\) - t0 < 9000/.test(w));
assert(/#view-detail:not\(\.hidden\)\) #unified-explore-btn\{display:none !important\}/.test(i) && /majFiche\(e\); \} catch/.test(lire("route-modes.js")));
console.log("fiche-dabord : tout est bon");
