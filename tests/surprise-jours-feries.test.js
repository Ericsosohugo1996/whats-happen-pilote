// « Surprends-moi » : jours fériés, soirs de réveillon et lieux sans adresse (idea.js), sur les vraies fonctions du fichier.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "idea.js"), "utf8");
const morceau = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, "repère introuvable : " + a); return src.slice(i, j); };
const code = [morceau("  function today() {", "  function esc(s) {"), morceau("  function walkMin(km)", "\n"), morceau("  function normT(s)", "\n"), morceau("  var SEANCE_DEBUT_RE", "  function timing(ev) {"), morceau("  function prochaine(ev, w)", "  function envList(")].join("\n");
function le(iso, heure) {
  const [h, m] = heure.split(":").map(Number), jour = (n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  class D extends Date { constructor(...x) { if (x.length) super(...x); else super(iso + "T" + heure + ":00"); } }
  const ctx = vm.createContext({ window: { __wzIsoDay: jour }, Date: D, CITIES: { nimes: { name: "Nîmes" }, angers: { name: "Angers" } } });
  vm.runInContext(code + "\nthis.t = { etat, prochaine, sansAdresse, repasDeFete, horsHabitude, douteux: function (t) { return A_VERIFIER_RE.test(t); } };", ctx); return ctx.t;
}
const expo = (date, o) => Object.assign({ title: "Exposition Turner", category: "Expo", date, time: "10:00", distance: 0.5, horaires: { debut: "10:00", fin: "18:00" } }, o);
const an = le("2027-01-01", "14:30");
assert.strictEqual(an.etat(expo("2027-01-01")), "inconnu", "1er janvier : les heures habituelles ne prouvent rien");
assert.strictEqual(an.etat(expo("2027-01-01", { description: "Ouvert tous les jours, y compris les jours fériés." })), "ouvert");
for (const d of ["Ouvert tous les jours sauf les jours fériés.", "Ouvert le week-end et les jours fériés, fermé le 1er janvier.", "Fermé le lundi et les jours fériés."]) assert.strictEqual(an.etat(expo("2027-01-01", { description: d })), "inconnu", d);
assert.strictEqual(an.etat({ title: "Concert du Nouvel An", category: "Musique", date: "2027-01-01", time: "16:00" }), "bientot", "un concert daté du 1er janvier reste proposé");
assert.strictEqual(le("2027-01-02", "14:30").etat(expo("2027-01-02")), "ouvert", "le lendemain, comme avant");
assert.strictEqual(le("2026-12-26", "14:30").etat(expo("2026-12-26")), "ouvert");
assert.strictEqual(le("2027-05-17", "14:30").etat(expo("2027-05-17")), "inconnu", "lundi de Pentecôte");
assert.strictEqual(le("2026-12-31", "11:00").etat(expo("2026-12-31")), "ouvert"); assert.strictEqual(le("2026-12-31", "15:30").etat(expo("2026-12-31")), "inconnu");
const visite = { title: "Visite guidée de l'exposition", category: "Expo", date: "2027-01-01", time: "15:30" };
assert.strictEqual(an.etat({ ...visite, dateFin: "2027-02-01" }), "inconnu"); assert.strictEqual(an.etat(visite), "bientot", "une visite annoncée pour ce seul jour reste proposée");
assert.ok(an.douteux("Marché de Condat · jour férié : à vérifier")); assert.ok(an.douteux("Marché · jour à vérifier")); assert.ok(!an.douteux("Marché de Noël"));
// la veille, « demain » ne reporte pas une expo sur le jour férié
const soir = le("2026-12-31", "11:00"), longue = expo("2026-12-31", { jours: [0, 1, 2, 3, 4, 5, 6], dateFin: "2027-02-01" });
assert.strictEqual(soir.prochaine(longue, "tomorrow").date, "2026-12-31"); assert.strictEqual(soir.prochaine(longue, "weekend").date, "2027-01-02");
for (const p of ["Nîmes", "Angers, Angers", "49000 Angers, France", ""]) assert.ok(an.sansAdresse({ place: p }), p);
for (const p of ["Arènes, Nîmes", "Samer, Samer", "Le Bikini, Toulouse"]) assert.ok(!an.sansAdresse({ place: p }), p);
assert.ok(!an.sansAdresse({ duSoir: true, place: "Angers, Angers" }));
assert.ok(soir.repasDeFete({ date: "2026-12-31", title: "Menu de réveillon à La Chartreuse" })); assert.ok(!soir.repasDeFete({ date: "2026-12-31", title: "Bal de la Saint-Sylvestre" })); assert.ok(!soir.repasDeFete({ date: "2027-01-05", title: "Dîner concert" }));
console.log("Surprends-moi, jours fériés et adresses : tests réussis");
