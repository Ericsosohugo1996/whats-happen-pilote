// node tests/haut-de-page.test.js : à l'ouverture la page part du haut, mais ne remonte plus toute seule une fois l'écran touché (nav-back.js)
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "nav-back.js"), "utf8");
const a = src.indexOf('  ["touchstart"'), b = src.indexOf("  toTop();", a); assert(a > 0 && b > a);
for (const g of ["touchstart", "pointerdown", "wheel", "keydown"]) {
  const ecoute = {}; let monte = 0;
  const w = { addEventListener: (n, f) => { ecoute[n] = f; }, scrollTo: () => { monte++; } };
  const toTop = vm.runInNewContext("(function () {" + src.slice(a, b) + "return toTop; })()", { window: w, location: { hash: "" }, Date });
  toTop(); assert.strictEqual(monte, 1, "ouverture : en haut");
  ecoute[g](); toTop(); assert.strictEqual(monte, 1, g + " : la page ne bouge plus toute seule");
}
// « Retour » à l'accueil (goHome, home-v2.js) : en haut si l'écran a été touché avant la demande, pas s'il l'a été pendant l'attente des sorties
const v2 = fs.readFileSync(path.join(__dirname, "..", "home-v2.js"), "utf8"), ligne = /if \(!\(window\.__wzDernierGeste > window\.__wzDemande\)\) window\.scrollTo\(0, 0\);/.exec(v2); assert(ligne);
const va = (geste, demande) => { let n = 0; vm.runInNewContext(ligne[0], { window: { __wzDernierGeste: geste, __wzDemande: demande, scrollTo: () => { n++; } } }); return n; };
assert.strictEqual(va(100, 200), 1); assert.strictEqual(va(undefined, 200), 1); assert.strictEqual(va(300, 200), 0); assert.strictEqual(va(300, undefined), 1);
console.log("haut-de-page : OK");
// lien « ?ville=…&page=accueil » : l'accueil se redessine quand les sorties arrivent, la page ne remonte pas si elle a été touchée entre-temps (01/01/2027)
const lien = fs.readFileSync(path.join(__dirname, "..", "deeplink.js"), "utf8"), dl = fs.readFileSync(path.join(__dirname, "..", "data-loader.js"), "utf8");
assert(/var arrive = Date\.now\(\);/.test(lien) && /__wzDemandeDe = arrive;[\s\S]{0,400}open\(\);[\s\S]{0,40}__wzDemandeDe = 0;/.test(lien) && /demande = window\.__wzDemandeDe \|\| Date\.now\(\)/.test(dl));
