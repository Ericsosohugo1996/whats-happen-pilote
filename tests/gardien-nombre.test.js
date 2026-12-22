// Tests de gardien-nombre.js — aucun accès réseau.  Lancer : node tests/gardien-nombre.test.js
"use strict";
const assert = require("assert"), REC = require("../recurrence.js");
const { couverture, trous, chutes, incomplet } = require("../gardien-nombre.js");
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };
const V = [{ key: "paris", name: "Paris", lat: 48.85, lng: 2.35 }], J = "2027-01-16";
const s = (d) => ({ begin: d + "T20:00:00+01:00", end: d + "T22:00:00+01:00" });
const f = (uid, t, jours, x) => Object.assign({ uid, title_fr: t, location_city: "Paris", location_name: "Théâtre X", location_coordinates: { lat: 48.86, lon: 2.34 }, firstdate_begin: s(jours[0]).begin, lastdate_end: s(jours[jours.length - 1]).end, timings: JSON.stringify(jours.map(s)) }, x);
const e = (uid, t, d, x) => Object.assign({ id: "oa-" + uid + "-" + d, title: t, date: d, lat: 48.86, lng: 2.34, place: "Théâtre X" }, x);

test("l'oubli du 22/12 (une pièce montrée à sa première date seulement) est détecté", () => {
  const src = [f(1, "Hamlet", ["2027-01-10", J])];
  assert.deepStrictEqual(couverture(src, [e(1, "Hamlet", "2027-01-10")], V, J).absentes, ["Hamlet — Paris"]);
  assert.strictEqual(couverture(src, [e(1, "Hamlet", "2027-01-10", { dateDebut: "2027-01-10", dateFin: J })], V, J).taux, 1);
});
test("montrée par un autre robot : ce n'est pas un oubli", () => {
  assert.strictEqual(couverture([f(1, "Hamlet", [J])], [{ id: "tms-a-2000", title: "HAMLET", date: J, lat: 48.8601, lng: 2.3401, place: "THEATRE X" }], V, J).taux, 1);
});
test("fermé ce jour-là, trop loin, écarté exprès : non comptés", () => {
  const loin = { location_coordinates: { lat: 43, lon: 0 } };
  assert.strictEqual(couverture([f(1, "A", ["2027-01-10", "2027-01-20"]), f(2, "B", [J], loin), f(3, "Réunion publique", [J]), f(4, "Forum emploi", [J])], [], V, J, (t) => /emploi/.test(t)).attendues, 0);
});
test("plafond caché (561 puis 52) détecté ; programme régulier : rien", () => {
  const l = (k) => k.flatMap((nb, i) => Array.from({ length: nb }, (_, j) => e(i + "x" + j, "T" + j, REC.addDays("2026-12-22", i))));
  assert.strictEqual(trous(l([160, 216, 113, 72, 9, 8, 4, 8, 11, 12, 4, 7]), V, "2026-12-22").length, 1);
  assert.strictEqual(trous(l(Array(12).fill(100)), V, "2026-12-22").length, 0);
  assert.strictEqual(trous(l([90, 90, 60, 20, 60, 60, 60, 50, 20, 60, 60, 50]), V, "2026-12-22").length, 0);
});
test("ville en chute, ville disparue ; petite variation et petite ville : rien", () => {
  assert.deepStrictEqual(chutes({ lyon: 1000, blois: 200, caen: 500, foix: 20 }, { lyon: 400, caen: 450, foix: 2 }, 60, 0.5).map((x) => x.cle), ["lyon", "blois"]);
});
test("rapport du robot : recherche incomplète détectée", () => {
  assert.strictEqual(incomplet("Périodes coupées : 4 — recherches incomplètes : 0 []"), ""); assert(/^2 recherche/.test(incomplet('— recherches incomplètes : 2 ["paris music"]')));
});
test("rapport : temps limite, pages en erreur, ancien fichier conservé", () => {
  assert(/jour 41 sur 60/.test(incomplet("Sorties locales : temps limite atteint au jour 41"))); assert(/9 pages/.test(incomplet("Sorties locales — jours lus : 60 — appels : 220 — erreurs : 9 — gardés : 10790")));
  assert.strictEqual(incomplet("Sorties locales — jours lus : 60 — appels : 220 — erreurs : 0 — gardés : 10790\nSorties en cours — trouvées : 2980 — pages en erreur : 0"), "");
});
console.log(n + " tests réussis");
