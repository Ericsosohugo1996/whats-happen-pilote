// Dernier jour oublié par DATAtourisme : rétabli pour les sorties courtes, jamais inventé pour une soirée unique
const assert = require("assert"), { completer, joursManquants: J } = require("../dernier-jour.js");
const e = (a, b, jours, plus) => Object.assign({ source: "datatourisme", title: "Salon", dateDebut: a, dateFin: b, jours }, plus);
let ok = 0; const t = (n, f) => { f(); ok++; console.log("ok —", n); };
t("salon du jeudi 14 au dimanche 17 janvier noté jeudi-vendredi-samedi : dimanche rétabli", () => { const I = [e("2027-01-14", "2027-01-17", [4, 5, 6])]; assert.strictEqual(completer(I), 1); assert.deepStrictEqual(I[0].jours, [0, 4, 5, 6]); assert.strictEqual(completer(I), 0); });
t("une semaine entière : plus aucune restriction de jours", () => { const I = [e("2027-01-20", "2027-01-26", [0, 1, 3, 4, 5, 6])]; completer(I); assert.ok(!I[0].jours); });
t("week-end samedi-dimanche noté samedi : dimanche rétabli", () => assert.deepStrictEqual(J(e("2027-03-27", "2027-03-28", [6])), [0]));
t("une seule soirée qui finit après minuit : rien d'inventé", () => {
  assert.deepStrictEqual(J(e("2027-01-20", "2027-01-21", [3], { time: "20:00", horaires: { debut: "20:00" } })), []);
  assert.deepStrictEqual(J(e("2026-12-31", "2027-01-01", [4], { title: "Réveillon" })), []);
  assert.deepStrictEqual(J(e("2027-05-15", "2027-05-16", [6], { horaires: { debut: "20:00", fin: "03:00" } })), []);
  assert.deepStrictEqual(J(e("2026-12-22", "2026-12-23", [2])), []); });
t("vraies fermetures respectées : jour du milieu fermé, longue période, premier jour absent", () => {
  assert.deepStrictEqual(J(e("2027-01-14", "2027-01-17", [4, 6])), []);
  assert.deepStrictEqual(J(e("2026-12-01", "2026-12-23", [2, 4, 5, 6])), []);
  assert.deepStrictEqual(J(e("2027-01-14", "2027-01-17", [0, 5, 6])), []); });
t("plusieurs périodes : un jour n'est pas ajouté s'il en ouvrirait un autre à tort", () => {
  assert.deepStrictEqual(J(e("", "", [1, 2], { periodes: [["2026-12-21", "2026-12-23"], ["2026-12-28", "2026-12-30"]] })), [3]);
  assert.deepStrictEqual(J(e("", "", [1, 2], { periodes: [["2026-12-21", "2026-12-23"], ["2026-12-29", "2026-12-31"]] })), []); });
t("les autres sources ne sont pas touchées", () => assert.strictEqual(completer([Object.assign(e("2027-01-14", "2027-01-17", [4, 5, 6]), { source: "openagenda" })]), 0));
console.log(ok + " tests réussis");
