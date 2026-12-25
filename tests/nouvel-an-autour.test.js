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
// liens vers le week-end, les rubriques et l'agenda : seulement des pages qui existent
const { autrement } = require("../nouvel-an-pages.js"), OUT = "sorties";
const pages = { a: { slug: "a-ville", name: "Aville", weekend: { n: 45, du: "2026-12-25", au: "2026-12-27" }, themes: [{ slug: "concerts", label: "Concerts" }], agenda: true }, b: { slug: "b", name: "Bville", weekend: null, themes: [], agenda: false } };
const liensDe = (k) => pages[k] || null, G = { coords, km, liensDe, OUT };
t("la ville a sa page « ce week-end »", () => { const r = autrement({ key: "a", name: "Aville" }, G);
  assert.ok(r.haut.includes('href="/sorties/a-ville/ce-week-end/"') && r.haut.includes("45 sorties à Aville") && r.haut.includes("du vendredi 25 au dimanche 27 décembre"), r.haut);
  for (const u of ["a-ville/ce-week-end", "a-ville", "a-ville/concerts", "agenda/a-ville"]) assert.ok(r.bas.includes('"/sorties/' + u + '/"'), u); });
t("sans page « ce week-end » : la plus proche, avec sa distance, et rien d'inventé", () => { const r = autrement({ key: "b", name: "Bville" }, G);
  assert.ok(/a-ville\/ce-week-end.*à environ 22 km/.test(r.haut), r.haut); assert.ok(!r.bas.includes("/sorties/b/ce-week-end/") && !r.bas.includes("agenda")); });
t("rien autour : aucun lien", () => assert.deepStrictEqual(autrement({ key: "e", name: "Eville" }, G), { haut: "", bas: "" }));
t("deux mois différents", () => { pages.a.weekend = { n: 9, du: "2026-12-31", au: "2027-01-03" }; assert.ok(autrement({ key: "a", name: "A" }, G).haut.includes("du jeudi 31 décembre au dimanche 3 janvier")); });
