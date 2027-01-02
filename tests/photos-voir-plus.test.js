// cartes cachées derrière « Voir plus de sorties » : leurs photos partent avant le toucher, sans attendre tout de suite à l'ouverture. Lancer : node tests/photos-voir-plus.test.js
const assert = require("assert"), fs = require("fs"), path = require("path");
const js = fs.readFileSync(path.join(__dirname, "..", "nouveau", "nouveau.js"), "utf8");
const bloc = /new IntersectionObserver\(function \(l\) \{\s*(if \(bouge[\s\S]*?)\n\s*\}, \{ rootMargin: "900px 0px" \}\)\.observe\(more\)/.exec(js);
assert(bloc, "le bouton « Voir plus de sorties » n'est plus surveillé");
const carte = (cachee) => { const i = { loading: "lazy" }; return { offsetParent: cachee ? null : {}, i }; };
const jouer = new Function("l", "bouge", "$$", "$", bloc[1]);
const essai = (bouge, visible) => { const c = [0, 0, 0, 1, 1, 1, 1, 1, 1, 1].map(carte); jouer([{ isIntersecting: visible }], bouge, () => c, (s, x) => x.i); return c.map((x) => (x.i.loading === "eager" ? 1 : 0)).join(""); };
assert.strictEqual(essai(true, true), "0001111100");   // cinq photos cachées, pas plus
assert.strictEqual(essai(false, true), "0000000000");  // rien avant le premier défilement : la première photo passe d'abord
assert.strictEqual(essai(true, false), "0000000000");
console.log("photos « Voir plus » : tout est bon");
