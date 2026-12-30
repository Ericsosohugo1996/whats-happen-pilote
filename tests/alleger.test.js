// Les scripts allégés (min/) demandés par l'accueil existent, et l'accueil ne demande plus deux versions du même script.
const fs = require("fs"), path = require("path"), assert = require("assert"), A = require("../alleger.js"), R = path.join(__dirname, "..");
const l = A.liste(R), html = fs.readFileSync(path.join(R, "index.html"), "utf8");
assert.ok(l.length > 60 && l.includes("app.js") && l.includes("home-v2.js"));
for (const f of l) { assert.ok(fs.existsSync(path.join(R, f)), "original absent : " + f); const m = path.join(R, "min", f); assert.ok(fs.existsSync(m), "min/" + f + " absent : lancer node alleger.js"); assert.ok(fs.statSync(m).size <= fs.statSync(path.join(R, f)).size + 200, f); assert.ok(!html.includes('src="' + f + '"'), "demandé deux fois : " + f); }
assert.ok(fs.readFileSync(path.join(R, ".github/workflows/empreinte.yml"), "utf8").includes("esbuild@" + A.VERSION), "version d'esbuild différente dans empreinte.yml");
// sorties saisies à la main déjà passées : mises à part, jamais perdues
{
  const vm = require("vm"), app = fs.readFileSync(path.join(R, "app.js"), "utf8"), lire = (c) => { const a = c.indexOf("const SEED_EVENTS = ["); return vm.runInNewContext("(" + c.slice(a + 20, c.indexOf("\n];", a) + 2) + ")", {}); };
  const jour = "2026-12-21", tout = lire(app), t = A.trier(app, jour), garde = lire(t.code), passe = vm.runInNewContext("([" + t.passe.join(",") + "])", {}), cle = (l) => l.map((e) => JSON.stringify(e)).sort().join("\n");
  assert.ok(cle(garde.concat(passe)) === cle(tout) && passe.length > 200, "aucune sortie perdue ni modifiée");
  assert.ok(passe.every((e) => e.date < jour) && garde.every((e) => !e.date || e.date >= jour || e.dateFin || e.dateEnd));
  const villes = new Set((/__wzVillesPasse = "([^"]*)"/.exec(t.code) || ["", ""])[1].split(" ")); assert.ok(passe.every((e) => villes.has(e.city)));
  assert.strictEqual(A.lundi("2026-12-26T12:00:00Z"), "2026-12-21"); assert.strictEqual(A.lundi("2026-12-28T00:10:00Z"), "2026-12-28"); assert.strictEqual(A.trier("sans liste", jour).code, "sans liste");
  const pt = fs.readFileSync(path.join(R, "plus-tard.js"), "utf8"); assert.ok(pt.includes("min/app-passe.js") && !html.includes("app-passe.js"));
  for (const m of pt.matchAll(/"(min\/[^"]+)"/g)) assert.ok(!html.includes('"' + m[1] + '"'), m[1] + " chargé deux fois");
}
// traductions : absentes de min/app.js tant que le site est en français seulement (lang-fr.js), gardées sinon ; le reste du fichier ne change pas
{
  const app = fs.readFileSync(path.join(R, "app.js"), "utf8"), fr = '<script src="min/lang-fr.js"></script>', c = A.sansTraductions(app, fr), corps = (x) => x.split("\n").length;
  assert.strictEqual(A.sansTraductions(app, ""), app);
  assert.ok(/^const TRANSLATIONS = \{\};\s*$/m.test(c) && /^const CITY_INFO_EN = \{\};\s*$/m.test(c) && corps(c) < corps(app) - 600);
  new (require("vm").Script)(c);
  for (const n of ["CITY_INFO", "SEED_EVENTS", "CITIES"]) { const p = (x) => { const a = x.indexOf("\nconst " + n + " ="); assert.ok(a > 0, n); return x.slice(a, a + 3000); }; assert.strictEqual(p(c), p(app), n); }
}
console.log("alleger : OK (" + l.length + " fichiers)");
