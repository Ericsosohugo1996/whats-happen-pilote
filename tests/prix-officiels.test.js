"use strict";
const { test } = require("node:test"), assert = require("node:assert");
const P = require("../prix-officiels.js");
const L = (k, l) => [{ key: k, label: { "@fr": l || k } }], S = (...p) => ({ offers: [{ priceSpecification: p }] });

test("texte écrit par l'office : le prix, ou rien", () => {
  for (const [t, p] of [["Entrée libre, sans réservation.", "Gratuit"], ["gratuit", "Gratuit"], ["Visite gratuite", "Gratuit"], ["8€", "8€"], ["18€ / 14€\nEligible aux pass Liberté et Passion", "18€ / 14€ / Eligible aux pass Liberté et Passion"], ["Tarifs par mail", ""], ["Payant", "Payant"], ["Participation libre mais nécessaire", "Participation libre"],
    ["Plein 19€\nRéduit 17€\nAbonné 14€\nJunior 8€", "Plein 19€ / Réduit 17€ / Abonné 14€ / Junior 8€"], ["12/8€ - Gratuit moins de 18 ans", "Payant · 12/8€ - Gratuit moins de 18 ans"],
    ["Tarif plein : 10€ / Tarif réduit : 5€ / Tarif enfant (12 à 18 ans) : 2,50€ / Tarif senior : 8€", "Tarif plein : 10€ / Tarif réduit : 5€"]]) assert.strictEqual(P.prixEcrit(t), p, t);
  for (const t of ["", "NC", "sur place", "/", "Gratuit pour les moins de 12 ans", "Sur inscription", "Entrée gratuite sous invitation. +3€ le verre", "Adhésion annuelle : 20 €", "Animations gratuites à la médiathèque. Projections payantes au cinéma.", "Parking gratuit", "+1€ en supplément"]) assert.strictEqual(P.prixEcrit(t), "", t);
});
test("« Gratuit » coché : gratuit pour tous seulement, sans autre tarif", () => {
  const G = { priceCurrency: "EUR", hasEligiblePolicy: L("Free", "Gratuit") };
  assert.strictEqual(P.prixOffres(S(G)), "Gratuit");
  assert.strictEqual(P.prixOffres(S({ ...G, name: { "@fr": "Gratuit" }, hasEligibleAudience: L("ForAll") })), "Gratuit");
  assert.strictEqual(P.prixOffres(S({ ...G, hasEligibleAudience: L("Children") })), "");
  assert.strictEqual(P.prixOffres(S({ ...G, additionalInformation: { "@fr": "- de 5 ans" } })), "");
  assert.strictEqual(P.prixOffres(S(G, { hasEligiblePolicy: L("BaseRateFullRate") })), "");
  assert.strictEqual(P.prixOffres(S(G, { minPrice: 5 })), "", "un montant chiffré : priceFromApi s'en charge");
  assert.strictEqual(P.prixOffres({ offers: [{ acceptedPaymentMethod: L("Cash") }] }), "");
  assert.strictEqual(P.prixOffres({ offers: [{ textPriceSpecification: { "@fr": "Gratuit" } }] }), "Gratuit");
  assert.strictEqual(P.prixOffres(S({ ...G, appliesOnPeriod: [{ endDate: "2026-01-01" }] }), "2027-01-01"), "", "tarif d'une période passée");
});
test("seules les fiches officielles sans prix sont complétées", () => {
  const l = [{ id: "dt-a", price: "Voir sur place" }, { id: "dt-b", price: "5 €" }, { id: "oa-a", price: "Voir sur place" }, { id: "dt-c", price: "Voir sur place" }];
  assert.deepStrictEqual(P.appliquer(l, { a: "Gratuit", b: "Gratuit" }), { prix: 0, gratuits: 1, gratuitsDouteux: 0 });
  assert.deepStrictEqual(l.map((e) => e.price), ["Gratuit", "5 €", "Voir sur place", "Voir sur place"]);
});
test("« Gratuit » coché sur un repas, un cours de ski ou une sortie en billetterie : le prix reste à vérifier", () => {
  const F = (title, description, x) => { const e = { id: "dt-a", price: "Voir sur place", title, description, ...x }; P.appliquer([e], { a: "Gratuit" }); return e.price; };
  for (const t of ["Soirée Dîner-Concert KARAOKÉ à la Meunerie", "Dégustation de vins", "Connaissance du monde : Australie", "Premières traces"]) assert.strictEqual(F(t, ""), "Voir sur place", t);
  assert.strictEqual(F("Concert", "Tarif plein à la billetterie du théâtre."), "Voir sur place");
  assert.strictEqual(F("Fête de la musique", "Venez vous divertir."), "Gratuit");
  assert.strictEqual(F("Concert du Nouvel An", "", { category: "Musique" }), "Gratuit selon l'office de tourisme");
  assert.strictEqual(P.prixEcrit("Billet de 12 à 18€."), "Billet de 12 à 18€");
});
test("« Gratuit » sans un mot pour le confirmer : billetterie = à vérifier, autre spectacle = on dit qui l'affirme", () => {
  const { revoirGratuits } = require("../prix-officiels.js");
  const f = (o) => Object.assign({ id: "dt-x", price: "Gratuit", category: "Musique", title: "Concert", description: "" }, o);
  const l = [f({ title: "La Clémence de Titus - Opéra de Limoges", link: "https://operalimoges.notre-billetterie.fr/billets?spec=935" }), f({}), f({ title: "Loto", category: "Soirée" }),
    f({ description: "Concert gratuit." }), f({ description: "Entrée libre", link: "https://billetterie.ville-laon.fr/" }), f({ category: "Divers", title: "Randonnée" }), f({ id: "oa-1" }), f({ priceSource: "description" }), f({ price: "12 €" })];
  assert.deepEqual(revoirGratuits(l), { retires: 1, attribues: 2 });
  assert.deepEqual(l.map((e) => e.price), ["Voir sur place", "Gratuit selon l'office de tourisme", "Gratuit selon l'office de tourisme", "Gratuit", "Gratuit", "Gratuit", "Gratuit", "Gratuit", "12 €"]);
});
