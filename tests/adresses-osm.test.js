// Choix des « Adresses à découvrir » (adresses-osm.js) et fichiers de data/adresses. Lancer : node tests/adresses-osm.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), A = require("../adresses-osm.js");
const f = (o) => Object.assign({ type: "restaurant", meta_osm_type: "node", meta_osm_id: "1", meta_code_com: "69123", meta_name_com: "Lyon", meta_last_update: "2025-01-01", meta_geo_point: { lat: 45.76, lon: 4.84 } }, o);
const dit = (o) => A.cuisinesDe(f(o))[0].map((i) => A.CUISINES[i][1]), pb = (o) => A.cuisinesDe(f(o))[1];
// chaînes : apprises sur toute la France ; un petit groupe local et un nom courant n'en sont pas
const app = A.apprendre(); const v = (n, coms, o) => coms.forEach((c) => app.voir(f(Object.assign({ name: n, meta_code_com: c }, o))));
v("Pizza Partout", ["69123", "33063", "31555", "44109"], { brand: "Pizza Partout" }); v("Le Commerce", ["1", "2", "3", "4", "5"]); v("Mamma Léa", ["69381", "69382", "69383", "69384"], { website: "https://mammalea.fr/x" }); v("Groupe Web", ["1", "2", "3", "4"], { website: "https://www.groupeweb.fr/a" }); v("Chez Zoé", ["1", "2", "3", "4"], { website: "https://www.facebook.com/zoe" });
const vu = app.fini(), non = (o) => A.refus(f(o), vu);
assert.strictEqual(non({ name: "Pizza Partout", brand: "Pizza Partout" }), "chaîne ou groupe"); assert.strictEqual(non({ name: "Pizza Partout" }), "chaîne ou groupe", "fiche sans enseigne");
assert.strictEqual(non({ name: "Autre nom", website: "http://groupeweb.fr" }), "chaîne ou groupe");
for (const o of [{ name: "Le Commerce" }, { name: "Mamma Léa", website: "https://mammalea.fr/x" }, { name: "Chez Zoé", website: "https://www.facebook.com/zoe" }, { name: "Le Petit Léon" }, { name: "Bouillon Chartier Grands Boulevards", brand: "Bouillon Chartier" }, { name: "Pizzeria Da Nino", cuisine: ["pizza"] }, { name: "Étoilé", stars: 1 }]) assert.strictEqual(non(o), "", o.name);
for (const [n, r] of [["McDonald's", "chaîne ou groupe"], ["Léon", "chaîne ou groupe"], ["Resto U' Mabillon", "restauration collective"], ["Istanbul Kebab", "restauration rapide"], ["Le Restaurant", "nom trop vague"]]) assert.strictEqual(non({ name: n }), r, n);
// cuisine : jamais devinée, sauf quand le nom la dit ; une fiche qui se contredit est écartée
assert.deepStrictEqual(dit({ name: "Da Nino", cuisine: ["italian", "pizza"] }), ["Cuisine italienne", "Pizzeria"]); assert.deepStrictEqual(dit({ name: "Crêperie du Port" }), ["Crêperie"]);
assert.strictEqual(pb({ name: "Chez Paul" }), "cuisine inconnue"); assert.strictEqual(pb({ name: "Chez Paul", cuisine: ["xyz"] }), "cuisine non reconnue"); assert.strictEqual(pb({ name: "Saveurs d'Asie", cuisine: ["italian"] }), "cuisine contraire au nom"); assert.strictEqual(pb({ name: "Andy Sushi", cuisine: ["indian"] }), "cuisine contraire au nom");
// horaires : lus en entier, ou pas affichés
assert.strictEqual(A.horaires("Mo-Fr 12:00-14:00,19:00-22:30; Sa 19:00-24:00; Su off; PH off"), "lun. au ven. : 12 h à 14 h et 19 h à 22 h 30 ; sam. : 19 h à 0 h ; dim. : fermé");
for (const h of ["", "sunrise-sunset", "Mo-Fr 12:00-14:00 \"sur réservation\"", "Jul-Aug Mo 12:00-14:00", "12h-14h"]) assert.strictEqual(A.horaires(h), "", h);
assert.strictEqual(A.site("javascript:alert(1)"), ""); assert.strictEqual(A.site("www.a.fr"), "https://www.a.fr");
// doublons
const u = (o) => Object.assign({ lat: 45.76, lng: 4.84, c: [0], tel: "", site: "", court: A.nomCourt(o.n) }, o);
assert.ok(A.doublon(u({ n: "Chez Carlo" }), u({ n: "Restaurant Chez Carlo", lat: 45.7605 }))); assert.ok(!A.doublon(u({ n: "Chez Carlo" }), u({ n: "Chez Carlo", lat: 45.79 }))); assert.ok(!A.doublon(u({ n: "Chez Carlo" }), u({ n: "Chez Mario" })));
assert.ok(!A.doublon(u({ n: "Crêperie Beaubourg", c: [0] }), u({ n: "Resto Beaubourg", c: [60] })), "deux adresses différentes");
// une correction humaine l'emporte ; une fiche pauvre n'est pas éliminée ; un même nom une seule fois
const V = { nom: "Lyon", lat: 45.76, lng: 4.84, max: 10, par: 9 }, F = ["a", "b", "c"].map((x, i) => f({ meta_osm_id: x, name: "Table " + x, cuisine: ["italian"], meta_geo_point: { lat: 45.76 + i / 100, lon: 4.84 } }));
const T = A.trier(F, V, vu, { na: { retirer: true } }); assert.deepStrictEqual(A.choisir(T.uniques, V).map((x) => x.id), ["nb", "nc"]); assert.strictEqual(T.b.exclus["signalé par un visiteur"], 1);
assert.strictEqual(A.trier([f({ name: "Vieille", cuisine: ["thai"], meta_last_update: "2015-01-01" })], V, vu, {}).uniques.length, 0);
// les fichiers publiés
const D = path.join(__dirname, "..", "data", "adresses"), ids = new Set(); let total = 0;
for (const w of A.VILLES) {
  const d = JSON.parse(fs.readFileSync(path.join(D, w.cle + ".json"), "utf8")); total += d.l.length; assert.ok(d.l.length >= 10 && d.l.length <= w.max, w.nom + " " + d.l.length); assert.ok(d.maj);
  const dedans = new Set(); for (const x of d.l) { assert.ok(/^[nwr]\d+$/.test(x[0]) && x[1] && !dedans.has(x[0]), x[0]); dedans.add(x[0]); assert.ok(x[4].length && x[4].every((i) => d.c[i])); assert.ok(Math.abs(x[2] - w.lat) < 0.1 && Math.abs(x[3] - w.lng) < 0.15); assert.ok(!/undefined|null/.test(JSON.stringify(x))); }
}
assert.ok(total > 2500, "trop peu d'adresses : " + total);
console.log("adresses-osm : tout est bon (" + total + " adresses)");
