// Shotgun : un billet à 0 € ne veut pas dire « entrée gratuite »
const assert = require("assert"), fs = require("fs"), path = require("path");
const { prixBilletZero: p } = require("../prix.js");
const cas = [
  ["Le Sucre, 26/12 : le texte ne dit rien", "", "club : ASIŁ b2b Radar", "Pour ce club, la scène lyonnaise et les rencontres sont à l'honneur."],
  ["entrée gratuite écrite", "Gratuit", "Soirée", "Vinyles de 19h à 6h, entrée gratuite."],
  ["entrée libre", "Gratuit", "DJ set", "Salle du bas. Entrée libre"],
  ["gratuit dans le titre", "Gratuit", "TECHNOËL 2 (GRATUIT)", "Techno toute la nuit"],
  ["avant une heure", "Gratuit sous conditions", "Club", "Entrée gratuite pour tous avant 00h30 !"],
  ["« av. 01h »", "Gratuit sous conditions", "Jeudi Free : Gratuit av. 01h", "Techno"],
  ["pour les filles", "Gratuit sous conditions", "Club", "TARIFS Filles - Entrée gratuite"],
  ["100 premiers", "Gratuit sous conditions", "Techno bunker - Gratuit aux 100 premiers", ""],
  ["free party n'est pas un prix", "", "ADN SYSTEM", "L'esprit free party au District"],
  ["réservation gratuite, entrée non précisée", "", "Workshop", "La réservation est gratuite et rapide."],
  ["boisson offerte", "", "Soirée", "Un shot gratuit à l'arrivée"],
];
for (const [n, attendu, titre, texte] of cas) {
  try { assert.strictEqual(p(titre, texte), attendu); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; }
}
const robot = fs.readFileSync(path.join(__dirname, "..", "shotgun-sync.js"), "utf8");
const src = robot.slice(robot.indexOf("function get("), robot.indexOf("function parisParts")) + robot.slice(robot.indexOf("function priceOf"), robot.indexOf("function categoryOf"));
const priceOf = new Function("prixBilletZero", src + "; return priceOf;")(p);
const v = (e, r) => { assert.strictEqual(priceOf(e), r); };
try {
  v({ name: "Club", description: "Techno", ticketing: { minimumPrice: 0 } }, "Billetterie Shotgun");
  v({ name: "Club", description: "<p>Entrée gratuite</p>", ticketing: { minimumPrice: 0 } }, "Gratuit");
  v({ name: "Club", description: "Techno", ticketing: { minimumPrice: 12.5 } }, "Dès 12,50 €");
  v({ name: "Club", description: "Techno", ticketing: {} }, "Billetterie Shotgun");
  console.log("ok   le robot écrit le bon prix");
} catch (e) { console.log("KO   le robot\n", e.message); process.exitCode = 1; }
