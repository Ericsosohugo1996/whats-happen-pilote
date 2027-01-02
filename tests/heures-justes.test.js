// Heures impossibles des sources (30 déc. 2026) : « réveillon à 4 h » alors que le texte dit 19 h, expositions « à 0 h 30 », « 20h00-20h00 ».
const test = require("node:test"), assert = require("node:assert");
const { corriger } = require("../heures-justes.js"), { tidyPlace } = require("../tidy-text.js");
const un = (e) => { const x = Object.assign({ source: "datatourisme", date: "2026-12-31", category: "Soirée", title: "x", description: "" }, e); corriger([x]); return [x.time, x.horaires && x.horaires.debut, x.horaires && x.horaires.fin]; };
test("réveillon : début et fin inversés, remis à l'endroit seulement si le texte le dit", () => {
  const r = { title: "Réveillon à La Maison", category: "Musique", time: "04:00", horaires: { debut: "04:00", fin: "19:00" } };
  assert.deepEqual(un({ ...r, description: "À partir de 19h, dîner puis DJ" }), ["19:00", "19:00", "04:00"]);
  assert.deepEqual(un({ ...r, description: "Dîner puis DJ" }), ["04:00", "04:00", "19:00"]);
});
test("réveillon sans heure : seule heure de début du texte ; deux heures, aucune heure ou autre sortie = rien", () => {
  const h = (description, title = "Réveillon du Nouvel An") => un({ title, description })[0];
  assert.equal(h("Soirée dansante à partir de 19h30"), "19:30");
  assert.equal(h("Ouverture des portes à 20h, décompte à minuit"), "20:00");
  assert.equal(h("À partir de 19h30 à 2h00 au bar"), "19:30");
  assert.equal(h("Buffet dès 19h, spectacle dès 21h"), undefined);
  assert.equal(h("Réservation avant 18h"), undefined);
  assert.equal(h("À partir de 19h30", "Loto du club"), undefined);
});
test("heure de nuit impossible retirée, vraies sorties de nuit gardées", () => {
  const n = { time: "00:30", horaires: { debut: "00:30" } };
  assert.equal(un({ ...n, category: "Expo", title: "Exposition Pollen" })[0], undefined);
  assert.equal(un({ ...n, category: "Expo", title: "Nuit des musées" })[0], "00:30");
  assert.equal(un({ ...n, category: "Soirée", title: "Karaoké" })[0], "00:30");
  assert.equal(un({ ...n, category: "Marché", title: "Marché aux poissons" })[0], "00:30");
  assert.equal(un({ category: "Sport", title: "Gym", time: "05:00", horaires: { debut: "05:00", fin: "23:59" } })[0], undefined);
});
test("« 19h00-19h00 » : seul le début reste", () => assert.deepEqual(un({ title: "Phèdre", category: "Spectacles", time: "19:00", horaires: { debut: "19:00", fin: "19:00" } }), ["19:00", "19:00", undefined]));
test("adresse écrite deux fois", () => {
  assert.equal(tidyPlace("Place du 8 Mai, Place du 8 Mai, 41160 Morée"), "Place du 8 Mai, 41160 Morée");
  assert.equal(tidyPlace("Manziat, Manziat"), "Manziat, Manziat");
  assert.equal(tidyPlace("Zénith de Dijon null Rue de Colchide, Dijon"), "Zénith de Dijon, Rue de Colchide, Dijon");
  assert.equal(tidyPlace("Salle, null, Belfort"), "Salle, Belfort"); assert.equal(tidyPlace("null, Belfort"), "Belfort");
  assert.equal(tidyPlace("Bar Null, Paris"), "Bar Null, Paris"); assert.equal(tidyPlace("Rue de la Nullité, Paris"), "Rue de la Nullité, Paris");
  assert.equal(tidyPlace("Paris, 75011 Paris"), "Paris, 75011 Paris");
});
