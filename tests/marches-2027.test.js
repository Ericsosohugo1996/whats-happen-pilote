const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const { prolonger, NOTE } = require("../marches-2027.js"), REC = require("../recurrence.js"), M = require("../jours-marche.js"), T = JSON.parse(fs.readFileSync("marches-2027.json", "utf8"));
const f = (o) => Object.assign({ id: "dt-1", category: "Marché", title: "Marché d'Ansouis", date: "2026-12-30", dateDebut: "2026-01-01", dateFin: "2026-12-31", jours: [0], lat: 43.7, lng: 5.4, horaires: { debut: "06:00", fin: "13:00" }, description: "Produits locaux" }, o);
const t = { jusquAu: "2027-01-31", fiches: [f()] };
test("la fiche a disparu de la source le 1er janvier : gardée à son prochain jour, avec la mention et sans date de fin", () => {
  const l = []; assert.strictEqual(prolonger(l, t, "2027-01-01").ajoutes, 1); const e = l[0];
  assert.deepStrictEqual([e.date, REC.isOpenOn(e, "2027-01-10"), REC.isOpenOn(e, "2027-01-09"), REC.isOpenOn(e, "2027-02-07")], ["2027-01-03", true, false, false]);
  assert.strictEqual(M.mention(e), "dates 2027 à vérifier"); assert.strictEqual(REC.label(e, "2027-01-01"), "Dim. matin"); assert.ok(e.description.startsWith(NOTE)); assert.strictEqual(t.fiches[0].dateFin, "2026-12-31");
});
test("la fiche est encore dans la source : prolongée sur place ; le 31 décembre lui-même n'a pas de mention", () => {
  const l = [f({ jours: [4], date: "2026-12-31" })]; assert.strictEqual(prolonger(l, t, "2026-12-31").prolonges, 1);
  assert.strictEqual(l.length, 1); assert.strictEqual(l[0].dateFin, "2027-01-31"); assert.strictEqual(M.mention(l[0]), "");
});
test("l'office a donné ses dates 2027 (même fiche, ou même titre au même endroit) : rien n'est ajouté", () => {
  for (const id of ["dt-1", "dt-2"]) { const l = [f({ id, dateDebut: "2027-01-01", dateFin: "2027-12-31" })]; assert.strictEqual(prolonger(l, t, "2027-01-05").officiels, 1); assert.strictEqual(l.length, 1); assert.ok(!l[0].dates2027); }
  const l = [f({ id: "dt-3", dateFin: "2027-12-31", lat: 48 })]; prolonger(l, t, "2027-01-05"); assert.strictEqual(l.length, 2);   // même titre dans une autre commune
});
test("rien avant le 31 décembre ni après « jusquAu »", () => { for (const j of ["2026-12-30", "2027-02-01"]) { const l = []; assert.ok(prolonger(l, t, j).arrete); assert.strictEqual(l.length, 0); } });
test("la table : marchés de la semaine saisis pour toute l'année 2026, jours connus", () => {
  assert.ok(T.fiches.length > 1000); assert.strictEqual(new Set(T.fiches.map((e) => e.id)).size, T.fiches.length);
  for (const e of T.fiches) assert.ok(e.source === "datatourisme" && e.dateFin === "2026-12-31" && e.dateDebut <= "2026-01-07" && e.jours.length, e.id);
});
