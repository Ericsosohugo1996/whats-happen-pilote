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
