// 31 décembre : réservations closes signalées (jours-marche.js) et « Gratuit » écrit par défaut (prix.js)
const assert = require("assert"), fs = require("fs"), path = require("path"), { limiteResa, extraitResa } = require("../jours-marche.js"), { completerPrix } = require("../prix.js");
const J = "2026-12-26", e = (description, x) => Object.assign({ title: "Réveillon", date: "2026-12-31", description }, x), l = (d, x) => limiteResa(e(d, x), J);
assert.equal(l("Animation par un DJ. réservation et paiement avant le 10 décembre."), "Réservation demandée avant le 10 décembre");
assert.equal(l("Réservations jusqu’au 20 décembre au 02 00 00 00 00"), "Réservation demandée jusqu’au 20 décembre"); assert.equal(l("Réservations avant le 1er décembre"), "Réservation demandée avant le 1er décembre");
assert.equal(l("Réservation avant le vendredi 18 décembre 2026"), "Réservation demandée avant le 18 décembre");
// encore possible, autre sujet, autre année, déjà commencée : rien
for (const d of ["Réservation avant le 28 décembre", "Réservation jusqu'au 26 décembre", "Réservation conseillée. Bar ouvert avant le 10 décembre", "Inscriptions pour les commerçants jusqu’au 10 novembre", "Réservation avant le 10 décembre 2027", ""]) assert.equal(l(d), "", d);
assert.equal(l("Réservation avant le 10 décembre", { dateDebut: "2026-12-01" }), ""); assert.equal(l("Réservation avant le 31 janvier", { date: "2027-02-14" }), "", "le 31 janvier n'est pas encore passé");
// le petit paquet part sans description : la phrase utile suit
const x = extraitResa(e("Animation par un DJ. réservation et paiement avant le 10 décembre. Buffet.")); assert.equal(limiteResa({ title: "Réveillon", date: "2026-12-31", resa: x }, J), "Réservation demandée avant le 10 décembre"); assert.equal(extraitResa(e("Buffet")), "");
// un agenda qui écrit « Gratuit » partout : seulement si le texte le dit
const prix = (description, agenda, title) => { const x = [{ title: title || "Dîner dansant", description, price: "Gratuit", link: "https://openagenda.com/" + agenda + "/events/x", date: "2026-12-31" }]; completerPrix(x, []); return x[0].price; };
assert.equal(prix("Diner dansant tout compris et ouvert à tous !", "test-loiret-tourinsoft"), "Voir sur place"); assert.equal(prix("Entrée libre et gratuite.", "test-loiret-tourinsoft", "Vendredi de l'orgue"), "Gratuit");
{ // le fichier du robot, relu comme source de prix, ne remet pas le faux « Gratuit » (vu en ligne le 26/12/2026)
  const r = { id: "oa-1", city: "orleans", time: "20:00", title: "Dîner dansant", description: "Tout compris", price: "Gratuit", link: "https://openagenda.com/test-loiret-tourinsoft/events/x", date: "2026-12-31", source: "openagenda" }, y = [Object.assign({}, r)];
  completerPrix(y, [[r]]); assert.equal(y[0].price, "Voir sur place");
}
assert.equal(prix("Repas du réveillon avec DJ. Menu 75€/pers.", "autre-agenda", "Soirée avec DJ"), "Prix : voir la description", "menu payant : rien ne dit que la soirée est gratuite");
assert.equal(prix("Entrée libre après minuit. Menu 75€/pers.", "autre-agenda", "Soirée avec DJ"), "Gratuit sous conditions");
assert.equal(prix("Diner dansant ouvert à tous !", "autre-agenda"), "Gratuit", "les autres agendas ne changent pas");
for (const f of ["nouveau/fiche.js", "sortie-pages.js", "nouvel-an-pages.js"]) assert(fs.readFileSync(path.join(__dirname, "..", f), "utf8").includes("limiteResa"), f);
// le même réveillon publié par deux sources : une seule fiche ; deux salles, deux prix ou deux soirées d'un même robot : on garde tout
{
  const { memeSortie } = require("../doublons.js");
  const f = (title, place, o) => Object.assign({ title, place, date: "2026-12-31", time: "20:00", lat: 43.6, lng: 1.4, source: "OpenAgenda", city: "toulouse" }, o);
  const orion = f("Reveillon de l'An", "Salle Orion, Chemin de Cantegril, 31700 Mondonville");
  assert.ok(memeSortie(orion, f("Réveillon de la Saint-Sylvestre", "Rue Cantegril Salle Orion, Mondonville", { source: "DATAtourisme" })));
  assert.ok(!memeSortie(f("Réveillon du nouvel an", "Marseille Comedy Club 59 rue de Rome, Marseille 6e Arrondissement"), f("Nouvel an au Garage", "15 Rue Trois Frères Barthélémy Garage Comédy Club, Marseille 6e Arrondissement", { source: "DATAtourisme" })));
  assert.ok(!memeSortie(f("Réveillon 2026", "Domaine du Lac, 150 route de Dijon", { price: "225 €" }), f("Réveillon de la Saint-Sylvestre", "Domaine du Lac, 150 route de Dijon", { price: "151 €", source: "DATAtourisme" })));
  assert.ok(!memeSortie(f("Nouvel An 2027", "Solum, Paris", { source: "Shotgun" }), f("Biggest Hip Hop New Year Eve", "Solum, Paris", { source: "Shotgun" })));
  assert.ok(!memeSortie(f("Réveillon de la Saint-Sylvestre", "5 esplanade Barrière, La Baule"), f("Réveillon des Kids", "5 esplanade Barrière, La Baule", { source: "DATAtourisme" })));
}
console.log("réveillons : OK");
