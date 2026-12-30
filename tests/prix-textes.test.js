// Derniers prix écrits dans les textes (30 déc. 2026). Textes réels, lus un par un.
const test = require("node:test"), assert = require("node:assert");
const { lire } = require("../prix-textes.js"), L = (title, description) => lire({ title, description });
test("prix d'entrée sûrs", () => {
  assert.equal(L("Initiation au cirque", "Séances de 2 h pour les enfants de 6 à 16 ans, 7 € par enfant, sur réservation."), "7 €");
  assert.equal(L("Découverte informatique", "Débutants - 1,40 € / 2,80 € la séance"), "Dès 1,40 €");
  assert.equal(L("Réveillon de la Saint Sylvestre", "Menu Adulte (70 €/personne) : coupe. Menu enfant (20 €/personne)"), "70 €");
  assert.equal(L("Balade autour du lac", "Avec inscription : 5,50 € adulte ; 4 € jeunes -12 ans"), "5,50 €");
});
test("montants qui ne sont pas l'entrée : rien", () => {
  for (const d of ["Bons d'achat de 300 €, 5 € par personne", "Chèque d'acompte de 50€", "Tarif habituel + 1€/pers en supplément", "4€ LA SÉANCE AVEC LE PASS TÉLÉRAMA", "Tarif 13€ : pour les adhérents", "Œuvres vendues de 20 à 200 € maximum", "Adhésion à 18 € à l'année", "Un repas (Tarif 5€) et des jeux"]) assert.equal(L("Rendez-vous", d), "", d);
});
test("gratuit, seulement sans condition", () => {
  assert.equal(L("Baby gym", "Complexe sportif à Bonnat\nGratuit et ouvert à tous"), "Gratuit"); assert.equal(L("L'arbre à livres", "Entièrement gratuit."), "Gratuit");
  for (const d of ["Gratuit pour les moins de 12 ans.", "Entrée payante pour les adultes et gratuit pour les moins de 12 ans", "Premier cours gratuit.", "Parking gratuit.", "Navettes gratuites", "Visite gratuite le premier dimanche", "Restauration et méga concert gratuit en soirée"]) assert.equal(L("Rendez-vous", d), "", d);
});
