// Un seul fichier de photos par ville (photos-pretes.js) : exactement les mêmes photos et les mêmes mentions qu'avec les cinq listes.
// Lancer : node tests/photos-pretes.test.js [villes…]   (« toutes » : toutes les villes)
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const racine = path.join(__dirname, ".."), lire = (f) => fs.readFileSync(path.join(racine, f), "utf8"), PRETES = require("../photos-pretes.js");

// un petit dépôt temporaire qui pointe vers les vraies listes : rien n'est écrit dans data/
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pretes-")); fs.mkdirSync(path.join(tmp, "data"));
for (const k of ["events", "places", "bars", "lieux-essentiels", "photos-verifiees"]) fs.symlinkSync(path.join(racine, "data", k), path.join(tmp, "data", k));
for (const f of ["photos-controlees", "photos-communes", "photos-lieux-plus.json", "type-photos.json"]) fs.symlinkSync(path.join(racine, f), path.join(tmp, f));
const r = PRETES.fabriquer(tmp); assert(r.villes > 100, "toutes les villes");
assert.strictEqual(PRETES.fabriquer(tmp).change, 0, "un deuxième passage ne change rien");

const el = () => ({ style: {}, appendChild() {} });
function appli(avecPaquet) {
  const demandes = [], ctx = { console, URL, Promise, setTimeout: () => 0, clearTimeout() {}, location: { href: "https://whazup.fr/", origin: "https://whazup.fr" }, addEventListener() {},
    document: { readyState: "loading", head: el(), createElement: el, addEventListener() {} },
    fetch: async (u) => {
      demandes.push(u); const f = path.join(/photos-pretes/.test(u) ? tmp : racine, decodeURIComponent(u)), ok = (avecPaquet || !/photos-pretes/.test(u)) && fs.existsSync(f);
      return { ok, json: async () => JSON.parse(fs.readFileSync(f, "utf8")) };
    } };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of ["photo-regles.js", "dessins-whazup.js", "photo-verifiee.js", "photo-du-lieu.js"]) vm.runInContext(lire(f), ctx, { filename: f });
  return { demandes, prendre: async (u) => JSON.stringify(await (await ctx.fetch(u)).json()) };
}
(async () => {
  const a = process.argv.slice(2), villes = a[0] === "toutes" ? fs.readdirSync(path.join(tmp, "data", "photos-pretes")).map((f) => f.slice(0, -5)) : a.length ? a : ["lyon", "agen", "laon", "lille"];
  let n = 0;
  for (const v of villes) {
    const avant = appli(false), apres = appli(true);
    for (const u of ["events/" + v + ".soon", "events/" + v, "places/" + v, "bars/" + v].map((x) => "/data/" + x + ".json")) {
      if (!fs.existsSync(path.join(racine, u))) continue;
      const x = await avant.prendre(u), y = await apres.prendre(u); assert(x === y, u + " : photos différentes"); n += JSON.parse(x).length || 1;
    }
    const photos = apres.demandes.filter((u) => /photo/.test(u)); assert.deepStrictEqual(photos, ["/data/photos-pretes/" + v + ".json"], v + " : une seule demande de photos");
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("photos prêtes : OK,", villes.length, "villes,", n, "fiches identiques");
})().catch((e) => { fs.rmSync(tmp, { recursive: true, force: true }); console.error(e.message); process.exit(1); });
