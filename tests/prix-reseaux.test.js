"use strict";
const { test } = require("node:test"), assert = require("node:assert");
const P = require("../prix-reseaux.js"), R = P.charger(__dirname + "/../prix-reseaux.json");
const f = (x) => ({ id: "oa-1", title: "Atelier", place: "Bibliothèque du Merlan, Marseille", price: "Voir sur place", link: "https://openagenda.com/bibliotheques-de-marseille/events/atelier", ...x });
const prix = (x) => { const e = f(x); P.appliquer([e], R); return e.price; };
test("chaque réseau a sa page officielle et sa phrase", () => { assert.ok(R.length); for (const r of R) { assert.match(r.preuve, /^https:\/\//); if (r.agenda) assert.match(r.dit, /gratuit/i); else { assert.ok(r.dit && r.prix); assert.match(r.lien, /^https?:\/\/[^/]+\/.+/); } assert.match(r.vu, /^\d{4}-\d\d-\d\d$/); new RegExp(r.lieu); } });
test("animation d'un réseau qui écrit que tout est gratuit : « Gratuit », avec la source", () => { const e = f(); assert.strictEqual(P.appliquer([e], R), 1); assert.strictEqual(e.price, "Gratuit"); assert.strictEqual(e.priceSource, "Bibliothèques de Marseille"); });
test("rien n'est déduit ailleurs", () => {
  for (const x of [{ place: "Place de l'église Saint-André, Marseille" }, { link: "https://openagenda.com/bibliotheque-municipale-de-nantes/events/atelier" }, { link: "https://exemple.fr/bibliotheques-de-marseille" }, { description: "Tarif : 5 €" }, { title: "Concert payant" }, { description: "Participation libre" }]) assert.strictEqual(prix(x), "Voir sur place", JSON.stringify(x));
  assert.strictEqual(prix({ price: "3 €" }), "3 €");
  assert.deepStrictEqual(P.charger("/nulle/part.json"), []); assert.strictEqual(P.appliquer([f()], []), 0);
});
test("billetterie officielle : le prix de la page, pour toutes ses séances, jamais pour une autre page ni sur un prix déjà connu", () => {
  const u = "https://billetterie.musee-augustins.toulouse.fr/selection/timeslotpass?productId=10229521327800";
  assert.strictEqual(prix({ link: u }), "Dès 3 €"); assert.strictEqual(prix({ billetterie: u }), "Dès 3 €");
  assert.strictEqual(prix({ link: u + "1" }), "Voir sur place"); assert.strictEqual(prix({ link: u, price: "8 €" }), "8 €");
  for (const p of ["https://www.helloasso.com/associations/x1/evenements", "Événement payant, billetterie en ligne"]) assert.strictEqual(prix({ link: u, price: p }), "Dès 3 €", p);
  for (const p of ["Entrée libre", "Gratuit sur inscription"]) assert.strictEqual(prix({ link: u, price: p }), p);
  const l = R.filter((r) => r.lien).map((r) => r.lien); assert.strictEqual(new Set(l).size, l.length);
});
