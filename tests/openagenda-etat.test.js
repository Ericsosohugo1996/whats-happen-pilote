const { test } = require("node:test"), assert = require("node:assert"), { etat, relever } = require("../openagenda-etat.js"), { complets } = require("../vu-organisateur.js");
const ods = (id) => JSON.stringify({ id, label: { fr: "x" } });
test("annulé, reporté ou en ligne : retiré, dans les deux formes d'OpenAgenda ; prévu ou inconnu : gardé", () => {
  for (const n of [3, 4, 6]) { assert.equal(etat(n, 1), "retirer"); assert.equal(etat(ods(n), "1"), "retirer"); assert.equal(etat({ id: n }), "retirer"); }
  for (const s of [1, 2, ods(1), null, undefined, "", "{", "Annulé"]) assert.equal(etat(s, "1"), "");
});
test("complet : seulement si c'est l'organisateur, pas un revendeur", () => {
  assert.equal(etat(ods(5), "9135137"), "complet"); assert.equal(etat(5, 9135137), "complet");
  assert.equal(etat(ods(5), "1681273"), ""); assert.equal(etat(5, 9364747), ""); assert.equal(etat(5, 9969608), ""); assert.equal(etat(5), "");
  const s = require("fs").readFileSync(require("path").join(__dirname, "../openagenda-sync.js"), "utf8");
  assert.match(s, /etat\(ev\.status, \(ev\.originAgenda/);   // l'agenda d'origine, pas celui qui recopie
});
test("« COMPLET » suit la fiche réunie avec une autre source, pas un autre jour", () => {
  const l = [{ id: "oa-1", date: "2027-01-22", title: "Luther", etat: "complet" }, { id: "oa-2", date: "2027-01-22", title: "Trust" }, { id: "oa-3", date: "2027-01-16", title: "Izïa - complet", etat: "complet" }];
  const f = relever(l); assert.ok(l.every((e) => !("etat" in e)));
  const m = [l[1], l[2], { id: "sg-1", date: "2027-01-22", title: "LUTHER", anciensIds: ["oa-1"] }, { id: "sg-2", date: "2027-01-23", title: "LUTHER", anciensIds: ["oa-1"] }];
  assert.equal(complets(m, [], f), 1); assert.deepEqual(m.map((e) => e.title), ["Trust", "Izïa - complet", "COMPLET - LUTHER", "LUTHER"]);
});
