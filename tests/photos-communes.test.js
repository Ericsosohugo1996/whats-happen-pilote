// Photo de la commune : seulement pour un événement sans photo, au bon endroit, avec une mention honnête
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const racine = path.join(__dirname, ".."), lire = (f) => fs.readFileSync(path.join(racine, f), "utf8");
const el = () => ({ style: {}, appendChild() {} });
const C = { "saint martin": { n: "Saint-Martin", lat: 45, lng: 5, u: "https://x/village.jpg", a: "Ana", l: "CC BY-SA 4.0", p: "https://c/p" }, mans: { n: "Le Mans", lat: 48, lng: 0.2, u: "https://x/mans.jpg", l: "CC0" } };
const ctx = { console, URL, Promise, setTimeout: () => 0, clearTimeout() {}, location: { href: "https://whazup.fr/", origin: "https://whazup.fr" }, addEventListener() {},
  document: { readyState: "loading", head: el(), createElement: el, addEventListener() {} },
  fetch: async (u) => ({ ok: true, json: async () => (/type-photos/.test(u) ? { theatre: [{ u: "https://x/tours.jpg" }], marche: [{ u: "https://x/halle.jpg" }], concert: [{ u: "https://x/scene.jpg" }] } : /photos-communes/.test(u) ? C : {}) }) };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ["photo-regles.js", "photo-verifiee.js"]) vm.runInContext(lire(f), ctx, { filename: f });
const t = (n, f) => { try { f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
const voir = (e) => ctx.wzCheckPhotos([{ id: "x", title: "Lecture", category: "Spectacles", place: "Salle, 38000 Saint-Martin", lat: 45.01, lng: 5.01, city: "lyon", photo: "https://x/tours.jpg", photoCredit: "Illustration · A", photoGeneric: true, ...e }])[0];
(async () => {
  await ctx.fetch("/data/events/lyon.json").then((r) => r.json());
  t("dessin remplacé par la photo de la commune, avec sa mention", () => { const e = voir({}); assert.strictEqual(e.photo, "https://x/village.jpg"); assert.ok(/^Photo de la commune \(Saint-Martin\), pas de l'événement · Ana, CC BY-SA 4\.0/.test(e.photoCredit)); });
  t("elle reste une illustration pour les classements", () => { const e = voir({}); assert.ok(e.photoGeneric && e.photoCommune && !e.photoVenue && !e.photoNeutral); });
  t("« St Martin » et « Le Mans cedex » sont reconnus", () => { assert.ok(voir({ place: "Salle, St Martin" }).photoCommune); assert.ok(voir({ place: "Salle, 38000 Saint-Martin, France" }).photoCommune); assert.ok(voir({ place: "Salle, Le Mans Cedex 2", lat: 48, lng: 0.2 }).photoCommune); });
  t("commune du même nom, ailleurs en France : dessin", () => assert.ok(voir({ lat: 47, lng: 2 }).photoNeutral));
  t("sans position connue : dessin", () => assert.ok(voir({ lat: null, lng: null }).photoNeutral));
  t("commune inconnue : dessin", () => assert.ok(voir({ place: "Salle, Ailleurs" }).photoNeutral));
  t("vraie affiche : gardée", () => assert.strictEqual(voir({ photo: "https://x/affiche.jpg", photoGeneric: undefined, photoCredit: "" }).photo, "https://x/affiche.jpg"));
  const halle = { category: "Marché", photo: "https://x/halle.jpg" };
  t("marché : la photo de sa commune, pas la halle d'une autre ville", () => assert.strictEqual(voir(halle).photo, "https://x/village.jpg"));
  t("marché sans photo : pareil", () => assert.ok(voir({ category: "Marché", photo: undefined, photoGeneric: undefined }).photoCommune));
  t("marché illustré par une banque d'images : la photo de sa commune ; un atelier garde l'image de son activité", () => {
    const b = { photo: "https://x/legumes.jpg", photoGeneric: undefined, photoCredit: "Photo : Pixabay" };
    assert.ok(voir({ ...b, category: "Marché" }).photoCommune); assert.ok(voir({ ...b, category: "Famille" }).photoAmbiance); });
  t("marché d'une commune sans photo : garde l'ambiance, annoncée", () => { const e = voir({ ...halle, place: "Place, Ailleurs" }); assert.ok(e.photoAmbiance && /^Photo d'illustration, pas le lieu/.test(e.photoCredit)); });
  t("marché dans la ville de la page elle-même : garde l'ambiance (sinon la même photo partout)", () => assert.ok(voir({ ...halle, city: "saintmartin" }).photoAmbiance));
  t("réveillon, bal, concert rock : gardent l'image de leur ambiance", () => [["Soirée", "Réveillon de la Saint-Sylvestre"], ["Soirée", "Petit bal trad d'Uzer"], ["Soirée", "Soirée Salsa & Bachata"], ["Musique", "Soirée Jazz au Boul'"], ["Musique", "The Best – Tina Turner Tribute"]]
    .forEach(([category, title]) => assert.ok(voir({ category, title, photo: "https://x/scene.jpg" }).photoAmbiance, title)));
  t("loto, randonnée, concert d'église : leur commune, pas une boîte de nuit ni un stade d'ailleurs", () => [["Soirée", "Loto"], ["Soirée", "Soirée jeux de société"], ["Musique", "Concert de l'Epiphanie"], ["Musique", "Concert du Nouvel An"], ["Musique", "Cérémonie des vœux du maire"], ["Sport", "Randonnée raquettes"]]
    .forEach(([category, title]) => assert.ok(voir({ category, title, photo: "https://x/scene.jpg" }).photoCommune, title)));
  t("vraie photo du marché : gardée", () => assert.strictEqual(voir({ category: "Marché", photo: "https://x/vrai.jpg", photoGeneric: undefined, photoCredit: "OT" }).photo, "https://x/vrai.jpg"));
  t("monument sans photo : dessin, jamais la photo de la commune", () => assert.ok(voir({ isPlace: true, category: "À voir", title: "Château" }).photoNeutral));
  const dir = path.join(racine, "photos-communes"), fichiers = fs.readdirSync(dir);
  t("chaque photo a un nom, une position, une licence libre et sa page", () => fichiers.forEach((f) => Object.values(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))).forEach((c) => {
    assert.ok(c.n && c.lat && c.lng && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(c.u) && /^https:\/\/commons\.wikimedia\.org\//.test(c.p), f + " " + c.n); assert.ok(/^(CC|Public domain|Attribution)/i.test(c.l), c.l); })));
})();
