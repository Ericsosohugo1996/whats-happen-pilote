// Courses de Localrun.fr et agenda de Clermont-Ferrand (agendas-ouverts.js) : lecture, dates sûres, doublons. Aucun accès réseau.
"use strict";
const assert = require("assert"), A = require("../agendas-ouverts.js"), AUJ = "2026-12-27"; let ok = 0;
const t = (n, f) => { f(); ok++; console.log("ok —", n); };
const course = (o) => Object.assign({ id: 1, nom: "Trail des Loups", date_debut: "2027-02-07", date_fin: "2027-02-07", commune: "Moyon Villages", latitude: 48.98, longitude: -1.09, parcours: [{ activite: "Trail", distance_km: 12.5 }], url: "https://localrun.fr/evenement/trail-des-loups/" }, o);
const cf = (o) => Object.assign({ id: "7", nom: "Magic | Comédie des Volcans", state: "PUBLISHED", ouverture_datedebut: "2027-01-09", ouverture_datefin: "2027-01-09", ouverture_periodeenclair_libellefr: "Samedi 9 janvier 2027 de 20h30 à 21h50.", ouverture_horaireouverture: "20:30:00", ouverture_type: "Ouverture tous les jours",
  localisation_adresse_nomdulieu: "Comédie des Volcans", localisation_adresse_commune_nom: "Clermont-Ferrand", informationsfeteetmanifestation_categories_item_libellefr: "Café-théâtre", descriptiontarif_tarifsenclair_libellefr: "Plein tarif : 22 €.", geo_point_2d: { lat: 45.797, lon: 3.136 },
  illustrations_item_traductionfichiers_item_url: { url: "https://opendata.clermontmetropole.eu/a" }, illustrations_item_copyright_libellefr: "la salle" }, o);
const lr = (o) => A.lireCourses({ courses: [course(o)] }, AUJ)[0], c = (o) => A.lireClermont([cf(o)], AUJ)[0];
t("course : distances reprises, heure et prix jamais inventés, lien et source", () => { const e = lr(); assert.strictEqual(e.time, ""); assert.strictEqual(e.price, "Voir sur place"); assert.ok(/Trail 12,5 km/.test(e.description)); assert.strictEqual(e.source, "localrun"); assert.strictEqual(e.category, "Sport"); });
t("course passée, sans position ou sans commune : ignorée", () => { assert.ok(!lr({ date_debut: "2026-12-01", date_fin: "2026-12-01" })); assert.ok(!lr({ latitude: null, longitude: null })); assert.ok(!lr({ commune: "" })); });
t("Clermont : heure, tarif, affiche avec son auteur ; pas d'affiche sans auteur", () => { const e = c(); assert.strictEqual(e.title, "Magic"); assert.strictEqual(e.time, "20:30"); assert.ok(/22 €/.test(e.price)); assert.strictEqual(e.category, "Spectacles"); assert.ok(/la salle/.test(e.photoCredit)); assert.ok(!c({ illustrations_item_copyright_libellefr: null }).photo); });
t("plusieurs jours : une vraie période oui, des exceptions ou des séances isolées non", () => {
  const p = { ouverture_datedebut: "2026-09-19", ouverture_datefin: "2027-09-30", ouverture_type: "Ouverture semaine", ouverture_periodesouvertures_item_ouverturesjournalieres_jour: ["jeudi", "mardi"], ouverture_periodeenclair_libellefr: "Du 19/09/2026 au 30/09/2027 le mardi et jeudi." };
  assert.deepStrictEqual(c(p).jours, [2, 4]); assert.strictEqual(c(p).date, "2026-12-29"); assert.ok(!c(Object.assign({}, p, { ouverture_periodeenclair_libellefr: "Du 19/09/2026 au 30/09/2027 sauf le 1er janvier." })));
  assert.ok(!c(Object.assign({}, p, { ouverture_periodeenclair_libellefr: "Mardi 5 janvier, jeudi 4 février." }))); assert.ok(!c(Object.assign({}, p, { ouverture_periodesouvertures_item_ouverturesjournalieres_jour: null }))); });
const centres = { stlo: [49.1147, -1.09], clermont: [45.7772, 3.087] };
t("déjà chez nous : pas de double, la fiche est complétée ; une autre sortie du même jour ne bloque rien", () => {
  const items = [{ id: "dt-1", title: "Magic", date: "2027-01-09", time: "", lat: 45.7971, lng: 3.1361, price: "Voir sur place", category: "Spectacles", source: "datatourisme" }];
  assert.deepStrictEqual(A.ajouter(items, [c()], centres, AUJ), { ajoutees: 0, dejaLa: 1, completees: 1 }); assert.strictEqual(items[0].time, "20:30"); assert.ok(/22 €/.test(items[0].price));
  const marche = [{ id: "m", title: "Marché de Moyon", date: "2027-02-07", lat: 48.98, lng: -1.09, category: "Marché", source: "datatourisme" }]; assert.strictEqual(A.ajouter(marche, [lr()], centres, AUJ).ajoutees, 1); assert.strictEqual(marche[1].city, "stlo"); assert.ok(!marche[1].loin); });
t("course annoncée sous un titre un peu différent : reconnue ; à plus de 30 km d'une ville : rangée à part", () => {
  const items = [{ id: "dt-2", title: "Course - 13ème édition du Trail des Loups", date: "2027-02-07", lat: 48.99, lng: -1.1, category: "Sport", source: "datatourisme" }]; assert.strictEqual(A.ajouter(items, [lr()], centres, AUJ).dejaLa, 1);
  const l = []; A.ajouter(l, [lr({ latitude: 48.5 })], centres, AUJ); assert.strictEqual(l[0].loin, 1); });
console.log(ok + " tests réussis");
