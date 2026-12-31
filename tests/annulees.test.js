const { test } = require("node:test"), assert = require("node:assert"), { reportees, autresCopies } = require("../annulees.js");
const an = (e) => /annul/i.test(e.title), p = { lat: 43.3, lng: -0.37, date: "2027-01-13", time: "20:00" };
test("annulée chez une source : la copie de l'autre source s'en va, pas l'autre séance", () => {
  const l = [{ ...p, title: "ANNULÉ - CLEMENT VIKTOROVITCH" }, { ...p, title: "Clément Viktorovitch - L'Art de ne pas dire" }, { ...p, title: "Clément Viktorovitch", time: "14:00" }, { ...p, title: "Clément Viktorovitch", date: "2027-01-14" }, { ...p, title: "Clément Viktorovitch", lat: 44 }, { ...p, title: "Loto" }];
  assert.deepStrictEqual(autresCopies(l, an).items, l.filter((e, i) => i !== 1));
});
test("« annulé et reporté au 6 février » : la fiche du 6 février reste, titre au propre", () => {
  const l = [{ title: "Concert 5 Horses - Annulé et reporté au 06 Février !!", date: "2027-02-06" }, { title: "Concert - Annulé et reporté au 6 février", date: "2027-01-06" }];
  assert.strictEqual(reportees(l), 1); assert.strictEqual(l[0].title, "Concert 5 Horses"); assert.match(l[1].title, /Annulé/);
});
