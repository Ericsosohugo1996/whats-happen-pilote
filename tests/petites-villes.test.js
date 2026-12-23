// Petites villes : réveillons bien rangés, concerts de la grande ville proche ajoutés seulement là où il en manque
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), { rangerReveillons } = require("../reveillons.js");
let ok = 0; const t = (n, f) => { f(); ok++; console.log("ok —", n); };
const r = (title, category, plus) => { const e = Object.assign({ title, category, date: "2026-12-31", source: "datatourisme" }, plus); rangerReveillons([e]); return e.category; };
t("un réveillon rangé en Divers, Expo, Marché ou Sport va dans Soirée", () => { for (const c of ["Divers", "Expo", "Marché", "Sport", "Famille"]) assert.strictEqual(r("Réveillon de la Saint-Sylvestre au Domaine du Lac", c), "Soirée"); });
t("les vrais spectacles, concerts, sorties sportives et fêtes d'enfants ne bougent pas", () => {
  assert.strictEqual(r("Le Cid de Corneille pour le réveillon", "Spectacles", { source: "openagenda" }), "Spectacles");
  assert.strictEqual(r("Réveillon", "Spectacles", { place: "Théâtre municipal" }), "Spectacles");
  assert.strictEqual(r("Sortie vélo du nouvel an", "Sport"), "Sport"); assert.strictEqual(r("Nouvel An des enfants", "Famille"), "Famille");
  assert.strictEqual(r("Réveillon de Noël", "Divers", { date: "2026-12-24" }), "Divers"); assert.strictEqual(r("Réveillon", "Divers", { source: "ticketmaster" }), "Divers"); });
const src = fs.readFileSync(path.join(__dirname, "../data-loader.js"), "utf8"), i = src.indexOf("  var caCache = {};"), corps = src.slice(i, src.indexOf("\n  };\n", i) + 5);
const V = { petite: { lat: 49.92, lng: 1.08 }, grande: { lat: 49.44, lng: 1.09 }, loin: { lat: 48.9, lng: 1.09 }, enorme: { lat: 49.8, lng: 1.08 }, vide: { lat: 49.9, lng: 1.1 } };
const autour = (concerts, events) => { const w = { window: {}, CITIES: V, index: { concerts, events: events || {} }, haversineKm: (a, b, c, d) => Math.hypot(a - c, (b - d) * 0.65) * 111 }; vm.runInNewContext(corps, w); return (k) => Array.from(w.window.__wzConcertsAutour(k)); };
t("ville avec peu de concerts : la grande ville à moins de 60 km, jamais plus loin, jamais un fichier trop lourd", () => assert.deepStrictEqual(autour({ petite: 3, grande: 55, loin: 90, enorme: 1600, vide: 1 }, { enorme: 7000 })("petite"), ["grande"]));
t("ville déjà bien fournie : rien n'est ajouté", () => assert.deepStrictEqual(autour({ petite: 10, grande: 55 })("petite"), []));
t("ancien index sans « concerts » : rien ne casse", () => assert.deepStrictEqual(autour(undefined)("petite"), []));
console.log(ok + " tests réussis");
