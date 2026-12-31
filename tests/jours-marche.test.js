// Jour des marchés dans les pages Google : jamais déduit sans preuve écrite (jours-marche.js)
const assert = require("assert"), M = require("../jours-marche.js");
const t = (n, f) => { f(); console.log("ok", n); };
const m = (title, description, plus) => Object.assign({ id: "x", title, description, category: "Marché", date: "2026-12-26", dateDebut: "2026-01-01", dateFin: "2027-12-31" }, plus);
t("preuves acceptées", () => { for (const [ti, de, j] of [["Marché", "Tous les mardis de 8h à 12h", [2]], ["Marché du samedi", "", [6]], ["Marché", "Chaque mercredi et samedi matin, place de l’Horloge", [3, 6]], ["Marché", "Le vendredi matin.", [5]],
  ["Marché aux livres", "Chaque après-midi, du mardi au dimanche", [0, 2, 3, 4, 5, 6]], ["Marché", "Les mardis et vendredis de 8 h à 13 h", [2, 5]]]) assert.deepStrictEqual(M.preuve(m(ti, de)), j, de || ti); });
t("sans preuve suffisante : aucun jour", () => { for (const de of ["", "Un grand marché de producteurs.", "Les commerces sont ouverts le dimanche matin.", "Chaque premier samedi du mois", "Tous les 2ème dimanches du mois", "Fermé le lundi matin", "Tous les jours, le samedi matin aussi",
  "Le mardi matin en juillet", "Tous les jeudis. Foire le dernier jeudi du mois.", "Les mardis pairs, le matin", "Moins important le samedi matin", "Ambiance unique un dimanche !"]) assert.strictEqual(M.preuve(m("Marché", de)), null, de); });
t("jour prouvé : prochaine vraie date ; un autre jour cité n'est jamais caché", () => {
  assert.strictEqual(M.corriger([m("Marché", "Tous les mardis matins")], "2026-12-26")[0].date, "2026-12-29");
  assert.strictEqual(M.corriger([m("Marché", "Chaque mardi matin. L’ambiance du samedi est superbe.")], "2026-12-26")[0].date, "2026-12-26"); });
t("plus de vrai jour avant la fin : retiré", () => assert.deepStrictEqual(M.corriger([m("Marché du vendredi", "", { dateFin: "2026-12-31" })], "2026-12-26"), []));
t("aucune preuve : gardé à sa date, avec la mention", () => { const [e] = M.corriger([m("Marché", "Produits locaux")], "2026-12-26"); assert.strictEqual(e.date, "2026-12-26"); assert.strictEqual(M.mention(e), "jour à vérifier"); });
t("la source donne un jour, son texte un autre : on ne tranche pas", () => { const [e] = M.corriger([m("Marché", "Tous les jeudis matins", { jours: [6] })], "2026-12-26"); assert.deepStrictEqual([e.date, M.mention(e)], ["2026-12-26", "jour à vérifier"]); });
t("jours donnés par la source, mais mauvaise date : remise au bon jour", () => assert.strictEqual(M.corriger([m("Marché à Bozouls", "", { jours: [4] })], "2026-12-26")[0].date, "2026-12-31"));
t("jour férié : à vérifier", () => { const [e] = M.corriger([m("Marché du vendredi", "", { date: "2027-01-01" })], "2027-01-01"); assert.deepStrictEqual([e.date, M.mention(e)], ["2027-01-01", "jour férié : à vérifier"]); });
t("exposition ou spectacle de plusieurs semaines, un jour férié : à vérifier, sauf jour donné par la source ou l'organisateur", () => {
  const x = (d, o) => M.mention(Object.assign({ category: "Expo", title: "Peintures", description: d, date: "2027-01-01", dateDebut: "2026-11-01", dateFin: "2027-02-01" }, o)), F = "jour férié : à vérifier";
  assert.strictEqual(x("Du mardi au dimanche"), F); assert.strictEqual(x("Tous les jours sauf le 25 décembre et le 1er janvier."), F); assert.strictEqual(x("", { category: "Spectacles" }), F);
  assert.strictEqual(x("Vendredi 1er janvier : 11h à 18h"), ""); assert.strictEqual(x("", { date: "2027-01-02" }), ""); assert.strictEqual(x("", { dateDebut: "2026-12-30", dateFin: "2027-01-02" }), "");
  assert.strictEqual(x("", { periodes: [["2026-12-30", "2026-12-30"], ["2027-01-01", "2027-01-01"]] }), ""); assert.strictEqual(x("", { periodes: [["2026-12-30", "2027-01-03"], ["2027-01-05", "2027-01-10"]] }), F, "semaine habituelle"); assert.strictEqual(x("", { dateDebut: undefined, dateFin: undefined }), "");
});
t("marché de Noël, brocante d'un jour et autres sorties : inchangés", () => { const l = [m("Marché de Noël", "Animations le samedi matin"), m("Brocante", "", { dateDebut: undefined, dateFin: undefined }), m("Concert", "Tous les mardis", { category: "Musique" })]; assert.deepStrictEqual(M.corriger(l, "2026-12-26"), l); assert.ok(l.every((e) => !M.mention(e))); });
t("les données d'origine ne sont pas modifiées", () => { const e = m("Marché", "Tous les mardis matins"), a = JSON.stringify(e); M.corriger([e], "2026-12-26"); assert.strictEqual(JSON.stringify(e), a); });

t("jours d'ouverture inconnus : dit seulement quand personne ne les donne", () => {
  const x = (description, plus) => M.joursInconnus(Object.assign({ title: "Exposition Monet", description, category: "Expo", date: "2026-12-26", dateDebut: "2026-11-01", dateFin: "2027-02-01" }, plus));
  assert.ok(/à vérifier/.test(x("Quarante tableaux."))); assert.ok(/voir le texte/.test(x("Fermé le mardi.")));
  assert.strictEqual(x("Ouvert tous les jours."), ""); assert.strictEqual(x("", { jours: [3, 6] }), ""); assert.strictEqual(x("", { dateDebut: "2026-12-26", dateFin: "2026-12-28" }), ""); assert.strictEqual(x("", { dateFin: undefined }), "");
});
