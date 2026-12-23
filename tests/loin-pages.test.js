// Pages Concerts et Spectacles sur 90 jours (loin-pages.js)
const assert = require("assert"), { regrouper, parMois } = require("../loin-pages.js");
const nk = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const o = { titleKey: nk, nameKey: nk, venueOf: (e) => e.place, ville: "Lyon" }, e = (title, date, place = "Salle A", time = "20:00") => ({ title, date, place, time });
const t = (n, f) => { f(); console.log("ok", n); };
t("une pièce jouée plusieurs fois au même endroit compte une fois, avec ses dates", () => {
  const r = regrouper([e("Le Dîner de cons", "2027-01-02"), e("Le dîner de cons", "2027-01-03", "Salle A Lyon"), e("Le dîner de cons", "2027-01-03", "Salle A", "16:00")], o);
  assert.strictEqual(r.length, 1); assert.strictEqual(r[0].date, "2027-01-02"); assert.strictEqual(r[0].__n, 2); assert.strictEqual(r[0].__fin, "2027-01-03"); });
t("autre salle : autre sortie", () => assert.strictEqual(regrouper([e("Zazie", "2027-01-02"), e("Zazie", "2027-01-03", "Salle B")], o).length, 2));
t("titre vague : rien n'est réuni", () => assert.strictEqual(regrouper([e("Concert", "2027-01-02"), e("Concert", "2027-01-09")], o).length, 2));
t("les données d'origine ne sont pas modifiées", () => { const x = e("Zazie", "2027-01-02"); regrouper([x], o); assert.ok(!("__n" in x)); });
t("rangé par mois, avec un maximum et le reste annoncé", () => {
  const r = parMois([e("a", "2026-12-30"), e("b", "2027-01-01"), e("c", "2027-01-02"), e("d", "2027-01-03")], 2);
  assert.deepStrictEqual(r.map((x) => [x.titre, x.l.length, x.reste]), [["Décembre 2026", 1, 0], ["Janvier 2027", 2, 1]]); });
