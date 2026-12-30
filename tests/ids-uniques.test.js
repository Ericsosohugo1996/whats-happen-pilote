const { test } = require("node:test"), assert = require("node:assert"), { rendreUniques } = require("../ids-uniques.js");
test("même identifiant, même jour : une seule fiche, le titre précis", () => {
  const b = { id: "oa-1-2027-01-07", city: "nantes", date: "2027-01-07", time: "20:00" }, r = rendreUniques([{ ...b, title: "Camille + 1ère partie" }, { ...b, title: "Camille + Gina Jacques" }]);
  assert.deepStrictEqual(r.items.map((e) => e.title), ["Camille + Gina Jacques"]);
  assert.deepStrictEqual(rendreUniques([{ ...b, title: "Optraken" }, { ...b, title: "[ANNULÉ] Optraken" }]).items.map((e) => e.title), ["[ANNULÉ] Optraken"], "annulée : l'ancienne copie ne survit pas");
});
test("Clermont, plusieurs séances : chacune son identifiant, stable quand la première est passée", () => {
  const f = (...d) => rendreUniques(d.map((date) => ({ id: "cf-7", city: "clermont", date, time: "18:00", title: "Afterwork" }))).items;
  const a = f("2027-03-04", "2027-01-14", "2027-02-04");
  assert.deepStrictEqual(a.map((e) => e.id), ["cf-7-2027-03-04", "cf-7", "cf-7-2027-02-04"]); assert.deepStrictEqual(a[1].anciensIds, ["cf-7-2027-01-14"]);
  assert.deepStrictEqual(f("2027-03-04", "2027-02-04")[1].anciensIds, ["cf-7-2027-02-04"]);
});
test("deux villes, un même identifiant : rien ne change", () => {
  const l = [{ id: "a", city: "lyon", date: "2027-01-07" }, { id: "a", city: "paris", date: "2027-01-07" }]; assert.strictEqual(rendreUniques(l).items.length, 2);
});
