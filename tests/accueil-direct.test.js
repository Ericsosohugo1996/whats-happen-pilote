// Ouverture de l'accueil : rien d'inutile avant la première photo (30/12/2026). Lancer :  node tests/accueil-direct.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), R = path.join(__dirname, "..");
const lire = (f) => fs.readFileSync(path.join(R, f), "utf8"), L = Object.values(require("../lots.js")).flat(), tard = lire("plus-tard.js");
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };
test("l'ancien écran d'arrivée n'est plus construit : ni drapeaux, ni photo de ville, ni tri de toutes les sorties", () => {
  const s = lire("arrival-screen.js"); assert(!/flagcdn|arrival-tonight|__exploreRender/.test(s));
  const vus = []; const w = { window: {}, state: { userPos: null, city: "lyon" }, document: { getElementById: (i) => ({ remove: () => vus.push(i) }), addEventListener() {} } };
  vm.runInNewContext(s + "\n__exploreSavedCity = 'paris'; __exploreSavedUserPos = 7; __arrivalShow();", w);
  assert.deepStrictEqual(vus, ["arrival-screen-overlay", "arrival-back-floating", "explore-city-badge"]);
  assert.strictEqual(w.state.city + w.state.userPos, "paris7");   // on retrouve sa ville et sa position
});
test("« Explorer », l'inscription d'un bar et « Découvrir Whazup » : après l'accueil, dans l'ordre", () => {
  for (const f of ["arrival-explorer.js", "bars-inscription.js", "decouvrir.js"]) { assert(!L.includes(f), f); assert(tard.includes('"min/' + f + '"'), f); }
  assert(tard.indexOf("min/bars-publish.js") < tard.indexOf("min/bars-inscription.js")); assert(tard.includes('"__exploreOpen"')); });
test("idea.js et la liste des photos attendent la première photo, ou le premier toucher", () => {
  const d = lire("data-loader.js"); assert(/__wzApresPhoto\(f\)/.test(lire("home-v2.js"))); assert(/window\.__wzParisTete \|\| window\.__wzSansVille \? new Promise/.test(d)); assert(/addEventListener\("pointerdown", partir/.test(d));
  assert(/Date\.now\(\) - vu > 1500 \|\| Date\.now\(\) - depart > 8000/.test(d)); });   // jamais plus longtemps
test("juste après minuit : les sorties du soir ne sont pas prises pour des sorties déjà passées ; sans carte prête, rien n'attend", () => {
  const d = lire("data-loader.js"); assert(/now = mn < 20 \? "00:00" : h\(20\)/.test(d)); assert(/then\(function \(\) \{ if \(!window\.__wzTete\) partir\(\); \}\)/.test(d)); });
test("la photo de l'ancien bandeau de ville n'est plus demandée : la règle passe devant toutes celles qui le remontrent", () => {
  // poids d'un sélecteur : [identifiants, classes] ; le 31/12, « #locate-bar-photo » seul perdait contre home-polish.js et la photo partait quand même
  const poids = (x) => (x.match(/#/g) || []).length * 100 + (x.match(/\./g) || []).length, regles = (f) => [...lire(f).matchAll(/([^{},"/]*locate-bar-photo[^{},:]*)\{([^}]*)\}/g)];
  const cache = regles("index.html").filter((r) => /display:none !important/.test(r[2])).map((r) => poids(r[1])), montre = ["home-polish.js", "home-v2.css", "styles.css", "light-theme.css"].flatMap(regles).filter((r) => /display:\s*(flex|block)\s*!important/.test(r[2])).map((r) => poids(r[1]));
  assert(cache.length === 1 && montre.length >= 1 && cache[0] > Math.max(...montre), cache + " / " + montre); });
test("position refusée : on reste au choix de la ville, sans fenêtre d'alerte ; position donnée : la ville est choisie", () => {
  assert(!/closest\("#btn-geoloc"\)/.test(lire("bonhomme-banner.js"))); const a = lire("app.js"); assert(!/alert\("Position indisponible/.test(a));
  const i = a.indexOf("function __nearMeShow"); assert(/__hasPickedCity = true/.test(a.slice(i, i + 900))); });
console.log(n + " tests réussis");
