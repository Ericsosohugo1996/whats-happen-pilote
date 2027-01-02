// un bouton touché avant que sa fonction soit chargée s'enfonce, puis s'ouvre (téléphone lent, 01/01/2027). Lancer : node tests/premier-toucher.test.js
const assert = require("assert"), fs = require("fs"), path = require("path");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", "nouveau", f), "utf8"), s = lire("nouveau.js"), o = lire("ouverture-3d.js");
const a = s.indexOf("  function quand(b, la, f) {"), b = s.indexOf("  var A = {", a); assert(a > 0 && b > a);
let t = 0, file = []; const avance = (ms) => { const fin = t + ms; for (;;) { file.sort((x, y) => x[0] - y[0]); if (!file.length || file[0][0] > fin) break; const [q, f] = file.shift(); t = q; f(); } t = fin; };
const quand = new Function("setTimeout", "Date", s.slice(a, b) + "return quand;")((f, d) => file.push([t + d, f]), { now: () => t });
const bouton = () => { const c = new Set(), at = {}; return { c, at, classList: { add: (x) => c.add(x), remove: (x) => c.delete(x) }, setAttribute: (k, v) => { at[k] = v; }, removeAttribute: (k) => { delete at[k]; } }; };
let n = 0, la = true, x = bouton(), y = bouton();
quand(x, () => la, () => n++); assert.strictEqual(n, 1, "fonction déjà là : tout de suite"); assert.strictEqual(x.c.size, 0);
la = false; n = 0; quand(x, () => la, () => n++); assert(x.c.has("nv-att") && x.at["aria-busy"], "il s'enfonce"); avance(1000); assert.strictEqual(n, 0);
la = true; avance(100); assert.strictEqual(n, 1, "puis s'ouvre"); assert(!x.c.size && !x.at["aria-busy"]); avance(20000); assert.strictEqual(n, 1, "une seule fois");
la = false; n = 0; quand(x, () => la, () => n++); avance(300); quand(x, () => la, () => n++); avance(200); assert(x.c.has("nv-att"), "touché deux fois : reste enfoncé"); la = true; avance(200); assert.strictEqual(n, 1, "et s'ouvre une fois");
la = false; n = 0; let m = 0; quand(x, () => la, () => n++); avance(100); quand(y, () => la, () => m++); la = true; avance(200); assert.deepStrictEqual([n, m, x.c.size, y.c.size], [0, 1, 0, 0], "le dernier bouton touché l'emporte");
la = false; n = 0; quand(x, () => la, () => n++); avance(9000); la = true; avance(1000); assert.strictEqual(n, 0, "abandon après 8 s"); assert.strictEqual(x.c.size, 0);
["#wz-searchbar", "#btn-friends-header", "#sc-surprise"].forEach((k) => assert(new RegExp('quand\\(b, [^\\n]*press\\("' + k + '"\\)').test(s), k));
assert(/quand\(b, la, function \(\) \{ b\.click\(\); \}\)/.test(s), "barre du bas");
assert(/leftAt = performance\.now\(\); gone\.style\.pointerEvents = "none"/.test(o) && !/leftAt = Infinity/.test(o), "le bonhomme ne garde plus les touchers en s'effaçant");
console.log("premier-toucher : tout est bon");
