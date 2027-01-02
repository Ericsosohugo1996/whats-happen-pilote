// Ce que app.js sait de chaque ville part en petits fichiers (alleger.js, parVille) : la ville demandée avant l'accueil, les autres après. Rien de perdu, rien en double.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert"), A = require("../alleger.js"), R = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(R, "app.js"), "utf8"), { code, fichiers } = A.parVille(src);
const NOMS = ["SEED_EVENTS", "CITY_INFO", "LANDMARK_INFO", "CITY_MARKETS", "LANDMARK_SCENES", "PLACE_EVENTS", "MARKET_EVENTS"];
const bout = (c, a, b) => { const i = c.indexOf(a), j = c.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return c.slice(i, j + b.length); };
// seulement les listes de app.js et ce qui en fait des lieux et des marchés
const extrait = (c) => [(/^const __wzD = .*$/m.exec(c) || [""])[0], bout(c, "const CITIES = {", "\n};").replace(/region: ?R_\w+/g, 'region: ""').replace(/\bR_\w+/g, '""'),
  ...["SEED_EVENTS", "LANDMARK_SCENES", "LANDMARK_INFO", "CITY_INFO", "CITY_MARKETS"].map((n) => { const l = new RegExp("^const " + n + " = __wzD.*$", "m").exec(c); return l ? l[0] : bout(c, "\nconst " + n + " = ", n === "SEED_EVENTS" ? "\n];" : "\n};"); }),
  bout(c, "function buildPlaceEvents(", "const PLACE_EVENTS = buildPlaceEvents();"), bout(c, "function buildMarketEvents(", "const MARKET_EVENTS = buildMarketEvents();")].join("\n");
const lire = (ctx) => JSON.parse(vm.runInContext("JSON.stringify({" + NOMS.join(",") + "})", ctx));
function telephone(c, avant, apres) {
  let rendus = 0; const ctx = vm.createContext({ console, state: { city: avant || "paris", userPos: null }, __hasPickedCity: true, renderDiscover: () => { rendus++; } }); ctx.window = ctx;
  if (avant) vm.runInContext(avant === "tout" ? fichiers[A.VILLES] : fichiers["villes/" + avant + ".js"], ctx);
  vm.runInContext(extrait(c), ctx); const debut = lire(ctx); (apres || []).forEach(() => vm.runInContext(fichiers[A.VILLES], ctx)); return { debut, fin: lire(ctx), rendus };
}
const trie = (o) => { const r = {}; NOMS.forEach((n) => { r[n] = Array.isArray(o[n]) ? o[n].map((e) => JSON.stringify(e)).sort() : Object.keys(o[n]).sort().map((k) => k + JSON.stringify(o[n][k])); }); return r; };
const vrai = telephone(src).fin, attendu = trie(vrai);
assert.ok(vrai.SEED_EVENTS.length > 200 && vrai.PLACE_EVENTS.length > 50 && vrai.MARKET_EVENTS.length > 100);
for (const v of ["paris", "lyon", "aix", "cherbourg"]) {
  const t = telephone(code, v, [1, 2]);   // deux fois : la seconde ne doit rien ajouter
  for (const n of ["SEED_EVENTS", "PLACE_EVENTS", "MARKET_EVENTS"]) assert.deepStrictEqual(t.debut[n], vrai[n].filter((e) => e.city === v), v + " complète dès le départ : " + n);
  assert.deepStrictEqual(trie(t.fin), attendu, v + " : tout y est ensuite, une seule fois");
  assert.strictEqual(t.rendus, 0, "l'écran de la ville n'est pas refait");
}
assert.deepStrictEqual(trie(telephone(code, "tout").debut), attendu, "lien, position : tout dès le départ");
assert.deepStrictEqual(trie(telephone(code, "", [1]).fin), attendu, "aucune ville connue : tout arrive ensuite");
assert.ok(!/SEED_EVENTS = \[/.test(code) && code.length < src.length * 0.75);
const connues = new Set(/concat\("([^"]*)"\.split/.exec(code)[1].split(" ")); vrai.SEED_EVENTS.concat(vrai.PLACE_EVENTS).forEach((e) => assert.ok(connues.has(e.city), e.city));
assert.strictEqual(A.parVille("sans liste").code, "sans liste");

// la balise de index.html : quel fichier, pour quelle adresse
const balise = /<script id="wz-ville">([\s\S]*?)<\/script>\n/.exec(fs.readFileSync(path.join(R, "index.html"), "utf8"))[1].replace("<\\/script>", "FIN");
const demande = (search, hash, garde) => { let d = ""; vm.runInNewContext(balise, { window: {}, URLSearchParams, location: { search, hash: hash || "" }, localStorage: { getItem: () => garde ? JSON.stringify(garde) : null }, document: { write: (h) => { d = /src="min\/([^"]+)\.js"/.exec(h)[1]; } } }); return d; };
assert.strictEqual(demande("?ville=paris&page=accueil"), "villes/paris"); assert.strictEqual(demande("", "", { city: "lyon" }), "villes/lyon"); assert.strictEqual(demande("?ville=paris", "", { city: "lyon", pos: true }), "villes/paris");
assert.strictEqual(demande("", "", { city: "lyon", pos: true }), "app-villes"); assert.strictEqual(demande("?ev=x&v=paris"), "app-villes"); assert.strictEqual(demande("?ev=dt-1a-2b&v=paris&d=2027-01-08"), "villes/paris"); assert.strictEqual(demande("?ev=dt-1&v=paris&surprise=1"), "app-villes"); assert.strictEqual(demande("?ev=dt-1"), "app-villes"); assert.strictEqual(demande("", "#evenement"), "app-villes"); assert.strictEqual(demande("?intro=1"), "app-villes");
assert.strictEqual(demande(""), ""); assert.strictEqual(demande('?ville="><x>'), "");
console.log("villes-apres : OK (" + Object.keys(fichiers).length + " fichiers)");
