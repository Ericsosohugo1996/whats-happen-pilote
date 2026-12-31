// Jours de fermeture lus comme des jours d'ouverture : node tests/jours-ouverture.test.js
const assert = require("assert"), fs = require("fs"), path = require("path");
const { corriger, noter, cas, NOTE } = require("../jours-ouverture.js"), REC = require("../recurrence.js");
let n = 0; const test = (t, f) => { f(); n++; console.log("ok -", t); };
const ev = (o) => Object.assign({ id: "x", source: "datatourisme", category: "Expo", title: "Exposition", place: "Musée d'Orsay, Paris", time: "", date: "2026-12-28", dateDebut: "2026-10-01", dateFin: "2027-01-31", jours: [1] }, o);
test("un concert du dimanche 20/12 n'est pas reporté au 27 ; un marché du dimanche sans date de fin, si", () => {
  const c = { title: "Concert de Noël", category: "Musique", date: "2026-12-20", jours: [0] };
  assert.strictEqual(REC.nextOpening(c, "2026-12-20"), "2026-12-20"); assert.strictEqual(REC.nextOpening(c, "2026-12-21"), null);
  assert.strictEqual(REC.nextOpening({ ...c, title: "Marché de Noël", category: "Marché" }, "2026-12-21"), null);
  assert.strictEqual(REC.nextOpening({ ...c, title: "Marché paysan", category: "Marché" }, "2026-12-21"), "2026-12-27");
  assert.strictEqual(REC.nextOpening({ ...c, jours: [0, 3] }, "2026-12-21"), "2026-12-23");
});
test("musée « lundi » : fermé le lundi, ouvert les autres jours, et on le dit", () => {
  const e = ev({ description: "Une artiste libre." }); assert.deepStrictEqual(corriger([e]), { fermes: 1, inconnus: 0 });
  assert.deepStrictEqual(e.jours, [0, 2, 3, 4, 5, 6]); assert.strictEqual(REC.nextOpening(e, "2026-12-27"), "2026-12-27"); assert.strictEqual(REC.nextOpening(e, "2026-12-28"), "2026-12-29");
  assert.strictEqual(e.description, "Une artiste libre.", "le texte attend la reprise des textes manquants");
  noter([e]); assert.ok(e.description.startsWith(NOTE + " (sans doute fermé le lundi).\n\nUne artiste")); assert.ok(!("__noteJours" in e));
});
test("dimanche et lundi, samedi et dimanche : selon le lieu ; dans le doute aucun jour affirmé", () => {
  assert.strictEqual(cas(ev({ jours: [0, 1], place: "Galerie Portalis, Aix" })), "ferme");
  assert.strictEqual(cas(ev({ jours: [0, 6], place: "Archives départementales, Digne" })), "ferme");
  const e = ev({ jours: [0, 6], place: "Galerie du Sophora, Charroux" }); corriger([e]); assert.ok(!e.jours); noter([e]); assert.strictEqual(e.description, NOTE + ".");
});
test("ouvert toute la journée, un seul jour : c'est le jour de fermeture (Mucem, LUMA, Hôtel du Département)", () => {
  const large = { category: "Divers", title: "Manger les images", time: "10:00", horaires: { debut: "10:00", fin: "18:00" }, jours: [2], place: "7 Promenade Robert Laffont Mucem, Marseille" };
  assert.strictEqual(cas(ev(large)), "ferme");
  assert.strictEqual(cas(ev({ ...large, jours: [0, 6], place: "Hôtel du Département, Le Puy" })), "ferme");
  assert.strictEqual(cas(ev({ ...large, jours: [0, 6], place: "Galerie, Soyaux" })), "inconnu");
  assert.strictEqual(cas(ev({ ...large, title: "Fête de la mer", description: "les trois derniers mardis de janvier" })), "");
  assert.strictEqual(cas(ev({ ...large, title: "Visite guidée" })), "");
});
test("ce qui ne change pas", () => {
  for (const o of [{ time: "14:00", title: "Visite guidée du musée" }, { time: "14:00", jours: [0, 6], place: "Mairie" }, { category: "Musique", title: "Les Professeurs en scène", time: "19:00", place: "Conservatoire" }, { category: "Festival", title: "L'heure du thé", time: "15:00", horaires: { debut: "15:00", fin: "16:30" } }, { source: "openagenda" }, { category: "Marché" }, { jours: [3, 6] }, { jours: [0, 6], dateDebut: "2027-02-06", dateFin: "2027-02-07" },
    { title: "Marché du lundi", place: "Combronde" }, { category: "Festival", title: "Don du sang", place: "rue du Stade" }, { category: "Festival", title: "Atelier taoïste", jours: [2], place: "Plage" },
    { category: "Festival", title: "L'Heure du conte", jours: [2], place: "Bibliothèque" }, { jours: [0], description: "Ouvert tous les dimanches après-midi.", place: "Mairie" },
    { jours: [0], place: "Mairie", periodes: [["2027-01-03", "2027-01-03"], ["2027-01-10", "2027-01-10"], ["2027-01-17", "2027-01-17"]] }]) assert.strictEqual(cas(ev(o)), "", JSON.stringify(o));
});
test("grande exposition rangée ailleurs : corrigée aussi", () => assert.strictEqual(cas(ev({ category: "Festival", title: "Bruxelles 1900", place: "Petit Palais, Paris" })), "ferme"));
test("exposition avec une heure : corrigée aussi, l'heure est gardée", () => {
  const e = ev({ title: "Papillons", place: "Musée des Confluences, Lyon", time: "10:30", horaires: { debut: "10:30", fin: "18:30" } }); corriger([e]); assert.deepStrictEqual(e.jours, [0, 2, 3, 4, 5, 6]); assert.strictEqual(e.horaires.fin, "18:30");
  assert.strictEqual(cas(ev({ category: "Festival", title: "Georges Kars", place: "Musée d'art, Paris", time: "11:00", horaires: { debut: "11:00", fin: "18:00" } })), "ferme");
  assert.strictEqual(cas(ev({ title: "Exposition des artistes des ateliers", jours: [0, 1] })), "ferme");
});
test("salon de plusieurs jours dont la fiche ne garde que le dernier : toutes les dates, jours à vérifier", () => {
  const f = (o) => ({ source: "datatourisme", category: "Marché", title: "Salon de l'Automobile", dateDebut: "2027-09-21", dateFin: "2027-09-26", date: "2027-09-26", jours: [0], place: "Eurexpo", ...o });
  const e = f(); corriger([e]); assert.strictEqual(e.jours, undefined); assert.strictEqual(e.date, "2027-09-21");
  for (const o of [{ jours: [2] }, { time: "08:30" }, { title: "Marché de Noël" }, { dateFin: "2027-10-26" }]) assert.strictEqual(cas(f(o)), "", JSON.stringify(o));
});
test("branché : robot, Surprends-moi", () => {
  const s = fs.readFileSync(path.join(__dirname, "../split-data.js"), "utf8"); assert.ok(s.indexOf('jours-ouverture.js").corriger') < s.indexOf("recurrenceStep(items, fq, todayParis)") && s.indexOf("reprendreTextes(") < s.indexOf('jours-ouverture.js").noter'));
  assert.ok(fs.readFileSync(path.join(__dirname, "../idea.js"), "utf8").includes("Jours d'ouverture à vérifier)/.test"));
});
console.log(n + " tests réussis");
