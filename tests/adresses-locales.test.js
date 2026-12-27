// « Adresses à découvrir » dans la recherche (adresses-locales.js, idea.js). Lancer : node tests/adresses-locales.test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm"), path = require("path"), lis = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const A = require("../adresses-osm.js"), src = lis("adresses-locales.js"), idea = lis("idea.js");
const fiche = { maj: "2026-11-22", c: ["Cuisine italienne", "Pizzeria", "Cuisine japonaise", "Sushis, cuisine japonaise", "Cuisine régionale"], l: [["n1", "Loin & Co", 45.80, 4.84, [0]], ["n2", "Da <b>Vinci", 45.761, 4.84, [0, 1], "Vers 1 Rue A, Lyon 2e", "lun. : 12 h à 14 h 30", "exemple.fr"], ["n3", "Pizza Seule", 45.762, 4.84, [1]], ["n4", "Trop loin", 46.2, 4.84, [0]], ["n5", "Koto", 45.77, 4.84, [2, 3]], ["n6", "Tokyo", 45.77, 4.84, [2]]] };
const urls = []; let reponse = () => Promise.resolve({ ok: true, json: () => fiche });
const doc = { getElementById: () => null, createElement: () => ({}), head: { appendChild() {} }, addEventListener() {} };
const ctx = { window: {}, document: doc, state: { city: "ly" }, CITIES: { ly: { name: "Lyon", lat: 45.76, lng: 4.84 }, se: { name: "Saint-Étienne", lat: 45.439, lng: 4.387 }, ro: { name: "Rodez", lat: 44.35, lng: 2.57 } }, haversineKm: (a, b, c, d) => Math.hypot(a - c, b - d) * 111, Promise, console, fetch: (u) => { urls.push(u); return reponse(); }, encodeURIComponent };
vm.createContext(ctx); vm.runInContext(src, ctx); const W = ctx.window.WzAdresses;
const CUISINE = {}; vm.runInNewContext(idea.slice(idea.indexOf("  var CUISINE = {"), idea.indexOf("  // le genre de table cherché")) + ";Object.assign(out, CUISINE);", { out: CUISINE });
const re = (k) => { assert.ok(CUISINE[k], k); return [new RegExp("\\b(" + CUISINE[k] + ")")]; }, noms = (h) => (h ? [...h.matchAll(/<summary><span><b>(.*?)<\/b><small>/g)].map((m) => m[1]) : []);
(async () => {
  let appels = 0; const pret = () => appels++;
  assert.strictEqual(W.chercher(re("italien"), [], pret), null); W.chercher(re("italien"), [], pret); await new Promise((r) => setTimeout(r, 5));
  assert.deepStrictEqual(urls, ["data/adresses/lyon.json"], "une seule lecture"); assert.ok(appels);
  const h = W.chercher(re("italien"), [], pret);
  assert.deepStrictEqual(noms(h), ["Da &lt;b&gt;Vinci", "Loin &amp; Co"], "les plus proches d'abord, sans simple pizzeria, 10 km au plus");
  for (const t of ["Adresses à découvrir autour de vous", "ne sont pas vérifiés par Whazup", "Vérifie les horaires avant de te déplacer.", "Horaires non renseignés.", "https://www.openstreetmap.org/copyright", "ODbL", "le centre de Lyon", "Adresse fermée", "Doublon", "https://exemple.fr"]) assert.ok(h.includes(t), t);
  assert.ok(!/recommand|meilleur|étoile|note |avis/i.test(h.replace(/href="[^"]*"/g, "")), "aucune qualité inventée"); assert.ok(!/<img/.test(h), "aucune photo");
  assert.deepStrictEqual(noms(W.chercher(re("italien"), [], pret, 2)), ["Da &lt;b&gt;Vinci"], "à moins de 2 km"); assert.deepStrictEqual(noms(W.chercher(re("italien"), [{ ev: { title: "LOIN & co" } }], pret)), ["Da &lt;b&gt;Vinci"], "déjà dans nos résultats");
  assert.deepStrictEqual(noms(W.chercher(re("sushi"), [], pret)), ["Koto"]); assert.strictEqual(W.chercher(re("coreen"), [], pret), null, "rien : pas de bloc");
  ctx.state.userPos = { lat: 45.80, lng: 4.84 }; assert.deepStrictEqual(noms(W.chercher(re("italien"), [], pret))[0], "Loin &amp; Co"); assert.ok(W.chercher(re("italien"), [], pret).includes("ta position"));
  ctx.state.userPos = { lat: 48.85, lng: 2.35 }; assert.ok(W.chercher(re("italien"), [], pret).includes("le centre de Lyon"), "à Paris, on prépare Lyon"); ctx.state.userPos = null;
  assert.strictEqual(W.fiche("n2").title, "Da <b>Vinci"); assert.strictEqual(W.fiche("zz"), null);
  // ville non couverte : aucune requête ; panne : pas de boucle, puis nouvel essai à la recherche suivante
  ctx.state.city = "ro"; urls.length = 0; assert.strictEqual(W.chercher(re("italien"), [], pret), null); assert.strictEqual(urls.length, 0);
  ctx.state.city = "se"; reponse = () => Promise.reject(new Error("hors ligne")); appels = 0; W.chercher(re("italien"), [], pret); await new Promise((r) => setTimeout(r, 5)); assert.strictEqual(appels, 0); W.chercher(re("italien"), [], pret); assert.deepStrictEqual(urls, ["data/adresses/saint-etienne.json", "data/adresses/saint-etienne.json"]);
  // les 40 villes du robot et du site sont les mêmes ; chaque cuisine qu'on peut chercher existe dans les données
  const liste = /var VILLES = "(.*?)"/.exec(src)[1].trim().split(" "); assert.deepStrictEqual(liste.slice().sort(), A.VILLES.map((v) => v.cle).sort());
  const vu = (k, l) => re(k)[0].test(A.norm(l)); for (const [k, l] of [["japonais", "Ramen, cuisine japonaise"], ["traditionnel", "Bistrot"], ["indien", "Cuisine indienne"], ["libanais", "Cuisine libanaise"], ["crepe", "Crêperie"], ["poisson", "Poissons et fruits de mer"], ["vegetarien", "options végétariennes"]]) { assert.ok(vu(k, l), k); assert.ok(l === "options végétariennes" || A.CUISINES.some((c) => c[1] === l), l); }
  assert.ok(!vu("chinois", "Cuisine japonaise") && !vu("indien", "Cuisine italienne"));
  console.log("adresses-locales : tout est bon");
})().catch((e) => { console.error(e); process.exit(1); });
