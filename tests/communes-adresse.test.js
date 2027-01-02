"use strict";
const { test } = require("node:test"), assert = require("node:assert");
const C = require("../communes-adresse.js"), communes = require("../communes-recherche.json"), idx = C.index(communes);
const km = (a, b, c, d) => { const r = Math.PI / 180, s = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };
const V = { paris: [48.8566, 2.3522], laval: [48.0707, -0.7734], grenoble: [45.1885, 5.7245], gueret: [46.1719, 1.8714], lille: [50.6292, 3.0573], calais: [50.9513, 1.8587] };
const nom = (p) => { const c = C.commune(p, idx); return c ? c[0] : null; };
test("la commune de l'adresse : code postal et nom ensemble, sinon rien", () => {
  assert.strictEqual(nom("Espace Mayenne, 2 Rue Josephine Baker 53000 Laval"), "Laval");
  assert.strictEqual(nom("Opéra Théâtre, Jardin des plantes 42000 Saint Etienne"), "Saint-Étienne");
  assert.strictEqual(nom("La Forge, Rue Frédéric Chopin, 76700, Harfleur"), "Harfleur");
  assert.strictEqual(nom("Ninkasi, 1 Rue du President Carnot 69002 Lyon, France"), "Lyon");
  assert.strictEqual(nom("Ninkasi, Lyon"), null, "sans code postal");
  assert.strictEqual(nom("Salle, 53000 Lyon"), null, "code postal et nom ne vont pas ensemble");
  assert.strictEqual(nom("Départ 53000 Laval, arrivée 72000 Le Mans"), null, "deux communes");
});
test("une sortie à plus de 25 km de son adresse rejoint sa vraie ville", () => {
  const l = [{ id: "oa-1", city: "paris", place: "Espace Mayenne, 2 Rue Josephine Baker 53000 Laval", lat: 48.862725, lng: 2.287592 },
    { id: "oa-2", city: "gueret", place: "Grand Angle, Place des Arcades 38500 Voiron", lat: 46.103709, lng: 2.307129 },
    { id: "oa-3", city: "paris", place: "Salle Pleyel, 252 rue du Faubourg Saint-Honoré 75008 Paris", lat: 48.877, lng: 2.301 },
    { id: "oa-4", city: "lille", place: "Salle des fêtes", lat: 50.6, lng: 3.06 }];
  assert.deepStrictEqual(C.corriger(l, communes, V, km), { corrigees: 2, autreVille: 2 });
  assert.deepStrictEqual(l.map((e) => e.city), ["laval", "grenoble", "paris", "lille"]);
  assert.strictEqual(l[0].lat, 48.081953); assert.strictEqual(l[2].lat, 48.877); assert.ok(!l[1].loin);
});
