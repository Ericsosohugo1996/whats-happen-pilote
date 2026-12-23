// Compléments en direct (brocantes, OpenAgenda, Paris Data) : seulement la ville affichée, une seule fois. Lancer : node tests/bonus-villes.test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm");
const app = fs.readFileSync(__dirname + "/../app.js", "utf8");
const debut = app.indexOf("const __bonusVu ="), fin = app.indexOf("// fusionnés avec les événements saisis à la main (SEED_EVENTS).\nconst OPENAGENDA_KEY");
assert(debut > 0 && fin > debut, "chargerBonusVilles introuvable dans app.js");

function monde(o) {
  const appels = { b: [], a: [], p: 0 };
  const w = vm.createContext({
    URLSearchParams, Set, Array, Object, Promise, String, console,
    location: { search: o.lien || "" },
    BROCANTE_CITY_SLUGS: { lyon: "Lyon-69", paris: "Paris-75", rouen: "Rouen-76", macon: "Mâcon-71" },
    OPENAGENDA_SOURCES: [{ cityKey: "rouen" }, { cityKey: "rouen" }, { cityKey: "paris" }],
    CITIES: { lyon: { lat: 45.76, lng: 4.84 }, macon: { lat: 46.31, lng: 4.83 }, rouen: { lat: 49.44, lng: 1.1 }, paris: { lat: 48.86, lng: 2.35 } },
    haversineKm: (a, b, c, d) => Math.hypot((a - c) * 111, (b - d) * 78),
    state: { favorites: new Set(o.favoris || []), userPos: o.pos || null, radiusKm: 20, openAgendaEvents: [], brocanteEvents: [] },
    fetchAllOpenAgendaEvents: (v) => { appels.a.push(...v); return Promise.resolve([]); },
    fetchAllBrocantes: (v) => { appels.b.push(...v); return Promise.resolve([]); },
    fetchParisEvents: () => { appels.p++; return Promise.resolve([]); }, renderDiscover() {},
  });
  vm.runInContext(app.slice(debut, fin), w);
  return { appels, va: (v) => { w.v = v; vm.runInContext("chargerBonusVilles(v)", w); } };
}
let m = monde({}); m.va([]); assert.deepStrictEqual(m.appels, { b: [], a: [], p: 0 }, "aucune ville choisie : rien");
m.va(["lyon"]); m.va(["lyon"]); assert.deepStrictEqual(m.appels, { b: ["lyon"], a: [], p: 0 }, "Lyon : une demande, une fois");
m.va(["paris"]); m.va(["paris"]); assert.deepStrictEqual(m.appels, { b: ["lyon", "paris"], a: ["paris"], p: 1 }, "Paris Data seulement à Paris");
m = monde({ pos: { lat: 46.1, lng: 4.8 } }); m.va(["macon"]); assert.deepStrictEqual(m.appels.b.sort(), ["lyon", "macon"], "position : préfectures voisines aussi");
m = monde({ favoris: ["vg-12-2026-12-27"] }); m.va(["lyon"]); assert.strictEqual(m.appels.b.length, 4, "favori brocante : toutes les brocantes");
m = monde({ favoris: ["oa-123-2026-12-27"] }); m.va(["lyon"]); assert.strictEqual(m.appels.a.length, 0, "favori des robots : rien de plus");
m = monde({ lien: "?ev=oa-123" }); m.va(["lyon"]); assert(m.appels.a.includes("rouen"), "lien sans ville : tous les agendas");
m = monde({}); m.va(null); assert.strictEqual(m.appels.b.length, 4, "sans data-loader : comme avant");
console.log("bonus-villes : tout est bon");
