// Recherche : pas de fausse « faute de frappe » (foire/Loire, trail/trait), courses à pied, expos hors « bal » et « humour ». Lancer : node tests/recherche-juste.test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm"), lis = (f) => fs.readFileSync(__dirname + "/../" + f, "utf8");
const L = [
  { id: "a", title: "Marché de Loire-sur-Rhône", category: "Marché", date: "2026-12-28", place: "Loire" },
  { id: "b", title: "Exposition : un trait de caractère", category: "Expo", date: "2026-12-28", description: "plein d'humour", place: "Musée" },
  { id: "c", title: "Trail des Coursières", category: "Sport", date: "2026-12-28", place: "Stade" },
  { id: "d", title: "Corrida de Noël 10 km", category: "Sport", date: "2026-12-28", place: "Mairie" },
  { id: "e", title: "Le Bal des Créatures", category: "Expo", date: "2026-12-28", place: "Galerie" },
  { id: "f", title: "Bal folk", category: "Soirée", date: "2026-12-28", place: "Salle" },
  { id: "g", title: "Banksy, l'exposition", category: "Expo", date: "2026-12-28", place: "Halle" },
  { id: "h", title: "Corrida, l'opéra", category: "Spectacles", date: "2026-12-28", place: "Théâtre" },
  { id: "j", title: "Atelier vitrail", category: "Atelier", date: "2026-12-28", place: "Abbaye" },
  { id: "i", title: "Rugby : Lyon - Pau", category: "Sport", date: "2026-12-28", place: "Stade" }];
const src = lis("free-search.js"), ctx = { window: { __wzIsoDay: () => "2026-12-27" }, state: { city: "lyon" }, CITIES: {}, baseVisibleEvents: () => L, allEvents: () => L, eventPriceType: () => "", Set, WeakMap, Date, console };
vm.createContext(ctx); vm.runInContext(lis("nouveau/recherche.js"), ctx);
vm.runInContext(src.slice(0, src.indexOf("function __ensureSearchBox")) + ";this.va = (q) => { __searchQuery = q; return baseVisibleEvents().map((e) => e.id).join(''); };", ctx);
assert.strictEqual(ctx.va("foire"), "", "« foire » n'est pas « Loire »");
assert.strictEqual(ctx.va("trai"), "bc", "pendant la frappe");
for (const q of ["trail", "course à pied", "running", "marathon"]) assert.strictEqual(ctx.va(q), "cd", q);
assert.strictEqual(ctx.va("bansky"), "g", "une vraie faute est toujours comprise"); assert.strictEqual(ctx.va("rugbi"), "i");
assert.strictEqual(ctx.va("vitrail"), "j"); assert.strictEqual(ctx.va("trail atelier"), "", "« trail » n'est pas dans « vitrail »"); assert.strictEqual(ctx.va("itrail"), "j", "à l'intérieur d'un mot, seulement si rien d'autre");
assert.strictEqual(ctx.va("bal"), "f"); assert.strictEqual(ctx.va("humour"), "");
// des sorties existent à une autre date : on ne dit pas « Rien trouvé »
const am = lis("nouveau/ameliorations.js"); assert.ok(/ailleurs: true, dit: "À d’autres dates :"/.test(am) && /proche && proche\.ailleurs \? "Rien " \+/.test(am));
console.log("recherche-juste : tout est bon");
