// Tests de billetterie.js et du titre des matchs (doublons.js) — aucun accès réseau.  Lancer :  node tests/billetterie.test.js
"use strict";
const assert = require("assert");
const { garderBilletterie } = require("../billetterie.js"), { retirerDoublons } = require("../doublons.js");
const TM = "https://www.ticketmaster.fr/fr/manifestation/x-billet/idmanif/1/idseance/2";
const src = [[{ id: "tm-1", date: "2027-01-02", time: "16:35", link: TM }, { id: "tm-2", date: "2027-01-02", time: "16:35", link: "https://exemple.fr/" }]];
const ev = (o) => Object.assign({ id: "oa-1", date: "2027-01-02", time: "16:35", link: "https://openagenda.com/x", anciensIds: ["tm-1"] }, o);
const lien = (o) => { const e = ev(o); garderBilletterie([e], src); return e.billetterie; };
assert.strictEqual(lien({}), TM);
assert.strictEqual(ev({}).link, "https://openagenda.com/x");
assert.strictEqual(lien({ time: "20:00" }), undefined);                       // autre séance
assert.strictEqual(lien({ date: "2027-01-03" }), undefined);                  // autre jour
assert.strictEqual(lien({ dateFin: "2027-01-05" }), undefined);               // plusieurs jours
assert.strictEqual(lien({ anciensIds: ["tm-2"] }), undefined);                // pas une billetterie connue
assert.strictEqual(lien({ anciensIds: undefined }), undefined);
assert.strictEqual(lien({ link: TM.replace("/1/", "/9/") }), undefined);      // a déjà son lien
const m = { city: "lyon", category: "Sport", date: "2027-01-02", time: "16:35", place: "Matmut Stadium de Gerland, 353 Avenue Jean Jaurès, Lyon", lat: 45.7238, lng: 4.8322, description: "", price: "" };
for (const inverse of [false, true]) {
  const l = [Object.assign({}, m, { id: "tm", source: "ticketmaster", title: "Lou Rugby / Racing 92" }), Object.assign({}, m, { id: "oa", source: "openagenda", title: "Lou Rugby - Saison 2026/2027", photo: "p.jpg", link: "https://openagenda.com/x" })];
  const r = retirerDoublons(inverse ? l.reverse() : l, { rememberOldId() {} }).items;
  assert.deepStrictEqual(r.map((e) => e.title), ["Lou Rugby / Racing 92"]); assert.strictEqual(r[0].photo, "p.jpg");
}
console.log("tests billetterie réussis");
