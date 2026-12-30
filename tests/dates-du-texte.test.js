// Ce que l'organisateur écrit dans son texte : fermetures, réservations à temps, « jusqu'au » périmé ; et les faux « Sport »
const test = require("node:test"), assert = require("node:assert/strict");
const { joursFermes, fermetures, reservations, perimees } = require("../dates-du-texte.js"), { pasDuSport } = require("../categories.js");
const A = "2026-12-30", d = (e) => e.description;
test("fermé un jour de fête : lu seulement si c'est fermé toute la journée", () => {
  const un = (x) => joursFermes(x, A).some((p) => p[0] === "2027-01-01");
  assert.ok(un("Fermeture le 24 décembre à 16 h. Fermeture les 25 décembre et 1er janvier. Soirée réservée aux étudiants")); assert.ok(un("fermé le 25 décembre et le 1 janvier."));
  assert.ok(!un("sauf les 24 et 31 décembre de 10h à 18h + les 25 décembre et 1er janvier de 15h à 19h")); assert.ok(!un("Ouvert le 1er janvier")); assert.ok(!un("Fermé le 1er janvier au matin"));
  assert.ok(!un("> Bar : ouvert > Atelier (sauf le 1er janvier) > Jeux : 10h > Contes"));
  assert.deepEqual(joursFermes("Fermé du 21 décembre 2026 au 3 janvier 2027", A), [["2026-12-21", "2027-01-03"]]);
});
test("la sortie n'est plus annoncée le jour de fermeture", () => {
  const l = [{ id: "a", date: A, dateDebut: "2026-12-19", dateFin: "2027-01-03", description: "Fermé les 25 décembre et 1er janvier." }, { id: "b", date: A, dateDebut: "2026-11-27", dateFin: "2027-01-10", description: "Fermé du 21 décembre 2026 au 3 janvier 2027" }, { id: "c", date: "2027-01-01", description: "Fermé le 1er janvier" }];
  assert.equal(fermetures(l, A, d), 2); assert.deepEqual(l[0].periodes, [["2026-12-19", "2026-12-31"], ["2027-01-02", "2027-01-03"]]); assert.equal(l[0].date, A); assert.equal(l[1].date, "2027-01-04");
});
test("réservation demandée avant une date passée : dit en tête, rien n'est caché", () => {
  const f = (description, o) => { const l = [Object.assign({ id: "a", title: "Réveillon", date: "2026-12-31", description }, o)]; reservations(l, A, d); return l[0].description.split("\n")[0]; };
  assert.equal(f("Réservation avant le 20 décembre."), "L'organisateur demandait de réserver avant le 20 décembre : appelle avant de te déplacer.");
  assert.match(f("Réservations jusqu'au 10 décembre"), /au plus tard le 10 décembre/);
  for (const x of ["Réservation avant le 30 décembre.", "Tarif réduit avec réservation avant le 20 décembre", "Venez nombreux le 20 décembre"]) assert.equal(f(x), x);
  assert.equal(f("Réservation avant le 20 décembre.", { title: "COMPLET - Réveillon" }), "Réservation avant le 20 décembre.");
});
test("« jusqu'au » d'une ancienne saison : retiré ; une date récente reste", () => {
  const f = (description) => { const l = [{ id: "a", date: A, dateFin: "2027-01-30", description }]; perimees(l, A); return l[0].description; };
  assert.equal(f("De retour à Bobino jusqu'au 15 janvier 2022."), "De retour à Bobino."); assert.equal(f("Jusqu'au 3 janvier 2027, à Bobino"), "Jusqu'au 3 janvier 2027, à Bobino");
});
test("« Marathon du Jazz » n'est pas du sport ; le marathon, si", () => {
  const f = (title, place) => pasDuSport({ title, place });
  assert.equal(f("Marathon du Jazz #4", "Sunside, Paris"), "Musique"); assert.equal(f("Le Vélo De Course (Tournée)", "La Comédie d'Aix"), "Spectacles"); assert.equal(f("Dune 1 marathon (VOST)", "Centre d'art"), "Spectacles");
  for (const [t, p] of [["Marathon de Paris", "Champs-Élysées"], ["Marathon Vert Rennes", "Rennes"], ["Nocti'Run Réséda", "Place de la Comédie, Metz"], ["Sorties vélo de route", "Devant le théâtre, Angles"], ["Yoga", "Théâtre d'Auxerre"], ["Randonnée pédestre musicale", "Au moulin"]]) assert.equal(f(t, p), "", t);
});
test("mots collés par la source : séparés, sans toucher aux noms de marque ni aux adresses", () => {
  const { decoller } = require("../tidy-text.js");
  assert.strictEqual(decoller("Et Moi !!One man Show musical60 minDate : Vendredi 11 septembre 2026 à 20h15Pitch : Alex. Une crise de rire ?Une comédie. Deux heures de concertLe meilleur."),
    "Et Moi !! One man Show musical60 min\nDate : Vendredi 11 septembre 2026 à 20h15\nPitch : Alex. Une crise de rire ? Une comédie. Deux heures de concert\nLe meilleur.");
  for (const t of ["HelloAsso, YouTube, iPhone, BilletReduc, RandoDate", "(Re)Découvrez www.Le-Site.fr", "M.Dupont et J.K.Rowling", "#NuitDeLaLecture", "https://a.fr/parLeHaut", "19h30 à 20h"]) assert.strictEqual(decoller(t), t);
  const coupe = ("a bcd".repeat(60).slice(0, 180) + " fin.Le mot suivant est").slice(0, 200).padEnd(200, "x");
  assert.strictEqual(decoller(coupe).length, 200);   // le site reconnaît un texte coupé à sa longueur
});
test("ligne « Date : » passée retirée, date à venir gardée", () => {
  const { lignesPassees } = require("../dates-du-texte.js");
  const l = [{ date: "2026-12-30", description: "Show\nDate : Vendredi 11 septembre 2026 à 20h15\nPitch" }, { date: "2027-01-08", description: "Date : vendredi 8 janvier 2027 à 20h" }];
  assert.strictEqual(lignesPassees(l, "2026-12-30"), 1);
  assert.strictEqual(l[0].description, "Show\nPitch"); assert.match(l[1].description, /8 janvier 2027/);
});
test("un texte repris d'une autre source est nettoyé aussi", () => {
  const { reprendreTextes } = require("../textes-repris.js"), l = { lat: 48.86, lng: 2.35, title: "Awalbrok dans Piano", date: "2026-12-30" };
  const e = { ...l, description: "Billetterie : Théâtre Bo", source: "ticketmaster" };
  assert.strictEqual(reprendreTextes([e], [[{ ...l, source: "openagenda", description: "Awalbrok, un one man show musical60 minDate : Vendredi 11 septembre 2026 à 20h15Pitch : le piano et moi." }]]), 1);
  assert.match(e.description, /musical60 min\nDate : .*20h15\nPitch/);
});
