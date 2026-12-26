// Ranger ses photos d'un événement dans ses souvenirs (soirees.js) : copie, date, ville jamais devinée, pas de doublon
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "soirees.js"), "utf8");
const a = src.indexOf("  function keepKey("), b = src.indexOf("  // ---- album ----");
assert.ok(a > 0 && b > a, "rangement introuvable dans soirees.js");
let sauve = [], rendu = {}, http = true;
const ctx = { T: () => ({ save: async (o) => { sauve.push(o); return rendu; } }), window: {}, Date, CITIES: { lyon: { name: "Lyon" }, paris: { name: "Paris" }, saintetienne: { name: "Saint-Étienne" } },
  fetch: async () => ({ ok: http, status: 404, blob: async () => "COPIE" }) };
vm.createContext(ctx);
vm.runInContext(src.slice(a, b) + "\nthis.f = { keepKey, cityOf, communeOf, keepDate, keepPhoto };", ctx);
const { cityOf, keepDate, keepPhoto } = ctx.f;
(async () => {
  const t = async (n, f) => { try { await f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
  await t("ville lue à la fin du lieu", () => assert.deepStrictEqual(["Lyon", "5 rue X, 69002 Lyon", "Chez Léa, Paris 11e", "Le Fil, Saint-Etienne"].map(cityOf), ["lyon", "lyon", "paris", "saintetienne"]));
  await t("ville absente ou incertaine : rien", () => assert.deepStrictEqual(["", undefined, "Chez Léa", "12 rue de Paris", "Rue de Lyon, Nulle-Part"].map(cityOf), [null, null, null, null, null]));
  const s = { id: "abc", name: "Fête", date: "2026-12-20", time: "20:30", place: "Lyon" }, soir = new Date("2026-12-20T20:30:00").getTime();
  await t("photo ajoutée plus tard : date de l'événement", () => assert.strictEqual(keepDate(s, { createdAt: soir + 5 * 864e5 }), soir));
  await t("photo ajoutée avant l'événement : date d'ajout, jamais dans le futur", () => assert.strictEqual(keepDate(s, { createdAt: soir - 1000 }), soir - 1000));
  await t("la photo est copiée, avec sa marque d'origine", async () => {
    await keepPhoto(s, { _id: "p1", photoUrl: "u", ownerUid: "moi", createdAt: soir + 1 }, "moi");
    assert.deepStrictEqual({ ...sauve[0] }, { file: "COPIE", placeName: "Fête", city: "lyon", category: "Soirée", createdAt: soir, skipWeather: true, importKey: "soiree-abc-p1", sharedFrom: "", ville: "" });
  });
  await t("commune hors des villes du site : seulement après un code postal, jamais devinée", () => assert.deepStrictEqual(["2 rue du Parc, 78950 Gambais", "Gambais", "Week end à Gambais", "", undefined, "75011 Paris 11e"].map(ctx.f.communeOf), ["Gambais", "", "", "", "", ""]));
  await t("photo d'un autre invité : son prénom est gardé", async () => {
    await keepPhoto(s, { _id: "p3", photoUrl: "u", ownerUid: "lea", ownerName: "Léa", createdAt: soir + 1 }, "moi");
    assert.strictEqual(sauve.pop().sharedFrom, "Léa");
  });
  await t("photo illisible ou souvenir refusé : erreur, jamais un faux succès", async () => {
    http = false; await assert.rejects(keepPhoto(s, { _id: "p2" })); assert.strictEqual(sauve.length, 1);
    http = true; rendu = null; await assert.rejects(keepPhoto(s, { _id: "p2" }));
  });
})();
