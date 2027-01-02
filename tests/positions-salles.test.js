"use strict";
const { test } = require("node:test"), assert = require("node:assert");
const S = require("../positions-salles.js"), T = require("../positions-salles.json");
const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return 6371 * Math.hypot(x, y); };
const V = { cannes: [43.5528, 7.0174], toulouse: [43.6045, 1.444], annecy: [45.8992, 6.1294] };
const ev = (o) => ({ id: "tm-1", city: "cannes", lat: 43.51975, lng: 7.051253, place: "Palais des Festivals-Theatre Debussy, 1 Boulevard de la Croisette, 06400 Cannes", ...o });
test("salle mal placée : la position de son adresse", () => {
  const l = [ev(), ev({ lat: 43.5507, lng: 7.0182 }), ev({ id: "dt-1" }), ev({ place: "Palais, Cannes" })];
  assert.deepStrictEqual(S.corriger(l, T, V, km), { corrigees: 1, autreVille: 0 });
  assert.ok(km(l[0].lat, l[0].lng, 43.550654, 7.018167) < 0.2); assert.strictEqual(l[1].lat, 43.5507); assert.strictEqual(l[2].lat, 43.51975); assert.strictEqual(l[3].lat, 43.51975);
});
test("salle d'une autre région : la sortie rejoint la bonne ville", () => {
  const e = ev({ city: "toulouse", lat: 43.6, lng: 1.44, place: "Auditorium Seynod, 1, place de l'Hôtel de Ville, 74600, Seynod" });
  assert.deepStrictEqual(S.corriger([e], T, V, km), { corrigees: 1, autreVille: 1 }); assert.strictEqual(e.city, "annecy");
});
test("table : positions en France", () => { for (const [k, p] of Object.entries(T)) assert.ok(p[0] > 41 && p[0] < 51.5 && p[1] > -5.5 && p[1] < 10, k); });
const N = require("../positions-salles-noms.json"), TOURS = { tours: [47.39, 0.69] };
test("salle reconnue à son nom, écrite de plusieurs façons", () => {
  const l = ["Auditorium Espace Malraux, Parc des Bretonnieres, 37300 Joue Les Tours", "Espace Malraux / Auditorium, Parc des Bretonnières, 37300, Joué-Lès-Tours", "Espace Malraux, 67, Place François Mitterrand, 73000, Chambery"]
    .map((place, i) => ({ id: "oa-" + i, city: "tours", lat: 47.3441, lng: 0.6609, place }));
  assert.deepStrictEqual(S.parNom(l, N, TOURS, km), { corrigees: 2, autreVille: 0 });
  assert.strictEqual(l[0].lat, l[1].lat); assert.strictEqual(l[0].lng, l[1].lng); assert.strictEqual(l[2].lat, 47.3441);
});
test("office de tourisme : corrigé seulement au-delà de 1 km", () => {
  const p = "Rue du Zénith Zénith du Grand Nancy, Maxéville", l = [{ id: "dt-1", city: "nancy", lat: 48.7161, lng: 6.1706, place: p }, { id: "dt-2", city: "nancy", lat: 48.7100, lng: 6.1400, place: p }];
  assert.strictEqual(S.parNom(l, N, { nancy: [48.69, 6.18] }, km).corrigees, 1); assert.strictEqual(l[0].lat, 48.711787); assert.strictEqual(l[1].lat, 48.71);
});
test("table des noms : écrite comme elle est comparée, en France, avec sa source", () => {
  for (const [nom, adr, lat, lng, source] of N) { assert.ok(/^[a-z0-9 ]+$/.test(nom + adr), nom); assert.ok(lat > 41 && lat < 51.5 && lng > -5.5 && lng < 10, nom); assert.ok(source, nom); }
});
