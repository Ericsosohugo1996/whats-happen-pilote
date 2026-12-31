const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), R = require("../recurrence.js");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8"), m = /function prochaineOuverture\(ev\)\{[\s\S]*?\n\}/.exec(src);
const f = (auj) => new Function("window", "parisIsoDate", m[0] + "; return prochaineOuverture;")({ WzRecurrence: R }, () => auj);
test("marché du dimanche valable jusqu'au jeudi 31 : pas « aujourd'hui » un mercredi, plus d'ouverture annoncée", () => {
  assert.strictEqual(f("2026-12-30")({ date: "2026-12-30", dateFin: "2026-12-31", jours: [0] }), "");
});
test("jour noté fermé mais il en reste un : c'est le prochain qui est écrit ; un vrai jour d'ouverture ne change pas", () => {
  assert.strictEqual(f("2026-12-30")({ date: "2026-12-30", dateFin: "2027-01-31", jours: [0] }), "2027-01-03");
  assert.strictEqual(f("2026-12-30")({ date: "2026-12-30", dateFin: "2026-12-31", jours: [3] }), "2026-12-30");
  assert.strictEqual(f("2026-12-30")({ date: "2027-01-09", dateFin: "2027-02-28", jours: [6] }), "2027-01-09");
});
test("la même sortie quitte « Aujourd'hui » : datée de son dernier jour d'ouverture ; les autres gardent leur jour", () => {
  const l = [{ id: "a", date: "2026-12-30", dateDebut: "2026-01-01", dateFin: "2026-12-31", jours: [0] }, { id: "b", date: "2026-12-30", dateFin: "2026-12-31", jours: [3] }, { id: "c", date: "2026-12-30", dateFin: "2027-01-31", jours: [0] }, { id: "d", date: "2026-12-30", dateFin: "2027-01-31" }];
  const w = { WzRecurrence: R, __wzIsoDay: () => "2026-12-30" };
  const L = new Function("window", "l", "var allEvents = function () { return l; };" + fs.readFileSync(path.join(__dirname, "..", "ongoing-events.js"), "utf8") + "; return allEvents();")(w, l);
  assert.deepStrictEqual(L.map((e) => e.date), ["2026-12-27", "2026-12-30", "2027-01-03", "2026-12-30"]);
  assert.strictEqual(f("2026-12-30")(L[0]), "");
});
