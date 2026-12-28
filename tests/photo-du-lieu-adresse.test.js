// Le nom d'un lieu contrôlé est reconnu même quand l'adresse passe avant lui, sans confondre le lieu et sa rue
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const photo = (titre, u) => ({ u: "https://x/" + u, page: "https://c/p", auteur: "Ana", licence: "CC BY 4.0", titre, lat: 45, lng: 4 });
const base = { id: "e", city: "v", category: "Expo", title: "Expo", lat: 45.0005, lng: 4, photo: "https://x/illu.jpg", photoCredit: "Illustration · A", photoGeneric: true };
const PRET = { v: { a: photo("Musée Crozatier", "crozatier.jpg"), b: photo("place des Ormeaux", "ormeaux.jpg"), c: photo("Château de Castries", "castries.jpg"), d: photo("Musée", "musee.jpg") }, c: {}, b: {}, s: [], g: {} };
async function voir(e) {
  const ctx = { console, URL, Promise, location: { href: "https://whazup.fr/", origin: "https://whazup.fr" }, __wzPhotosPretes: async () => PRET, fetch: async () => ({ ok: true, json: async () => [{ ...base, ...e }] }) };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of ["photo-regles.js", "photo-du-lieu.js"]) vm.runInContext(lire(f), ctx, { filename: f });
  return (await (await ctx.fetch("/data/events/v.json")).json())[0];
}
const t = async (n, f) => { try { await f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
(async () => {
  await t("adresse avant le nom : photo du musée, dite « du lieu »", async () => { const e = await voir({ place: "2 rue Antoine Martin Musée Crozatier, Le Puy" }); assert.strictEqual(e.photo, "https://x/crozatier.jpg"); assert.ok(e.photoVenue && !e.photoGeneric && /^Photo du lieu : Ana, CC BY 4\.0/.test(e.photoCredit)); });
  await t("photo du lieu à la place de celle de la commune : la mention « commune » disparaît", async () => { const e = await voir({ place: "2 rue Haute Musée Crozatier, Le Puy", photo: "https://x/commune.jpg", photoGeneric: true, photoCommune: true }); assert.ok(e.photo === "https://x/crozatier.jpg" && !e.photoCommune); });
  await t("« rue du Château de Castries » : la rue n'est pas le château", async () => assert.ok((await voir({ place: "3 rue du Château de Castries, Castries" })).photoGeneric));
  await t("musée au bord d'une place : pas la photo de la place", async () => assert.ok((await voir({ place: "4 Place des Ormeaux Musée de Valence, Valence" })).photoGeneric));
  await t("marché sur cette place : photo de la place", async () => assert.strictEqual((await voir({ category: "Marché", place: "Marché 4 Place des Ormeaux, Valence" })).photo, "https://x/ormeaux.jpg"));
  await t("nom d'un seul mot (« Musée ») : jamais reconnu dans une adresse", async () => assert.ok((await voir({ place: "5 rue Haute Musée Untel, Le Puy" })).photoGeneric));
  await t("même nom mais trop loin : rien", async () => assert.ok((await voir({ place: "2 rue Haute Musée Crozatier, Le Puy", lat: 45.01 })).photoGeneric));
  await t("vraie affiche : jamais remplacée", async () => assert.strictEqual((await voir({ place: "2 rue Haute Musée Crozatier, Le Puy", photo: "https://x/affiche.jpg", photoGeneric: undefined })).photo, "https://x/affiche.jpg"));
})();
