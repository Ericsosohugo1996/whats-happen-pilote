// Favoris : la pastille du cœur et « Mon compte » ne comptent que ce que la liste peut montrer (vu chez Eric : pastille à 2, liste vide)
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "nouveau", "favoris.js"), "utf8");
const a = src.indexOf('  var CLE = "wz-fav-hors"'), b = src.indexOf("  renderFavorites = function"); assert(a > 0 && b > a);
const garde = {}, base = { "ici-1": { id: "ici-1" }, "ancien-1": { id: "ici-1" }, "expo-2026-01-01": { id: "expo-2026-01-01" } };
const c = { window: { __wzIsoDay: () => "2026-12-28" }, state: { city: "paris", favorites: new Set() }, findEventById: i => base[i] || null,
  localStorage: { getItem: k => garde[k] || null, setItem: (k, v) => { garde[k] = v; }, removeItem: k => { delete garde[k]; } } };
vm.createContext(c); vm.runInContext(src.slice(a, b) + "\nthis.noterHors = noterHors;", c);
const n = (...l) => { c.state.favorites = new Set(l); return c.window.__nvFavN(); };
assert.strictEqual(n(), 0);
assert.strictEqual(n("ici-1", "ancien-1"), 1, "ancien identifiant : la même sortie");
assert.strictEqual(n("tm-x-2026-11-02", "oa-y-2026-12-27"), 0, "passées");
assert.strictEqual(n("tm-x-2026-12-28", "tm-x-2027-02-01"), 2, "aujourd'hui et plus tard");
assert.strictEqual(n("expo-2026-01-01"), 1, "commencée avant, encore à l'affiche");
assert.strictEqual(n("oa-1234"), 1, "autre ville, pas encore cherchée");
c.noterHors(["oa-1234", "ici-1"]); assert.strictEqual(n("oa-1234", "ici-1"), 1, "sans page : ne compte plus ; retrouvée : compte");
assert.strictEqual(c.state.favorites.size, 2, "aucun favori retiré");
c.noterHors([]); assert.strictEqual(n("oa-1234"), 1); assert(!("wz-fav-hors" in garde));
console.log("favoris-nombre : OK");
