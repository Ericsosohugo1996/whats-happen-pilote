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
  { id: "k", title: "Karine Dubernet", category: "Spectacles", date: "2026-12-28", place: "Théâtre" },
  { id: "l", title: "Ruy Blas (La Comédie-Française au cinéma)", category: "Spectacles", date: "2026-12-28", place: "Cinéma" },
  { id: "m", title: "Histoires pour les petits", category: "Famille", date: "2026-12-28", place: "Médiathèque", description: "Dès 3 ans. Gratuit." },
  { id: "n", title: "Stage de dessin", category: "Famille", date: "2026-12-28", place: "Médiathèque", description: "Pour les 6-10 ans" },
  { id: "o", title: "Fabrice", category: "Spectacles", date: "2026-12-28", place: "Zénith", description: "Tournée des 5 ans, 20 ans de carrière. Tarif réduit de 3 à 12 ans." },
  { id: "p", title: "Lire avec les tout-petits", category: "Famille", date: "2026-12-28", place: "Médiathèque", description: "Pour les enfants de moins de 3 ans" },
  { id: "q", title: "3 ans Deepsea Grooves", category: "Soirée", date: "2026-12-28", place: "Club" },
  { id: "r", title: "Paris Match Hors Champ", category: "Sport", date: "2026-12-28", place: "Galerie" },
  { id: "s", title: "Toulouse FC / OGC Nice", category: "Sport", date: "2026-12-28", place: "Stadium" },
  { id: "t", title: "Loto du Foot", category: "Sport", date: "2026-12-28", place: "Salle" },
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
assert.strictEqual(ctx.va("karting"), "", "« karting » n'est pas « Karine »"); assert.strictEqual(ctx.va("humour"), "", "la Comédie-Française n'est pas de l'humour");
assert.strictEqual(ctx.va("match"), "si"); assert.strictEqual(ctx.va("match de foot"), "s"); assert.strictEqual(ctx.va("foot"), "s"); assert.strictEqual(ctx.va("sport"), "cdrsti");
assert.strictEqual(ctx.va("3 ans"), "mp", "un tarif n'est pas un âge conseillé"); assert.strictEqual(ctx.va("enfant de 8 ans"), "mn"); assert.strictEqual(ctx.va("2 ans"), "p"); assert.strictEqual(ctx.va("atelier pour 12 ans"), "");
// des sorties existent à une autre date : on ne dit pas « Rien trouvé »
const am = lis("nouveau/ameliorations.js"); assert.ok(/ailleurs: true, dit: "À d’autres dates :"/.test(am) && /proche && proche\.ailleurs \? "Rien " \+/.test(am));
console.log("recherche-juste : tout est bon");
