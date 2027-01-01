// L'étiquette de prix dit un prix, pas un bout de phrase coupée (30 déc. 2026).
const test = require("node:test"), assert = require("node:assert");
const { lisible, rendreLisibles } = require("../prix-lisible.js");
const MEMES = ["Gratuit", "Dès 12 €", "Payant", "Billetterie en ligne", "Voir sur place", "Participation libre", "Tarifs habituels", "Sur inscription", "Payant · Plein 32 € Réduit 20 € Jeune -26 ans 10 €", "Tarifs : Enfant -18 ans 10€ ; Adulte 18 ans et + 20€", "Prix : voir la description"];
test("un prix clair, ou une phrase courte et entière, ne change pas", () => { for (const p of MEMES) assert.equal(lisible(p), p); });
test("montant seul : l'euro est ajouté ; zéro ne veut pas dire gratuit", () => { assert.equal(lisible("8"), "8 €"); assert.equal(lisible("0"), "Voir sur place"); assert.equal(lisible("CHF 0.-"), "Gratuit"); });
test("phrase coupée avec montants : le sens reste, jamais de mot coupé", () => {
  assert.equal(lisible("2€ en supplément de l'entrée du musée, réservation obligatoi"), "2€ en supplément de l'entrée du musée, réservation…");
  assert.equal(lisible("10 € plein tarif · 5 € tarif réduit (étudiants, moins de 18 "), "10 € plein tarif · 5 € tarif réduit");
  assert.equal(lisible("Payant · Tarif plein : 14 € / Tarif réduit : 12 € / Gratuité : moins de "), "Payant · Tarif plein : 14 € / Tarif réduit : 12 €");
});
test("phrase coupée sans montant, adresse internet", () => {
  assert.equal(lisible("Dispositif itinérant accueilli dans différentes structures e"), "Voir sur place");
  assert.equal(lisible("https://www.cstournon.com/wp-content/uploads/2024/03/Tarif-F"), "Voir sur place");
  assert.equal(lisible("Inscription en ligne, à l'accueil jeunesse ou par téléphone "), "Sur inscription");
  assert.equal(lisible("Inclus dans le billet d'entrée. Sur inscription pour le publ"), "Avec le billet d'entrée");
  assert.equal(lisible("Payant · Gratuit pour les Douaisiens, le 1er dimanche du mois et les "), "Payant · gratuit sous conditions");
});
test("rien n'est perdu : la phrase passe dans le texte, avant la source, une seule fois", () => {
  const e = { price: "Inscription en ligne, à l'accueil jeunesse ou par téléphone au", description: "Un atelier.\n\nSource : OpenAgenda" };
  assert.equal(rendreLisibles([e]), 1);
  assert.equal(e.description, "Un atelier.\n\nBon à savoir : Inscription en ligne, à l'accueil jeunesse ou par téléphone…\n\nSource : OpenAgenda");
  assert.equal(rendreLisibles([e]), 0);
});
test("étiquette qui ne dit rien du prix : prix à vérifier ; faute de frappe : corrigée ; le reste ne bouge pas", () => {
  for (const p of ["Renseignements", "NC", "/", "-", "Tarif B", "Tout public - Tarif A", "Tarifs non communiqués.", "Payant, tarif non communiqué", "Voir en ligne.", "Voir modalités sur le site de l’organisateur", "à définir", "Divers tarifs", "Organisé par la Ville de Condé-en-Normandie", "Tarifs et billetterie à consulter en ligne."]) assert.equal(lisible(p), "Voir sur place", p);
  for (const [p, r] of [["Gartuit", "Gratuit"], ["entrée gartuite", "Gratuit"], ["Entré libre.", "Entrée libre"], ["Entrée eu chapeau", "Participation libre"]]) assert.equal(lisible(p), r, p);
  for (const p of ["Tarif B : 12 €", "Entrée payante", "Sur réservation", "Tarif réduit", "Billetterie sur place", "Chacun paie sa boisson", "Prix libre", "Avec le billet d'entrée", "Complet", "Payant"]) assert.equal(lisible(p), p);
});
