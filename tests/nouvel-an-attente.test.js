// Pages Nouvel An hors saison : la page de chaque ville reste, avec la liste datée du dernier 31 décembre (nouvel-an-pages.js)
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const NA = require("../nouvel-an-pages.js");
const t = (n, f) => { f(); console.log("ok", n); };
const km = (a, b, c, d) => Math.hypot(a - c, (b - d) * 0.7) * 111;
const souvenir = (n) => ({ y: 2026, n, l: Array.from({ length: Math.min(n, 20) }, (_, i) => ["Bal <" + i + ">", "Salle " + i, i ? 0 : 1]) });
const faire = (today, memoire) => {
  const pages = {}, r = NA.build({ cities: { zz1: "Aville", zz2: "Bville", zz3: "Cville" }, slugOf: (k) => (k === "zz3" ? null : k), hasMain: () => true, coords: {}, km, memoire,
    shell: (o) => "<meta charset=\"utf-8\"><title>" + o.title + "</title><desc>" + o.desc + "</desc>" + o.body, write: (rel, h) => { pages[rel] = h; }, SITE: "https://x", OUT: "sorties", today, liensDe: () => null });
  return { pages, urls: r.urls.map((u) => u.u) };
};
t("1er janvier : la page reste, vise le prochain 31 décembre et date l'ancienne liste", () => {
  const { pages, urls } = faire("2027-01-01", { zz1: souvenir(23), zz2: souvenir(2), zz3: souvenir(9) }), h = pages["zz1/nouvel-an"];
  assert.ok(h.includes("Nouvel An 2028 à Aville") && h.includes("vendredi 31 décembre 2027") && h.includes("Le 31 décembre 2026, pour mémoire") && h.includes("23 soirées figuraient"), h);
  assert.ok(h.includes("Et 3 autres.") && h.includes("Bal &lt;0&gt;") && !h.includes("Bal <") && h.includes("Réveillon ou dîner · Salle 0"));
  assert.ok(!h.includes("noindex") && pages["zz2/nouvel-an"].includes("noindex"), "moins de 5 soirées : pas dans Google");
  assert.ok(!pages["zz3/nouvel-an"], "ville sans adresse : rien");
  assert.deepStrictEqual(urls, ["https://x/sorties/nouvel-an/", "https://x/sorties/zz1/nouvel-an/"]);
  assert.ok(pages["nouvel-an"].includes("/sorties/zz1/nouvel-an/") && !pages["nouvel-an"].includes("noindex")); });
t("aucun souvenir : comme avant, une seule page hors de Google", () => {
  const { pages, urls } = faire("2027-06-10", {}); assert.deepStrictEqual(Object.keys(pages), ["nouvel-an"]); assert.ok(pages["nouvel-an"].includes("noindex") && !urls.length); });
t("mémoire abîmée : ignorée sans erreur", () => assert.deepStrictEqual(Object.keys(faire("2027-06-10", { zz1: { y: 2026, n: 9 } }).pages), ["nouvel-an"]));
t("mémoire relue telle quelle ; absente : vide", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "na-")), m = { zz1: souvenir(3) };
  assert.deepStrictEqual(NA.lireMemoire(d), {}); NA.ecrireMemoire(d, m); assert.deepStrictEqual(NA.lireMemoire(d), m); fs.rmSync(d, { recursive: true }); });
t("formulaire de l'email du jeudi : la clé de la ville, une seule fois ; rien si la ville n'a pas de sélection", () => {
  const pages = {}; NA.build({ cities: { zz1: "Aville", zz2: "Bville" }, slugOf: (k) => k, hasMain: () => true, coords: {}, km, memoire: { zz1: souvenir(9), zz2: souvenir(9) },
    shell: (o) => o.body, write: (rel, h) => { pages[rel] = h; }, SITE: "https://x", OUT: "sorties", today: "2027-06-10", liensDe: () => null, inscription: (k, nom) => (k === "zz1" ? "<mail " + k + " " + nom + ">" : "") });
  assert.strictEqual(pages["zz1/nouvel-an"].split("<mail zz1 Aville>").length, 2); assert.ok(!pages["zz2/nouvel-an"].includes("<mail")); });
