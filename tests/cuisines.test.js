// « restaurant italien » : adresses d'OpenStreetMap (idea.js : cuisineDite, tablesOsm), en français, à 10 km au plus. Lancer : node tests/cuisines.test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm"), path = require("path");
const s = fs.readFileSync(path.join(__dirname, "..", "idea.js"), "utf8"), normT = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const urls = [], fiches = [
  { id: "osm-node-1", title: "Da Vinci", lat: 45.76, lng: 4.84, cuisine: "Italienne", address: "1 rue A", website: "javascript:alert(1)" },
  { id: "osm-node-2", title: "Loin", lat: 46.2, lng: 4.84, cuisine: "Italienne" },
  { id: "osm-node-3", title: "Chez Li", lat: 45.76, lng: 4.84, cuisine: "", tags: ["Options végé"], website: "https://exemple.fr" }];
const ctx = { normT, state: { city: "se" }, CITIES: { se: { name: "Saint-Étienne" } }, referencePoint: () => ({ lat: 45.76, lng: 4.84 }), haversineKm: (a, b, c, d) => Math.hypot(a - c, b - d) * 111, Promise, console,
  fetch: (u) => { urls.push(u); return Promise.resolve({ ok: true, json: () => fiches }); } };
vm.createContext(ctx);
vm.runInContext(s.slice(s.indexOf("  var CUISINE = {"), s.indexOf("  function tablesPour(")) + s.slice(s.indexOf("  var tablesVille = {}"), s.indexOf("  // « visiter un château »")), ctx);
const cherche = (k) => ctx.tablesOsm([new RegExp("\\b(" + ctx.CUISINE[k] + ")")]);
(async () => {
  assert.strictEqual(cherche("italien").length, 0, "rien avant la lecture du fichier");
  await Promise.all([ctx.tablesLire(), ctx.tablesLire()]); await ctx.tablesLire();
  assert.deepStrictEqual(urls, ["data/restaurants-test/saint-etienne.json"], "une seule lecture, au bon nom");
  const l = cherche("italien"); assert.deepStrictEqual(Array.from(l, (x) => x.ev.title), ["Da Vinci"], "pas à 49 km");
  assert.strictEqual(l[0].ev.site, "", "seulement une vraie adresse web"); assert.ok(/OpenStreetMap/.test(l[0].ev.credit)); assert.strictEqual(l[0].ev.price, ""); assert.strictEqual(l[0].label, "Vérifie les horaires");
  assert.strictEqual(cherche("vegetarien")[0].ev.kind, "Restaurant, options végétariennes"); assert.strictEqual(l[0].ev.kind, "Cuisine italienne"); assert.strictEqual(cherche("vegetarien")[0].ev.site, "https://exemple.fr");
  // hors connexion : pas de lecture en boucle, une liste vide
  ctx.state.city = "x"; ctx.CITIES.x = { name: "X" }; ctx.fetch = () => Promise.reject(new Error("hors ligne")); await ctx.tablesLire(); assert.strictEqual(ctx.tablesVille.x.length, 0);
  for (const [c, dit] of [["Italienne", "Cuisine italienne"], ["russian", "Cuisine russe"], ["Crêpes", "Crêperie"], ["sushi", "Sushis"], ["Thaïlandaise", "Cuisine thaïlandaise"], ["skewer", "Restaurant"], ["", "Restaurant"]]) assert.strictEqual(ctx.cuisineDite(c), dit);
  // chaque genre qu'on peut chercher est bien rangé
  const vu = (k, c) => new RegExp("\\b(" + ctx.CUISINE[k] + ")").test(normT(ctx.cuisineDite(c)));
  for (const [k, c] of [["japonais", "sushi"], ["libanais", "Libanaise"], ["coreen", "Coréenne"], ["thai", "Thaïlandaise"], ["crepe", "Crêpes"], ["grec", "Grecque"], ["couscous", "Marocaine"], ["alsacien", "tarte flambee"], ["poisson", "Poissons et fruits de mer"], ["indien", "Indienne"], ["chinois", "Chinoise"], ["mexicain", "Mexicaine"]]) assert.ok(vu(k, c), k + " " + c);
  assert.ok(!vu("chinois", "Japonaise") && !vu("indien", "Italienne"));
  console.log("cuisines : tout est bon");
})().catch((e) => { console.error(e); process.exit(1); });
