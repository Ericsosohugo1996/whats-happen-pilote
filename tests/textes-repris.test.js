// Tests de textes-repris.js — aucun accès réseau.
// Lancer :  node tests/textes-repris.test.js
"use strict";
const assert = require("assert");
const { reprendreTextes } = require("../textes-repris.js");
const S = (o) => Object.assign({ title: "Friendly Fires", date: "2027-01-22", lat: 48.88, lng: 2.34, source: "openagenda" }, o);
const T = "De retour avec un nouvel album, le groupe britannique retrouve la scène française.";
const essai = (ev, autre) => { const e = S(Object.assign({ source: "ticketmaster", description: "Billetterie : La Cigale" }, ev)); reprendreTextes([e], [[S(Object.assign({ description: T }, autre))]]); return e; };
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };

test("même titre, même lieu : texte repris tel quel, source notée", () => { const e = essai(); assert.strictEqual(e.description, T); assert.strictEqual(e.texteSource, "openagenda"); });
test("autre jour : seulement sans date ni heure dans le texte", () => {
  assert.strictEqual(essai({ date: "2027-01-23" }).description, T);
  for (const d of [" Vendredi 22 janvier.", " À 20h30.", " Le 22/01."]) assert(/^Billetterie/.test(essai({ date: "2027-01-23" }, { description: T + d }).description), d);
});
test("titre courant : même jour exigé", () => {
  const m = { title: "Marché de Noël" }; assert.strictEqual(essai(m, m).description, T); assert(/^Billetterie/.test(essai(Object.assign({ date: "2027-01-23" }, m), m).description));
});
test("autre lieu, texte mal exporté, ou vrai texte déjà là : rien", () => {
  assert(/^Billetterie/.test(essai({}, { lat: 45, lng: 4 }).description)); assert(/^Billetterie/.test(essai({}, { description: "[color=#232323]" + T }).description));
  const d = "Une vraie description, assez longue pour être utile."; assert.strictEqual(essai({ description: d }).description, d);
});
console.log(n + " tests réussis");
test("signes techniques ôtés du texte repris", () => { assert.strictEqual(essai({}, { description: "<p>" + T + "</p>" }).description, T); });
