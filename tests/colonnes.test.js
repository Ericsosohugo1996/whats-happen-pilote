"use strict";
// Petit paquet de Paris rangé en colonnes : la liste relue par le site doit être exactement celle écrite par le robot.
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("fs");
const path = require("path");
const { ecrire } = require("../colonnes.js");
const src = fs.readFileSync(path.join(__dirname, "..", "nouveau", "vitesse.js"), "utf8");
const lire = new Function(src.match(/function lireColonnes\(d\) \{[\s\S]*?\n  \}/)[0] + "; return lireColonnes;")();
const tour = (l) => lire(JSON.parse(JSON.stringify(ecrire(l))));

test("rien n'est perdu ni ajouté, champs absents compris", () => {
  const l = [{ id: "a", title: "A", price: null }, { id: "b", photo: "", periodes: [["2026-12-25", "2026-12-26"]] }, { id: "c", title: "C", lat: 0 }];
  assert.deepEqual(tour(l), l);
  assert.equal("title" in tour(l)[1], false);
});
test("vraies sorties de Paris", () => {
  const l = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "events", "paris.json"), "utf8"));
  assert.deepEqual(tour(l), l);
});
test("une liste ordinaire, vide ou abîmée passe sans erreur", () => {
  const l = [{ id: "a" }];
  assert.equal(lire(l), l);
  assert.equal(lire(null), null);
  assert.deepEqual(lire([]), []);
  assert.deepEqual(lire({ n: 0, c: {} }), { n: 0, c: {} });
});
