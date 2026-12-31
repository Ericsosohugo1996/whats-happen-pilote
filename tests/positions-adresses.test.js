// Un même point « centre-ville » donné à des adresses différentes (Nancy, Paris, Besançon, 30 déc. 2026).
const test = require("node:test"), assert = require("node:assert");
const P = require("../positions-adresses.js"), TABLE = require("../positions-adresses.json");
const L = (...p) => p.map((place, i) => ({ id: "x" + i, place, lat: 48.69, lng: 6.18 }));
const MUSEE = "Musée des Beaux-Arts 3 place Stanislas, Nancy", CONS = "Conservatoire régional du Grand Nancy 1-3 Rue Michel Ney, Nancy", POIREL = "3 rue Victor Poirel Galerie Poirel, Nancy";
test("trois rues au même point : chacune retrouve sa place", () => {
  const l = L(MUSEE, CONS, POIREL); assert.deepEqual(P.corriger(l, TABLE), { points: 1, corrigees: 3 });
  assert.equal(new Set(l.map((e) => e.lat + "," + e.lng)).size, 3);
});
test("deux rues au même point, ou adresse inconnue de la table : rien ne change", () => {
  const l = L(MUSEE, CONS); P.corriger(l, TABLE); assert.ok(l.every((e) => e.lat === 48.69));
  const m = L(MUSEE, CONS, POIREL, "99 rue Inconnue, Nancy", "Nancy, Nancy"); P.corriger(m, TABLE); assert.equal(m[3].lat, 48.69); assert.equal(m[4].lat, 48.69);
});
test("même rue, même commune, sinon refus", () => {
  assert.ok(P.memeRue("rue Sainte-Catherine", "Rue Sainte Catherine")); assert.ok(!P.memeRue("avenue Pinchard", "Avenue Raymond Pinchard"));
  assert.ok(P.memeCommune("3 rue X, 75013 Paris", "Paris")); assert.ok(!P.memeCommune("Quai, Auxerre", "Brienon-sur-Armançon"));
});
test("table : des points en France, écrits une fois", () => { const v = Object.values(TABLE); assert.ok(v.length > 200); for (const [a, b] of v) assert.ok(a > 41 && a < 51.2 && b > -5.3 && b < 9.7); });
