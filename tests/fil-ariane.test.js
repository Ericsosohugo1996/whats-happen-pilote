// Pages de villes : fil d'Ariane pour Google, le même que celui affiché. Lancer : node tests/fil-ariane.test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm");
const s = fs.readFileSync(__dirname + "/../city-pages.js", "utf8"), ctx = { SITE: "https://whazup.fr", OUT: "sorties" };
vm.createContext(ctx); vm.runInContext(s.slice(s.indexOf("function ldFil("), s.indexOf("function shell(")), ctx);
const L = { "@context": "https://schema.org", "@type": "ItemList", name: "x" };
const v = JSON.parse(JSON.stringify(ctx.ldFil(L, "Lyon", "lyon"))), t = JSON.parse(JSON.stringify(ctx.ldFil(L, "Lyon", "lyon", "Concerts", "https://whazup.fr/sorties/lyon/concerts/")));
assert.deepStrictEqual(v["@graph"][0].itemListElement.map((x) => [x.position, x.name, x.item]), [[1, "Accueil", "https://whazup.fr/"], [2, "Sorties", "https://whazup.fr/sorties/"], [3, "Lyon", "https://whazup.fr/sorties/lyon/"]]);
assert.strictEqual(t["@graph"][0].itemListElement[3].name, "Concerts"); assert.strictEqual(t["@graph"][1]["@type"], "ItemList"); assert.ok(!("@context" in t["@graph"][1]));
console.log("fil-ariane : tout est bon");
