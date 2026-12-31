// Une photo de banque d'images est annoncée comme illustration, et laisse la place à la vraie photo du lieu
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const { banque } = require("../photo-regles.js");
const t = (n, f) => { try { f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
const S = "https://cdt.media.tourinsoft.eu/upload/", dt = (photo, photoCredit, plus) => ({ source: "datatourisme", photo: S + photo, photoCredit, ...plus });
t("reconnue au crédit ou au nom du fichier", () => [dt("a.jpg", "Pixabay"), dt("a.jpg", "pvproductions_Freepik"), dt("a.jpg", "Adobe Stock / X"), dt("pexels-caio-46274.jpg", "mairie"), dt("market-601580-1280.jpg", "OT"), dt("galette.jpg", "libre de droit")].forEach((e) => assert.ok(banque(e), e.photo + e.photoCredit)));
t("laissés tels quels : affiche, Canva, Getty, Shotgun, photo ordinaire", () => [dt("a.jpg", "Canva, Pixabay"), dt("affiche-loto.jpg", "Freepik"), dt("a.jpg", "Getty Images"), dt("adobestock_63.jpg", "Shotgun", { source: "shotgun" }),
  dt("concert.jpg", "Libre de droits", { source: "paris-opendata" }), dt("IMG-20261201.jpg", "Office de tourisme"), dt("a.jpg", "Pixabay", { isPlace: true })].forEach((e) => assert.ok(!banque(e), e.photo + e.photoCredit)));
const el = () => ({ style: {}, appendChild() {} });
const LIEU = { lat: 47.1, lng: 2.1, r: 60, u: "https://x/halle.jpg", c: "Auteur, CC0", p: "", m: "halle ronde" };
const liste = [["a", "Halle ronde, Gien"], ["b", "Place du Marché, Gien"]].map(([id, place]) => ({ id, title: "Atelier", category: "Famille", city: "gien", place, lat: 47.1, lng: 2.1, ...dt("market-601580-1280.jpg", "Photo : Pixabay") }));
const ctx = { console, URL, Promise, setTimeout: () => 0, clearTimeout() {}, location: { href: "https://whazup.fr/", origin: "https://whazup.fr" }, addEventListener() {},
  document: { readyState: "loading", head: el(), createElement: el, addEventListener() {} },
  fetch: async (u) => ({ ok: true, json: async () => (/data\/events/.test(u) ? liste : /photos-lieux-plus/.test(u) ? { salles: { gien: [LIEU] } } : /photos-pretes/.test(u) ? null : {}) }) };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ["photo-regles.js", "photo-verifiee.js", "photo-du-lieu.js"]) vm.runInContext(lire(f), ctx, { filename: f });
(async () => {
  const [a, b] = await ctx.fetch("/data/events/gien.json").then((r) => r.json());
  t("lieu connu : sa vraie photo", () => assert.ok(a.photo === LIEU.u && a.photoVenue && !a.photoGeneric && !a.photoAmbiance, JSON.stringify(a)));
  t("sinon : photo gardée, avec la mention et le crédit", () => { assert.strictEqual(b.photo, S + "market-601580-1280.jpg"); assert.ok(b.photoGeneric && b.photoAmbiance); assert.strictEqual(b.photoCredit, "Photo d'illustration, pas le lieu · Pixabay"); });
})();
