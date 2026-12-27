// Recherche : mots courts cherchés en entier (free-search.js), lieux à voir (idee : lieuVu), « danser » sans les repas ni le gospel. Lancer : node tests/recherche-lieux.test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm");
const lis = (f) => fs.readFileSync(__dirname + "/../" + f, "utf8");
// 1. « lac » n'est pas dans « place », « spa » n'est pas dans « spectacle à l'espace »
{
  const L = [["Le Lac des Cygnes", "Opéra"], ["Concert", "Place Bellecour"], ["Spectacle", "Espace Gerson"], ["Club ados", "MJC"], ["Conférence", "Adopter un chat"], ["Festival Lumière", "Institut"]].map(([title, place], i) => ({ id: "abcdef"[i], title, place }));
  const src = lis("free-search.js"), ctx = { window: {}, baseVisibleEvents: () => L, Set, console };
  vm.createContext(ctx); vm.runInContext(src.slice(0, src.indexOf("function __ensureSearchBox")) + ";this.va = (q) => { __searchQuery = q; return baseVisibleEvents().map((e) => e.id).join(''); };", ctx);
  assert.strictEqual(ctx.va("lac"), "a"); assert.strictEqual(ctx.va("spa"), ""); assert.strictEqual(ctx.va("ado"), "d");
  assert.strictEqual(ctx.va("fest"), "f", "pendant la frappe, le début du mot suffit"); assert.strictEqual(ctx.va("specta"), "c"); assert.strictEqual(ctx.va(""), "abcdef");
}
// 2. lieux à voir : le nom commence par le genre de lieu, jamais un logement ni une boutique
{
  const s = lis("idea.js"), normT = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(), ctx = { normT };
  vm.createContext(ctx); vm.runInContext(s.slice(s.indexOf("  var A_VOIR = ["), s.indexOf("  function aVoir(r)")), ctx);
  const va = (k, title, description, essentiel) => ctx.lieuVu(ctx.A_VOIR.find((x) => x[0] === k), { title, description, essentiel }, normT(title));
  for (const t of ["Château de Belcastel", "Le Donjon du château", "Forteresse de Polignac", "Ruines du château et des remparts"]) assert.ok(va("chateau", t), t);
  for (const t of ["MJC d'Onet-le-Château", "Gîte du château", "Relais & Châteaux Pierre Orsi", "Chambre d'hôte du château de Belcastel", "Le Grill du Château"]) assert.ok(!va("chateau", t), t);
  assert.ok(!va("chateau", "Château de Canac", "Dans un parc centenaire, 3 chambres d'hôtes de prestige"));
  assert.ok(va("jardin", "Parc du Château du Colombier")); assert.ok(!va("jardin", "405 du Parc")); assert.ok(!va("jardin", "Parc des expositions"));
  assert.ok(va("lac", "lac de la Brienne", "", "lac")); assert.ok(!va("lac", "réservoir d'aqueduc de l'Angélique", "", "lac"));
  assert.ok(va("balade", "bois Séjour", "", "forêt")); assert.ok(va("vue", "Point de vue, table d'orientation"));
}
// 3. « danser » : un club, oui ; un repas de réveillon ou un gospel rangés en « Soirée », non ; « soirée » garde tout
{
  const L = [["a", "Soirée techno", ""], ["b", "Repas du nouvel an", ""], ["c", "Gospel de Noël", ""], ["d", "Repas dansant", ""], ["e", "Nuit au Macbar", ""]].map(([id, title, description]) => ({ id, title, description, category: "Soirée", date: "2026-12-31", time: "21:00" }));
  const ctx = { window: { __wzIsoDay: () => "2026-12-25" }, state: { city: "lyon" }, CITIES: {}, allEvents: () => L, eventPriceType: () => "", WeakMap, Set, Date, console };
  vm.createContext(ctx); vm.runInContext(lis("nouveau/recherche.js"), ctx);
  const R = ctx.window.WzRecherche, ids = (q) => { const r = R.lire(q); return L.filter((e) => R.garde(e, r)).map((e) => e.id).join(""); };
  assert.strictEqual(ids("danser"), "ade"); assert.strictEqual(ids("soirée"), "abcde"); assert.strictEqual(R.lire("danser").types[0][1], "Soirées", "la case « Danser » reste allumée");
}
console.log("recherche-lieux : tout est bon");
