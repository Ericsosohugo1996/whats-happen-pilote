"use strict";
const test = require("node:test"), assert = require("node:assert"), { appliquer, charger } = require("../prix-du-texte.js");
const L = [{ id: "dt-1", prix: "8 €", dit: "Entrée 8 €" }, { id: "oa-5", prix: "Gratuit", dit: "Entrée libre, sans" }];
const passe = (e) => { appliquer([e], L); return e.price; };
test("la phrase est dans le texte : prix de l'organisateur", () => {
  assert.strictEqual(passe({ id: "dt-1", price: "Voir sur place", description: "Salle des fêtes\nEntrée 8 €" }), "8 €");
  assert.strictEqual(passe({ id: "oa-5-2027-01-09-h1000", price: "", description: "Tricot. Entrée libre, sans inscription." }), "Gratuit");
});
test("texte changé, autre fiche ou prix déjà connu : rien ne bouge", () => {
  assert.strictEqual(passe({ id: "dt-1", price: "Voir sur place", description: "Entrée 10 €" }), "Voir sur place");
  assert.strictEqual(passe({ id: "oa-55-2027-01-09", price: "", description: "Entrée libre, sans inscription." }), "");
  assert.strictEqual(passe({ id: "dt-1", price: "12 €", description: "Entrée 8 €" }), "12 €");
});
test("chaque ligne a une phrase et un prix lisible", () => {
  const ids = new Set();
  for (const l of charger()) { assert.ok(l.id && l.dit.length > 6, l.id); assert.match(l.prix, /^(Gratuit|(De |Dès |Prix libre, dès )?\d+(,\d\d)? €.*)$/); ids.add(l.id); }
  assert.ok(ids.size > 100);
});
