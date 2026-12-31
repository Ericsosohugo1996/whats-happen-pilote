// Prix écrits dans des phrases courantes : node tests/prix-phrases.test.js
const assert = require("assert"), P = require("../prix.js"), p = (description, title) => P.prixPhraseCourante({ title: title || "Sortie", description });
const oui = [["Ciné à 16h. Gratuit / Tout public à partir de 6 ans.", "Gratuit"], ["Entrée libre aux horaires d'ouverture de la médiathèque", "Gratuit"], ["Cet atelier est gratuit et sans rendez-vous.", "Gratuit"], ["Animation gratuite. Sur réservation.", "Gratuit"],
  ["Entrée libre, participation au chapeau.", "Participation libre"], ["Concert de Noël. Participation libre mais nécessaire.", "Participation libre"], ["Dégustation finale ! 5 €/pers., dès 8 ans.", "5 €"], ["Animation par DJ Seb 75€ par personne, boissons comprises", "75 €"], ["Séances à partir de 35 € par personne.", "Dès 35 €"],
  ["8 places. Inscription gratuite, chacun paie son repas.", "Payant · chacun paie son repas"]];
for (const [t, r] of oui) assert.strictEqual(p(t), r, t);
// dans le doute, rien
for (const [t, titre] of [["Paddington, le petit ours au chapeau rouge"], ["Tous les livres sont à prix libre."], ["Gratuit pour les moins de 12 ans."], ["Animations gratuites pour les enfants, restauration"], ["Téléchargez l'application gratuite Baludik !"], ["2 cours d'essai gratuits"],
  ["Tarif habituel de la visite du château + 1€/pers en supplément"], ["Acompte de 50 € par personne"], ["Balades à moins de 10€ par personne"], ["2 300 € de lots. Carton 5 €/pers", "Super loto"], ["À midi, un menu à 35 €/personne vous sera servi", "Marche vers le Nouvel An"], ["Stage 200 €. Séance 45 €/personne"], ["Gratuit le 1er dimanche du mois. Horaires : mardi"], ["Navettes gratuites depuis la gare"]]) assert.strictEqual(p(t, titre), "", t);
console.log(oui.length + 14 + " tests réussis");
