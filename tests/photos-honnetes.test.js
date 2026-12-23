// Une sortie ne montre jamais la salle d'une autre ville comme si c'était la sienne
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const el = () => ({ style: {}, appendChild() {} });
const ctx = { console, URL, Promise, setTimeout: () => 0, clearTimeout() {}, location: { href: "https://whazup.fr/", origin: "https://whazup.fr" }, addEventListener() {},
  document: { readyState: "loading", head: el(), createElement: el, addEventListener() {} },
  fetch: async (u) => ({ ok: true, json: async () => (/type-photos/.test(u) ? { theatre: [{ u: "https://x/tours.jpg" }], marche: [{ u: "https://x/halle.jpg" }] } : {}) }) };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ["photo-regles.js", "photo-verifiee.js"]) vm.runInContext(lire(f), ctx, { filename: f });
const t = (n, f) => { try { f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
const voir = (e) => ctx.wzCheckPhotos([{ id: "x", title: "Le Misanthrope", category: "Spectacles", place: "Théâtre", city: "lyon", ...e }])[0];
(async () => {
  await ctx.fetch("/data/events/lyon.json").then((r) => r.json());   // charge type-photos.json
  t("salle d'une autre ville présentée comme « photo du lieu » : dessin", () => { const e = voir({ photo: "https://x/tours.jpg", photoCredit: "Illustration · Auteur, CC", photoVenue: true }); assert.ok(e.photoNeutral && !e.photoVenue && /^data:image\/svg/.test(e.photo)); });
  t("illustration de théâtre : dessin", () => assert.ok(voir({ photo: "https://x/tours.jpg", photoCredit: "Illustration · Auteur, CC", photoGeneric: true }).photoNeutral));
  t("vraie photo du lieu : gardée", () => { const e = voir({ photo: "https://x/vraie.jpg", photoCredit: "Photo du lieu · Wikipédia", photoVenue: true }); assert.strictEqual(e.photo, "https://x/vraie.jpg"); assert.ok(e.photoVenue); });
  t("affiche : gardée", () => assert.strictEqual(voir({ photo: "https://x/affiche.jpg" }).photo, "https://x/affiche.jpg"));
  t("marché : photo d'ambiance avec sa mention", () => { const e = voir({ title: "Marché", category: "Marché", photo: "https://x/halle.jpg", photoCredit: "Illustration · A", photoGeneric: true }); assert.ok(e.photoAmbiance && /pas le lieu/.test(e.photoCredit)); });
  t("le robot ne reprend plus l'illustration d'un lieu voisin", () => assert.ok(/p\.photo && !p\.photoGeneric/.test(lire("split-data.js"))));
})();
