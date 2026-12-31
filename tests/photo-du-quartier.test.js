// À la place d'un dessin : une place ou un jardin tout proche, contrôlé à l'œil, jamais présenté comme le lieu de l'événement
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const W = "https://thumb.wikimedia.org/";
const photo = (titre, x) => ({ u: W + encodeURIComponent(titre) + ".jpg", page: "https://c/p", auteur: "Ana", licence: "CC BY 4.0", titre, lat: 45, lng: 4, ...x });
const base = { id: "e", city: "v", category: "Spectacles", title: "Pièce", place: "Petit Théâtre, Ville", lat: 45.001, lng: 4, photo: "data:image/svg+xml,x", photoCredit: "Illustration Whazup", photoGeneric: true, photoNeutral: true };
async function voir(e, v) {
  const mentions = {}, ctx = { console, URL, Promise, location: { href: "https://whazup.fr/", origin: "https://whazup.fr" }, __wzMentionPhoto: (u, t) => { mentions[u] = t; },
    __wzPhotosPretes: async () => ({ v, c: {}, b: {}, s: [], g: {} }), fetch: async () => ({ ok: true, json: async () => [].concat(e).map((x) => ({ ...base, ...x })) }) };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of ["photo-regles.js", "photo-du-lieu.js"]) vm.runInContext(lire(f), ctx, { filename: f });
  const l = await (await ctx.fetch("/data/events/v.json")).json(); l.mentions = mentions; return l;
}
const t = async (n, f) => { try { await f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
const P = { a: photo("place du Forum") }, dessin = async (e, v) => assert.ok((await voir(e, v))[0].photoNeutral);
(async () => {
  await t("dessin : la place voisine, annoncée comme le quartier", async () => { const l = await voir({}, P), e = l[0];
    assert.strictEqual(e.photo, P.a.u + "?wz=quartier"); assert.strictEqual(e.photoCredit, "Photo du quartier (place du Forum), pas de l'événement · Ana, CC BY 4.0 · Wikimedia Commons"); assert.strictEqual(l.mentions[e.photo], "Quartier : place du Forum"); });
  await t("elle compte toujours comme une illustration, jamais comme la photo du lieu", async () => { const e = (await voir({}, P))[0]; assert.ok(e.photoGeneric && e.photoQuartier && !e.photoVenue && !e.photoNeutral); });
  await t("à plus de 500 m : dessin", () => dessin({ lat: 45.006 }, P));
  await t("sans position : dessin", () => dessin({ lat: null }, P));
  await t("théâtre, musée ou château voisin : dessin (on croirait que c'est là)", () => dessin({}, { a: photo("Théâtre municipal"), b: photo("Musée Untel"), c: photo("Château"), d: photo("jardin du musée Untel") }));
  await t("photo sans auteur, sans licence ou venue d'ailleurs : dessin", () => dessin({}, { a: photo("place A", { auteur: "" }), b: photo("place B", { licence: "" }), c: photo("place C", { u: "https://ailleurs.fr/c.jpg" }) }));
  await t("« divers lieux » ou seulement le nom de la ville : dessin", async () => { for (const place of ["Divers lieux, voir programme En centre-ville, Ville", "Ville, Ville", "Ville", "En Côte-d'Or, Ville", "34500 Ville, Ville, France"]) await dessin({ place }, P); });
  await t("un même point pour 3 rues différentes (centre par défaut) : dessin ; pour 2 : photo", async () => {
    const e = (r, i) => ({ id: "r" + i, place: "3 " + r + ", Ville" }), n = async (l) => (await voir(l.map(e), P)).filter((x) => x.photoQuartier).length;
    assert.strictEqual(await n(["rue Haute", "rue Basse", "place Ronde"]), 0); assert.strictEqual(await n(["rue Haute", "rue Basse", "rue Haute"]), 3); });
  await t("intérieur d'une cathédrale : dessin, ce n'est pas le quartier", () => dessin({}, { a: photo("Cathédrale", { u: W + "Cath%C3%A9drale_-_Int%C3%A9rieur.jpg" }) }));
  await t("photo refusée à l'œil : dessin", () => dessin({}, { "ess-wd-Q14629222": photo("place A") }));
  await t("photo de la commune, d'ambiance ou affiche : gardée", async () => { for (const x of [{ photoCommune: true }, { photoAmbiance: true }, { photoGeneric: undefined }]) assert.strictEqual((await voir({ photo: "https://x/p.jpg", photoNeutral: undefined, ...x }, P))[0].photo, "https://x/p.jpg"); });
  await t("marché, brocante, exposition : la place voisine plutôt que la halle d'une autre ville ; un concert garde son ambiance", async () => {
    const x = { photo: "https://x/halle.jpg", photoNeutral: undefined, photoAmbiance: true };
    for (const category of ["Marché", "Brocante", "Expo", "Festival"]) { const e = (await voir({ ...x, category }, P))[0]; assert.ok(e.photoQuartier && !e.photoAmbiance && e.photoGeneric, category); }
    for (const [category, title] of [["Musique", "Soirée jazz"], ["Soirée", "Bal du nouvel an"], ["Famille", "Atelier"]]) assert.ok((await voir({ ...x, category, title }, P))[0].photoAmbiance, category);
    for (const [category, title] of [["Musique", "Concert de l'Épiphanie"], ["Soirée", "Loto"], ["Sport", "Badminton"]]) {
      assert.ok((await voir({ ...x, category, title, photo: W + "stade.jpg" }, P))[0].photoQuartier, title);
      assert.ok((await voir({ ...x, category, title }, P))[0].photoAmbiance, "image choisie par l'organisateur : gardée"); }
    assert.ok((await voir({ ...x, category: "Marché", lat: 45.006 }, P))[0].photoAmbiance, "trop loin : garde l'ambiance"); });
  await t("monument sans photo : dessin", () => dessin({ isPlace: true }, P));
  await t("même événement, même photo chaque jour ; trois photos au plus, les plus proches", async () => {
    const v = { a: photo("place A"), b: photo("place B"), c: photo("place C"), loin: photo("place D", { lat: 44.998 }) }, l = await voir(Array.from({ length: 40 }, (_, i) => ({ id: "e" + i, title: "Pièce " + (i >> 1) })), v);
    for (let i = 0; i < 40; i += 2) assert.strictEqual(l[i].photo, l[i + 1].photo);
    const s = new Set(l.map((e) => e.photo)); assert.strictEqual(s.size, 3); assert.ok(![...s].some((u) => /D\.jpg/.test(u))); });
})();
