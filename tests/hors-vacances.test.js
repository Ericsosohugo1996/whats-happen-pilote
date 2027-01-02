"use strict";
const { test } = require("node:test"), assert = require("node:assert");
const H = require("../hors-vacances.js"), REC = require("../recurrence.js"), T = H.charger(__dirname + "/../hors-vacances.json");
test("chaque ligne a une zone ou une liste de dates, et la phrase lue", () => { assert.ok(T.length); assert.strictEqual(new Set(T.map((x) => x.id)).size, T.length); for (const x of T) { assert.ok(x.dates || H.VACANCES[x.zone], x.id); assert.match(x.texte, /vacances/i); } });
test("cours du mardi : rien pendant les vacances de sa zone, le reste ne bouge pas", () => {
  const e = { id: "x", date: "2027-01-05", dateDebut: "2027-01-05", dateFin: "2027-06-29", jours: [2] };
  assert.strictEqual(H.appliquer([e], [{ id: "x", zone: "C", pas: ["2027-03-09"] }], "2027-01-05"), 1);
  for (const [d, o] of [["2027-01-05", true], ["2027-02-02", true], ["2027-02-09", false], ["2027-02-16", false], ["2027-02-23", true], ["2027-03-09", false], ["2027-04-06", false], ["2027-04-20", true], ["2027-06-29", true]]) assert.strictEqual(REC.isOpenOn(e, d), o, d);
});
test("séances datées, liste exacte, et fiche absente de la table", () => {
  const e = { id: "oa-9-2027-02-05", date: "2027-02-05", periodes: [["2027-02-05", "2027-02-05"], ["2027-02-12", "2027-02-12"], ["2027-02-26", "2027-02-26"]] };
  H.appliquer([e], [{ id: "oa-9-*", zone: "C" }], "2027-02-01"); assert.deepStrictEqual(e.periodes, [["2027-02-05", "2027-02-05"], ["2027-02-26", "2027-02-26"]]);
  const f = { id: "y", date: "2027-01-06", dateDebut: "2027-01-06", dateFin: "2027-05-26", jours: [3] }; H.appliquer([f], [{ id: "y", dates: ["2027-01-13", "2027-01-27"] }], "2027-01-10");
  assert.ok(REC.isOpenOn(f, "2027-01-13") && !REC.isOpenOn(f, "2027-01-20") && f.date === "2027-01-13");
  assert.strictEqual(H.appliquer([{ id: "z", date: "2027-02-10" }], [{ id: "y", zone: "C" }], "2027-01-10"), 0);
});
test("« jour exact à vérifier » : dit sur la fiche, même sans la description, jamais proposé d'office", () => {
  const J = require("../jours-marche.js"), e = { id: "a", date: "2027-01-07", dateDebut: "2027-01-07", dateFin: "2027-07-01", jours: [4], description: "Une semaine sur deux : jour exact à vérifier auprès de l'organisateur.\n\nClub tricot" };
  assert.match(J.joursInconnus(e), /^Jour exact à vérifier/); const c = { ...e, resa: J.extraitResa(e) }; delete c.description;
  assert.match(J.joursInconnus(c), /^Jour exact à vérifier/); assert.ok(J.pasSure(c, "2027-01-02")); assert.strictEqual(J.joursInconnus({ ...e, description: "Club tricot" }), "");
});
