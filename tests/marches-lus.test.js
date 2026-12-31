"use strict";
const test = require("node:test"), assert = require("node:assert"), REC = require("../recurrence.js");
const { poser } = require("../marches-lus.js"), { joursDe } = require("../representations.js"), T = require("../marches-lus.json"), M = require("../jours-marche.js");
const f = (o) => Object.assign({ id: "a", category: "Marché", title: "Marché", date: "2026-12-31", dateDebut: "2027-01-01", dateFin: "2027-12-31", dateEnd: "2027-12-31" }, o);
const jours = (x, o, auj) => { const r = poser([f(o)], { fiches: [Object.assign({ id: "a" }, x)] }, auj || "2026-12-31"); return r.items.length ? joursDe(r.items[0], 400) : []; };
test("2e dimanche du mois", () => assert.deepEqual(jours({ mois: [[2, 0]] }).slice(0, 3), ["2027-01-10", "2027-02-14", "2027-03-14"]));
test("sauf en janvier", () => assert.equal(jours({ mois: [[1, 0]], sauf: ["01"] })[0], "2027-02-07"));
test("mardi, et 1er dimanche du mois", () => assert.deepEqual(jours({ jours: [2], mois: [[1, 0]] }).slice(0, 3), ["2027-01-03", "2027-01-05", "2027-01-12"]));
test("jours de la semaine : jamais un autre jour", () => assert.ok(jours({ jours: [3, 5] }).every((d) => [3, 5].includes(REC.dow(d)))));
test("jours déjà donnés par la source : rien ne change ; plus aucun jour : retiré", () => {
  const e = f({ jours: [1] }); assert.equal(poser([e], { fiches: [{ id: "a", jours: [2] }] }, "2027-01-01").n, 0); assert.deepEqual(e.jours, [1]);
  assert.deepEqual(jours({ jours: [2] }, { dateFin: "2027-01-03", dateEnd: "2027-01-03" }, "2027-01-01"), []);
});
test("la table : une phrase pour chaque marché", () => { for (const x of T.fiches) assert.ok(x.texte && (x.jours || x.mois), x.id); });
test("jour écrit sans « tous les »", () => {
  const p = (title, description) => M.preuve({ title, description });
  assert.deepEqual(p("Marché de Pithiviers - Samedi"), [6]); assert.deepEqual(p("Marché hebdomadaire de Parthenay (mercredi)"), [3]);
  assert.deepEqual(p("Marché hebdo", "Marché hebdomadaire de Luçon : mercredi et samedi"), [3, 6]); assert.deepEqual(p("Marché", "Les mercredis, vendredis et dimanches."), [0, 3, 5]);
  assert.equal(p("Marché", "Le mardi 6 janvier, le marché change de place"), null); assert.equal(p("Marché mensuel (1er vendredi du mois)"), null);
});
