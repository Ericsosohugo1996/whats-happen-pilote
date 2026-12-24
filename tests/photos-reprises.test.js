// Tests de photos-reprises.js — aucun accès réseau.
// Lancer :  node tests/photos-reprises.test.js
"use strict";
const assert = require("assert");
const { reprendrePhotos } = require("../photos-reprises.js");
const S = (o) => Object.assign({ title: "L'Orange de Noël", date: "2026-12-28", lat: 45.35, lng: 1.36 }, o);
const essai = (ev, autre) => { reprendrePhotos([ev], [[autre]]); return ev.photo; };
const P = { photo: "https://img.example.org/a.jpg", photoCredit: "OpenAgenda" };
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };

test("même titre, même lieu : photo et source reprises", () => {
  const e = S({ title: "L'Orange de Noel" }); assert.strictEqual(essai(e, S(P)), P.photo); assert.strictEqual(e.photoCredit, "OpenAgenda");
  assert.strictEqual(essai(S(), S(Object.assign({ date: "2027-01-05" }, P))), P.photo);
});
test("autre ville : jamais", () => assert.strictEqual(essai(S(), S(Object.assign({ lat: 48.85, lng: 2.35 }, P))), undefined));
test("titre passe-partout : même jour exigé", () => {
  const m = { title: "Marché de Noël" }; assert.strictEqual(essai(S(m), S(Object.assign({ date: "2026-12-27" }, m, P))), undefined); assert.strictEqual(essai(S(m), S(Object.assign({}, m, P))), P.photo);
});
test("ni illustration ni photo déjà là", () => {
  assert.strictEqual(essai(S(), S(Object.assign({ photoGeneric: true }, P))), undefined); assert.strictEqual(essai(S({ photo: "x" }), S(P)), "x");
});
console.log(n + " tests réussis");
