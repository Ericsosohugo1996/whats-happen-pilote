// Le nombre de souvenirs ne relit plus tout le carnet en boucle dans la base
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "souvenirs.js"), "utf8");
const a = src.indexOf("  let nbVu ="), b = src.indexOf("  function ensureDetailLink()");
assert.ok(a > 0 && b > a, "compteur introuvable dans souvenirs.js");
let lectures = 0, ecritures = 0, taille = 3, heure = 1e9, txt = "";
const btn = { offsetParent: {}, get textContent() { return txt; }, set textContent(t) { ecritures++; txt = t; } };
const ctx = { document: { getElementById: () => btn }, auth: { currentUser: null }, Date: { now: () => heure },
  souvenirsCollection: () => ({ get: async () => { lectures++; return { size: taille }; } }) };
vm.createContext(ctx);
vm.runInContext(src.slice(a, b) + "\nthis.maj = updateSouvenirsCount; this.relire = nbARelire;", ctx);
(async () => {
  const t = async (n, f) => { try { await f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
  const minute = async () => { for (let i = 0; i < 20; i++) { heure += 3000; await ctx.maj(); } };
  await t("sans compte : aucune lecture, texte écrit une fois", async () => { await minute(); assert.deepStrictEqual([lectures, ecritures, txt], [0, 1, "📖 Mes souvenirs"]); });
  await t("connecté, bouton caché : aucune lecture", async () => { ctx.auth.currentUser = { uid: "a" }; btn.offsetParent = null; await minute(); assert.strictEqual(lectures, 0); });
  await t("connecté, bouton visible une minute : une seule lecture", async () => { btn.offsetParent = {}; await minute(); assert.deepStrictEqual([lectures, txt], [1, "📖 Mes souvenirs (3)"]); });
  await t("après un ajout : relu aussitôt", async () => { taille = 4; ctx.relire(); await ctx.maj(); assert.deepStrictEqual([lectures, txt], [2, "📖 Mes souvenirs (4)"]); });
  await t("autre compte : relu", async () => { taille = 0; ctx.auth.currentUser = { uid: "b" }; await ctx.maj(); assert.deepStrictEqual([lectures, txt], [3, "📖 Mes souvenirs"]); });
  await t("ajout, suppression et photo gardée demandent la relecture", () => assert.strictEqual(src.split("nbARelire();").length - 1, 3));
})();
