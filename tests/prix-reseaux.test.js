"use strict";
const { test } = require("node:test"), assert = require("node:assert");
const P = require("../prix-reseaux.js"), R = P.charger(__dirname + "/../prix-reseaux.json");
const f = (x) => ({ id: "oa-1", title: "Atelier", place: "Bibliothèque du Merlan, Marseille", price: "Voir sur place", link: "https://openagenda.com/bibliotheques-de-marseille/events/atelier", ...x });
const prix = (x) => { const e = f(x); P.appliquer([e], R); return e.price; };
test("chaque réseau a sa page officielle et sa phrase", () => { assert.ok(R.length); for (const r of R) { assert.match(r.preuve, /^https:\/\//); assert.match(r.dit, /gratuit/i); assert.match(r.vu, /^\d{4}-\d\d-\d\d$/); new RegExp(r.lieu); } });
test("animation d'un réseau qui écrit que tout est gratuit : « Gratuit », avec la source", () => { const e = f(); assert.strictEqual(P.appliquer([e], R), 1); assert.strictEqual(e.price, "Gratuit"); assert.strictEqual(e.priceSource, "Bibliothèques de Marseille"); });
test("rien n'est déduit ailleurs", () => {
  for (const x of [{ place: "Place de l'église Saint-André, Marseille" }, { link: "https://openagenda.com/bibliotheque-municipale-de-nantes/events/atelier" }, { link: "https://exemple.fr/bibliotheques-de-marseille" }, { description: "Tarif : 5 €" }, { title: "Concert payant" }, { description: "Participation libre" }]) assert.strictEqual(prix(x), "Voir sur place", JSON.stringify(x));
  assert.strictEqual(prix({ price: "3 €" }), "3 €");
  assert.deepStrictEqual(P.charger("/nulle/part.json"), []); assert.strictEqual(P.appliquer([f()], []), 0);
});
