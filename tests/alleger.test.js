// Les scripts allégés (min/) demandés par l'accueil existent, et l'accueil ne demande plus deux versions du même script.
const fs = require("fs"), path = require("path"), assert = require("assert"), A = require("../alleger.js"), R = path.join(__dirname, "..");
const l = A.liste(R), html = fs.readFileSync(path.join(R, "index.html"), "utf8");
assert.ok(l.length > 60 && l.includes("app.js") && l.includes("home-v2.js"));
for (const f of l) { assert.ok(fs.existsSync(path.join(R, f)), "original absent : " + f); const m = path.join(R, "min", f); assert.ok(fs.existsSync(m), "min/" + f + " absent : lancer node alleger.js"); assert.ok(fs.statSync(m).size <= fs.statSync(path.join(R, f)).size + 200, f); assert.ok(!html.includes('src="' + f + '"'), "demandé deux fois : " + f); }
assert.ok(fs.readFileSync(path.join(R, ".github/workflows/empreinte.yml"), "utf8").includes("esbuild@" + A.VERSION), "version d'esbuild différente dans empreinte.yml");
console.log("alleger : OK (" + l.length + " fichiers)");
