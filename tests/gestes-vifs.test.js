// Un geste répond tout de suite : le bouton change d'abord, le calcul dans les milliers de sorties attend que l'écran soit repeint.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
// écran « envies + recherche » : deux demandes rapprochées, un seul calcul, le dernier
const A = lire("nouveau/ameliorations.js"), a = A.indexOf("    var attend = 0;"), b = A.indexOf("    function marquer()", a); assert.ok(a > 0 && b > a);
const file = [], fait = [], ctx = { requestAnimationFrame: (f) => file.push(f), setTimeout: (f) => file.push(f), marquer: () => fait.push("bouton"), calculer: () => fait.push("calcul") };
const dessiner = vm.runInNewContext("(function(){" + A.slice(a, b) + "return dessiner;})()", ctx);
dessiner(); dessiner(); assert.deepStrictEqual(fait, ["bouton", "bouton"], "rien de lourd pendant le geste");
while (file.length) file.shift()(); assert.deepStrictEqual(fait, ["bouton", "bouton", "calcul"], "un seul calcul ensuite");
// accueil : même règle, et le calendrier s'ouvre toujours pendant le geste (l'iPhone l'exige)
const N = lire("nouveau/nouveau.js"), c = N.indexOf("  function repond("), d = N.indexOf("  document.addEventListener(\"click\"", c); assert.ok(c > 0 && d > c);
const suite = [], n = { v: 0, s: 0 }, bouton = (on) => { const at = { "aria-pressed": String(on) }; return { hasAttribute: (k) => k in at, setAttribute: (k, v) => { at[k] = v; }, at }; };
const f = vm.runInNewContext("(function(){" + N.slice(c, d) + "return { repond, apresEcran };})()", { requestAnimationFrame: (x) => suite.push(x), setTimeout: (x) => suite.push(x), sync: () => n.s++, String });
const x = bouton(true), y = bouton(false), rang = { children: [x, y] }; x.parentNode = y.parentNode = rang;
f.repond(y, y); assert.deepStrictEqual([x.at["aria-pressed"], y.at["aria-pressed"]], ["false", "true"]);
f.apresEcran(() => n.v++); assert.strictEqual(n.v, 0); while (suite.length) suite.shift()(); assert.deepStrictEqual(n, { v: 1, s: 1 });
assert.ok(/if \(w === "cal"\) setPeriod\(w\);/.test(N));
assert.ok(/if \(!window\.__nvEcran && !window\.__wzDataLoading\)/.test(lire("idea.js")), "pas de calcul inutile avant l'écran");
console.log("gestes vifs : OK");
