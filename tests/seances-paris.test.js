// Spectacles de paris.fr : seulement les jours de séance (seances-paris.js, 2 janv. 2027)
const assert = require("assert"), { remplacer, memeTitre } = require("../seances-paris.js"), { joursDe } = require("../representations.js");
const P = (o) => Object.assign({ id: "pq-1", city: "paris", title: "Le Chat Botté, le musical", date: "2027-01-02", dateDebut: "2027-01-02", dateFin: "2027-05-29", time: "", place: "Théâtre de la Gaité Montparnasse, 26, rue de la Gaité, 75014 Paris", lat: 48.83932, lng: 2.32317, price: "Payant · De 25 à 42 euros", description: "Les Frères Safa revisitent la fabuleuse histoire du chat botté.", photo: "p.jpg", source: "paris-opendata" }, o);
const T = (o) => Object.assign({ id: "tms-a-1100", city: "paris", title: "CHAT BOTTE, LE MUSICAL", date: "2027-01-02", dateDebut: "2027-01-02", dateFin: "2027-01-30", jours: [6], time: "11:00", place: "LA GAITE-MONTPARNASSE, 26 Rue de la Gaité, 75014 Paris", lat: 48.8391, lng: 2.3234, price: "Billetterie en ligne", description: "Séances à 11 h et 14 h. Billetterie : LA GAITE", source: "ticketmaster" }, o);
const garde = []; const g = (k, x) => garde.push([k.id, x.id]), auj = "2027-01-02";
{ const t = T(), r = remplacer([P()], [t], g, auj);
  assert.equal(r.n, 1); assert.equal(r.paris.length, 0); assert.deepEqual(garde, [["tms-a-1100", "pq-1"]], "l'ancien lien ouvre la séance");
  assert.equal(t.title, "Le Chat Botté, le musical"); assert.equal(t.photo, "p.jpg"); assert.equal(t.price, "Payant · De 25 à 42 euros"); assert.ok(t.description.startsWith("Séances à 11 h et 14 h. Les Frères"));
  assert.deepEqual(joursDe(t), ["2027-01-02", "2027-01-09", "2027-01-16", "2027-01-23", "2027-01-30"], "aucune séance ajoutée ni perdue"); }
const garde1 = (p, t, pourquoi) => assert.equal(remplacer([p], [t], g, auj).paris.length, 1, pourquoi);
garde1(P(), T({ dateFin: "2027-01-16" }), "moins de 4 séances connues : on ne remplace pas");
garde1(P({ jours: [6, 0] }), T(), "paris.fr dit déjà les jours");
garde1(P(), T({ title: "LE CHAT DU RABBIN" }), "autre spectacle");
garde1(P(), T({ lat: 48.88, place: "THEATRE, 3 Rue Blanche, 75009 Paris" }), "autre salle");
garde1(P({ title: "La Belle et la Bête", place: "Théâtre du Châtelet, 1 place du Châtelet, 75001 Paris", lat: 48.8575, lng: 2.3468 }), T({ title: "La Belle et la Bête", place: "LE PETIT GYMNASE, 38 Boulevard de Bonne Nouvelle, 75010 Paris", lat: 48.8705, lng: 2.3515 }), "même titre à 1,5 km : deux spectacles");
assert.equal(remplacer([P({ title: "Les folies Gruss dans son nouvel écrin", place: "Les Folies Gruss, Carrefour des Cascades, 75016 Paris", lat: 48.85846, lng: 2.2575 })], [T({ title: "LES FOLIES GRUSS A PARIS", place: "COMPAGNIE ALEXIS GRUSS, Pte Passy/Carrefour des Cascades, 75016 Paris", lat: 48.86397, lng: 2.27737 })], g, auj).n, 1, "même carrefour");
garde1(P({ title: "Festival de magie au théâtre" }), T({ title: "MAGIE" }), "un mot courant ne suffit pas");
assert.equal(remplacer([P({ lat: 48.856578, lng: 2.351828 })], [T()], g, auj).n, 1, "même adresse, mal placée par paris.fr");
assert.ok(memeTitre("J'AURAI VOULU ETRE ASTRONAUTE", "«J'aurais voulu être astronaute» au Funambule"));
{ const t = T({ title: "LA CLAQUE" }); remplacer([P({ title: "On a vu, on a aimé « La Claque » au théâtre" })], [t], g, auj); assert.equal(t.title, "La Claque"); }
assert.equal(remplacer([P()], null, g, auj).paris.length, 1, "billetterie illisible : rien ne change");
assert.equal(remplacer([P({ title: "Le Cirque Phénix présente Odyssée par les étoiles du Cirque de Pékin", place: "Pelouse de Reuilly, Place du Cardinal Lavigerie, 75012 Paris", lat: 48.83296, lng: 2.40286 })], [T({ title: "'Odyssee' - Odyssee", place: "CIRQUE PHENIX, Place Cardinal Lavigerie, 75012 Paris", lat: 48.829787, lng: 2.406944 })], g, auj).n, 1, "entrée de la pelouse à 460 m du chapiteau");
console.log("ok");
