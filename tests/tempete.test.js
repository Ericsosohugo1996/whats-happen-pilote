"use strict";
const test = require("node:test"), assert = require("node:assert");
const { prevenir, fermetures, departement } = require("../tempete.js"), { joursDe } = require("../representations.js");
const T = require("../tempete.json"), J = "2027-01-01";
const rennes = { lat: 48.11, lng: -1.68 }, nice = { lat: 43.7, lng: 7.27 }, bordeaux = { lat: 44.84, lng: -0.58 };
const f = (o) => Object.assign({ id: "x", title: "Patinoire de Noël", date: "2026-12-31", dateDebut: "2026-12-31", dateFin: "2027-01-03", description: "Texte." }, rennes, o);
const dit = (o, auj) => { const e = f(o); prevenir([e], T, auj || "2026-12-31"); return e.description; };
test("département trouvé par la position", () => { assert.equal(departement(48.11, -1.68), "35"); assert.equal(departement(43.7, 7.27), "06"); });
test("plein air en vigilance orange : prévenu ; ailleurs : rien", () => {
  assert.match(dit({}), /^Tempête annoncée le 1er janvier/); assert.match(dit(bordeaux), /^Fortes pluies annoncées/); assert.equal(dit(nice), "Texte.");
  assert.match(dit({ title: "Marché de Bruz", date: J, dateDebut: undefined, dateFin: undefined }), /^Tempête/);
});
test("à l'abri, autre jour, ou tempête déjà citée : rien", () => {
  for (const t of ["Exposition au jardin", "Concert de Noël", "Menu du marché", "Noël à la cave"]) assert.equal(dit({ title: t }), "Texte.", t);
  assert.equal(dit({ date: "2027-01-02", dateDebut: "2027-01-02" }), "Texte."); assert.equal(dit({ description: "Tempête : reporté." }), "Tempête : reporté.");
});
test("le 2 janvier, tout s'efface", () => { assert.equal(dit({}, "2027-01-02"), "Texte."); assert.equal(fermetures([f({ id: T.fermes[0].id })], T, "2027-01-02").n, 0); });
test("fermé ce jour-là : seul ce jour disparaît", () => {
  const e = f({ id: T.fermes[2].id }), avant = joursDe(e, 400), r = fermetures([e, f({ id: "autre" })], T, "2026-12-31");
  assert.deepEqual(joursDe(r.items[0], 400), avant.filter((d) => d !== J)); assert.equal(r.items.length, 2); assert.equal(joursDe(r.items[1], 400).includes(J), true);
  assert.equal(fermetures([f({ id: T.fermes[0].id, date: J, dateDebut: undefined, dateFin: undefined })], T, J).items.length, 0);
});
test("les jours lus par jours-marche.js ne changent pas, et le marché du samedi n'est pas prévenu", () => {
  const { preuve } = require("../jours-marche.js"), m = (t) => f({ title: t, category: "Marché", dateFin: "2027-12-31" });
  const v = m("Marché du vendredi matin"), avant = preuve(v); prevenir([v], T, J); assert.match(v.description, /^Tempête/); assert.deepEqual(preuve(v), avant); assert.deepEqual(avant, [5]);
  const s = m("Marché du samedi matin"); prevenir([s], T, J); assert.equal(s.description, "Texte.");
  for (const x of T.fermes) assert.doesNotMatch(x.note, /lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche/);
});
test("chaque fermeture a sa page lue", () => { for (const x of T.fermes) assert.match(x.preuve, /^https:/); });
