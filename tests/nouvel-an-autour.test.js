// Pages Nouvel An peu fournies : soirées des villes proches (nouvel-an-pages.js)
const assert = require("assert"), { autourDe } = require("../nouvel-an-pages.js");
const km = (a, b, c, d) => Math.hypot(a - c, (b - d) * 0.7) * 111;
const V = (key, n) => ({ key, name: key, it: Array.from({ length: n }, (_, i) => ({ id: key + i, title: "Soirée " + key + " " + i, date: "2026-12-31" })) });
const coords = { a: [45, 5], b: [45.2, 5], c: [45.3, 5], d: [45.8, 5], e: [48, 5] };
const t = (n, f) => { f(); console.log("ok", n); };
t("page bien fournie : rien n'est ajouté", () => assert.strictEqual(autourDe(V("a", 5), [V("b", 9)], coords, km).length, 0));
t("au plus 4 par ville, les plus proches d'abord, jamais à plus de 100 km", () => {
  const r = autourDe(V("a", 1), [V("e", 9), V("d", 9), V("c", 9), V("b", 9)], coords, km);
  assert.deepStrictEqual(r.map((o) => o.x.key).join(""), "bbbbcccc"); });
t("100 km seulement s'il y a trop peu de choix à 60 km", () => assert.deepStrictEqual(autourDe(V("a", 1), [V("b", 1), V("d", 9)], coords, km).map((o) => o.x.key).join(""), "bdddd"));
t("une soirée déjà dans la page n'est pas répétée", () => {
  const b = V("b", 2); b.it[0].title = "SOIRÉE a 0 !"; assert.strictEqual(autourDe(V("a", 1), [b], coords, km).length, 1); });
t("position aberrante : on prend celle de la ville", () => { const b = V("b", 1); b.it[0].lat = 0; b.it[0].lng = 0; assert.ok(autourDe(V("a", 1), [b], coords, km)[0].d < 30); });
