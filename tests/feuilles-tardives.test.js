// Une feuille de style ajoutée après l'ouverture ne doit pas empêcher Safari de dessiner (voir tests/navigateur/feuilles.js), et le chiffre
// d'une ville déjà vue revient tout de suite. Lancer : node tests/feuilles-tardives.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
for (const [f, l] of [["index.html", /function polices\(\)\{.*/.exec(lire("index.html"))[0]], ["plus-tard.js", /var l = document\.createElement\("link"\).*/.exec(lire("plus-tard.js"))[0]]])
  assert.ok(/media ?= ?"print"/.test(l) && /onload ?=.*media ?= ?"all"/.test(l) && l.indexOf('"print"') < l.indexOf("href"), f);
const h = lire("home-count.js"), a = h.indexOf("  var faits = "), b = h.indexOf("  // nouveau.js l'appelle avant de recopier"); assert.ok(a > 0 && b > a);
let ville = "Paris", nb = { Paris: 900, Lyon: 300, Aix: 40 }, t = 1e6; const box = { style: {}, innerHTML: "", setAttribute() {} };
const doc = { getElementById: (i) => i === "wz-count" ? box : {}, body: { classList: { contains: () => false } } }, w = { __wzDataLoading: true }; box.__w = undefined;
const paint = new Function("document", "window", "whereName", "weekCount", "Date", h.slice(a, b) + "return paint;")(doc, w, () => ville, () => nb[ville], { now: () => t });
paint(); assert.ok(/900/.test(box.innerHTML));
ville = "Lyon"; nb.Lyon = 12; paint(); assert.ok(/Chargement des sorties autour de Lyon/.test(box.innerHTML), "ville nouvelle : on attend"); nb.Lyon = 300; t += 700; paint(); t += 700; paint(); assert.ok(/300/.test(box.innerHTML));
ville = "Paris"; paint(); assert.ok(/900.*Paris/.test(box.innerHTML), "retour : tout de suite");
ville = "Lyon"; nb.Lyon = 290; paint(); assert.ok(/Chargement/.test(box.innerHTML), "compte différent : on attend");
ville = "Paris"; paint(); assert.ok(/900.*Paris/.test(box.innerHTML)); t += 5000; paint(); assert.ok(/900.*Paris/.test(box.innerHTML));
console.log("feuilles-tardives : tout est bon");
