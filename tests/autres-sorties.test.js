// « Autres sorties » : les concerts, spectacles et expos bien reconnus retrouvent leur rubrique, le reste ne bouge pas
const assert = require("assert"), { retrouver } = require("../autres-sorties.js");
let ok = 0; const t = (n, f) => { f(); ok++; console.log("ok —", n); };
const e = (title, description, plus) => Object.assign({ id: title, title, description: description || "", place: "1 rue X", city: "gap", date: "2027-01-10", category: "Divers", scene: "festif", source: "openagenda" }, plus);
const cat = (ev, autres) => { retrouver([ev].concat(autres || [])); return ev.category; };
t("la description suffit quand elle est claire", () => {
  assert.strictEqual(cat(e("Mélys", "Entre accents rock et mélodies, la chanteuse vient en concert")), "Musique");
  assert.strictEqual(cat(e("Dans Gaëtan", "Un spectacle de théâtre avec trois comédiens")), "Spectacles");
  assert.strictEqual(cat(e("La vie secrète d'un vieux frêne", "Exposition")), "Expo");
  assert.strictEqual(cat(e("Fest-Noz du Cercle celtique")), "Soirée"); });
t("un artiste déjà classé ailleurs en France est reconnu, même sans description", () => {
  const z = (city) => e("Zazie", "", { city, category: "Musique", source: "openagenda" });
  assert.strictEqual(cat(e("Zazie - Volatil Tour"), [z("metz"), z("vichy")]), "Musique");
  assert.strictEqual(cat(e("Zazie - Volatil Tour"), [z("metz")]), "Divers"); });
t("ateliers, cours, conférences, lectures, films, emploi, réveillons, ventes : rien ne bouge", () => {
  for (const x of ["Atelier concert et théâtre", "Stage de cirque", "Conférence sur le jazz et le rock", "Lecture de théâtre", "Projection du concert", "Forum emploi du spectacle", "Vente de vinyles rock et jazz", "Nouvel An concert et rock"]) assert.strictEqual(cat(e(x, "concert, rock, jazz, orchestre")), "Divers", x);
  assert.strictEqual(cat(e("Leonard Cohen", "Conférence musicale avec concert et chanteur")), "Divers");
  assert.strictEqual(cat(e("Épicerie solidaire", "Avec l'association")), "Divers"); });
t("deuxième passage : une seule preuve forte suffit, sinon rien ne bouge", () => {
  assert.strictEqual(cat(e("Pierre de Maere", "Pierre de Maere en concert à l'Alhambra")), "Musique");
  assert.strictEqual(cat(e("Kinoko", "Un spectacle tout doux dès 6 mois")), "Spectacles");
  assert.strictEqual(cat(e("Habiter Bordeaux à travers les âges", "visite_commentee", { place: "Musée d'Aquitaine, Bordeaux" })), "Expo");
  assert.strictEqual(cat(e("Paul McCartney, photographe 1963-64", "Le chanteur des Beatles", { place: "Musée Granet, Aix" })), "Expo");
  assert.strictEqual(cat(e("FC Metz - Asnl", "Ligue 2 BKT Journée 16.")), "Sport");
  assert.strictEqual(cat(e("GlaGla Race", "Cette course unique de stand up paddle en plein hiver")), "Divers");
  assert.strictEqual(cat(e("Une heure avec...", "Rencontre autour du spectacle Oüm")), "Divers");
  assert.strictEqual(cat(e("Dictée à la plume", "Découvrez les collections", { place: "École-Musée" })), "Divers"); });
t("les autres rubriques, les lieux et Ticketmaster ne sont jamais touchés", () => {
  for (const p of [{ category: "Famille" }, { category: "Marché" }, { category: "Expo" }, { source: "ticketmaster" }, { isPlace: true }]) { const v = e("Mélys", "concert de rock, chanteuse", p), av = v.category; assert.strictEqual(cat(v), av); } });
t("aucune sortie retirée, aucun identifiant changé", () => { const l = [e("A", "concert de rock"), e("B"), e("C", "Exposition")], ids = l.map((x) => x.id).join(); retrouver(l); assert.strictEqual(l.map((x) => x.id).join(), ids); });
console.log(ok + " tests réussis");
