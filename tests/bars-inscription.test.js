// Tests de bars-inscription.js (inscription d'un bar par son patron), sans réseau ni navigateur.
// Lancer :  node tests/bars-inscription.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "bars-inscription.js"), "utf8");
const ID = "community-lieu-bar-1";
const fiche = (o) => Object.assign({ id: ID, city: "paris", category: "Soirée", isPlace: false, date: "2026-12-23", time: "20:00", title: "Le Comptoir Essai", place: "Le Comptoir Essai, Paris", lat: 48.8651, lng: 2.3789, description: "✓ Fiche proposée par le bar · Bar à vins\nTexte" }, o);
function monde(communaute, autres) {
  const w = { state: { communityEvents: communaute, selectedCategories: new Set(["Bar"]) }, addEventListener() {}, __wzSortiesAvant: (l) => l, setTimeout() {}, location: { hash: "" }, document: { readyState: "loading", addEventListener() {} },
    haversineKm: (a, b, c, d) => Math.hypot(a - c, (b - d) * 0.66) * 111 };
  w.window = w; w.allEvents = () => [...w.state.communityEvents, ...autres];
  vm.runInNewContext(SRC, w); return w;
}
const osm = (o) => Object.assign({ id: "osm-1", isPlace: true, category: "Bar", title: "Comptoir Essai", lat: 48.8652, lng: 2.379 }, o);
const T = {
  "une fiche validée devient un lieu « Bar » sans date"() {
    const e = monde([fiche()], []).allEvents()[0];
    assert.deepStrictEqual([e.isPlace, e.category, e.date, e.time, e.style], [true, "Bar", null, "", "vin"]);
  },
  "une soirée de bar n'est pas touchée"() {
    const e = monde([fiche({ id: "community-bar-1" })], []).allEvents()[0];
    assert.deepStrictEqual([e.isPlace, e.category, e.date], [false, "Soirée", "2026-12-23"]);
  },
  "le même bar OpenStreetMap, tout près, ne fait pas doublon"() {
    assert.deepStrictEqual(monde([fiche()], [osm()]).allEvents().map((e) => e.id), [ID]);
  },
  "un bar du même nom ailleurs, ou un autre bar voisin, reste"() {
    assert.strictEqual(monde([fiche()], [osm({ lat: 48.9 }), osm({ id: "osm-2", title: "Le Zinc" })]).allEvents().length, 3);
  },
  "un lieu à visiter validé va dans « À voir », sans doublon avec l'office de tourisme"() {
    const v = fiche({ id: "community-lieu-visite-1", title: "Musée du Port", description: "✓ Fiche proposée par le lieu · Musée\nTexte" });
    const l = monde([v], [osm({ id: "dt-1", category: "À voir", title: "Musée du port" }), osm({ id: "bar-port", title: "Bar du Port" })]).allEvents();
    assert.deepStrictEqual(Array.from(l, (e) => e.id), ["community-lieu-visite-1", "bar-port"]);
    assert.deepStrictEqual([l[0].isPlace, l[0].category, l[0].date, l[0].style], [true, "À voir", null, undefined]);
  },
  "sans bar inscrit, rien ne change"() { assert.strictEqual(monde([], [osm(), osm({ id: "osm-2" })]).allEvents().length, 2); },
  "aucun code dans les textes du public"() {
    const e = monde([fiche({ title: "<img src=x onerror=alert(1)>" })], []).allEvents()[0];
    assert.ok(!/[<>]/.test(e.title + e.place + e.description));
  },
  "rubrique Bar : sorties, puis bars inscrits, puis les autres bars ; rien n'est perdu"() {
    const w = monde([], []), l = [osm(), { id: "concert" }, osm({ id: "p", __wzBar: 1 })];
    assert.deepStrictEqual(Array.from(w.__wzSortiesAvant(l), (e) => e.id), ["concert", "p", "osm-1"]);
    w.state.selectedCategories = new Set(); assert.strictEqual(w.__wzSortiesAvant(l), l);
  },
};
let ko = 0;
for (const n in T) try { T[n](); console.log("ok   " + n); } catch (e) { ko++; console.log("ÉCHEC " + n + "\n" + e.message); }
process.exit(ko ? 1 : 0);
