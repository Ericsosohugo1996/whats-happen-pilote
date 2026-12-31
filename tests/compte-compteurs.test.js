// « Mon compte » : les favoris du compte arrivent après l'ouverture, le nombre affiché doit suivre (il restait à « 0 favoris »)
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const fn = nom => { const a = src.search(new RegExp("^(async )?function " + nom + "\\(", "m")); assert(a >= 0, nom); return src.slice(a, src.indexOf("\n}\n", a) + 3); };
const els = {}; ["account-stat-lieux", "account-stat-favoris", "account-stat-villes", "account-stat-souvenirs"].forEach(i => { els[i] = { textContent: "–" }; });
const compte = { exists: true, data: () => ({ favorites: ["a", "b"], visitedEvents: ["c"] }) };
const doc = { get: () => Promise.resolve(compte), set: () => Promise.resolve() };
const c = { state: { favorites: new Set(), visitedEvents: new Set(), loyalty: { points: 0 } }, window: {}, console, localStorage: { setItem() {} }, auth: { currentUser: { uid: "u" } },
  db: { collection: () => ({ doc: () => doc }) }, renderDiscover() {}, renderLoyalty() {}, renderFavorites() {}, saveLoyalty() {},
  document: { getElementById: i => els[i] || (i === "view-favorites" ? { classList: { contains: () => true } } : null) } };
vm.createContext(c);
vm.runInContext(["majCompteurs", "renderProfileStats", "syncToCloud", "loadFromCloud", "saveVisitedEvents", "saveFavorites"].map(fn).join("\n"), c);
(async () => {
  await c.renderProfileStats(); assert.strictEqual(els["account-stat-favoris"].textContent, "0");
  c.loadFromCloud({ uid: "u" }); await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(els["account-stat-favoris"].textContent, "2", "favoris du compte arrivés"); assert.strictEqual(els["account-stat-lieux"].textContent, "1");
  let refait = 0; (c.window = c.window || {}).__nvSync = () => { refait++; }; c.state.favorites.delete("a"); c.saveFavorites(); assert.strictEqual(refait, 1, "le nombre du cœur est refait tout de suite, même depuis une fiche"); assert.strictEqual(els["account-stat-favoris"].textContent, "1", "favori retiré");
  console.log("compte-compteurs : OK");
})().catch(e => { console.error(e); process.exit(1); });
