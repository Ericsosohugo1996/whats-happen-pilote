// Tests de openagenda-fiche.js — aucun accès réseau.
// Lancer :  node tests/openagenda-fiche.test.js
"use strict";
const assert = require("assert");
const { completer, prixTexteComplet, lienBilletterie } = require("../openagenda-fiche.js");
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };
const p = (texte, titre) => prixTexteComplet(titre || "Concert", texte);

test("prix écrit dans le texte complet : « Dès », jamais un prix ferme", () => {
  assert.strictEqual(p("<p>Un duo rare.</p><p>Tarif : 12&nbsp;&euro;</p>"), "Dès 12 €");
  assert.strictEqual(p("Un duo rare.\nTarifs : de 10 à 64 €"), "Dès 10 €");
  assert.strictEqual(p("Tarif plein 15€, tarif réduit 10€"), "Dès 10 €");
});
test("gratuité annoncée", () => assert.strictEqual(p("Un duo rare.\n\nEntrée libre."), "Gratuit"));
test("doute : rien", () => {
  assert.strictEqual(p("Un repas à 25 € est servi sur place"), "");
  assert.strictEqual(p("Tarif : 300 €"), ""); assert.strictEqual(p("Tarif : 2 €"), "");
  assert.strictEqual(p("Tarif : 5 €, 6 €, 7 €, 8 €, 9 €, 10 €, 11 €"), "");
  assert.strictEqual(p("Tarif : 12 €. " + "Très long texte. ".repeat(200)), ""); assert.strictEqual(p(""), ""); assert.strictEqual(p(null), "");
});
test("lien : billetterie connue seulement, dans les trois formes possibles", () => {
  const u = "https://www.fnacspectacles.com/place-spectacle/x.htm";
  assert.strictEqual(lienBilletterie([{ type: "phone", value: "0102030405" }, { type: "link", value: u }]), u);
  assert.strictEqual(lienBilletterie(JSON.stringify([{ type: "link", value: u }])), u); assert.strictEqual(lienBilletterie("0102030405, " + u), u);
  for (const x of ["https://www.fnacspectacles.com/", "https://mairie.example.fr/inscription", "https://fnacspectacles.com.example.org/x", "javascript:alert(1)", null, "", "{"]) assert.strictEqual(lienBilletterie(x), "", String(x));
});
test("un prix déjà connu n'est jamais remplacé", () => {
  const o = completer({ title: "Concert", price: "8 €", link: "a" }, "Tarif : 12 €", null); assert.deepStrictEqual(o, { title: "Concert", price: "8 €", link: "a" });
  assert.strictEqual(completer({ title: "Concert", price: "Voir sur place" }, "Tarif : 12 €").price, "Dès 12 €");
});
test("le parking n'est pas le prix d'entrée", () => {
  assert.strictEqual(p("Entrée du parking par la rue. Parking payant. Tickets de sortie en vente à 3€ au bar"), "");
  assert.strictEqual(p("Tarif réduit pour les enfants. Horaires : 14h et 17h. Parking : Parc relais TCL. Tickets à 3€ sous nos chapiteaux"), "");
  assert.strictEqual(p("Tarif parking : 3 €"), ""); assert.strictEqual(p("Tarifs : 5 € le parking"), "");
  assert.strictEqual(p("Tarif : 21 €. Entrée du parking : 3 €"), "Dès 21 €");
  assert.strictEqual(p("Parking payant sur place. Tarif : 12 €"), "Dès 12 €");
});
test("« gratuit » dans le texte d'un spectacle vendu en billetterie : pas de prix annoncé", () => {
  const f = (link, reg) => completer({ title: "Concert", price: "Voir sur place", link }, "Un duo rare. Entrée libre.", reg).price;
  assert.strictEqual(f("https://www.ticketmaster.fr/fr/x"), "Voir sur place"); assert.strictEqual(f("https://openagenda.com/x", "https://www.fnacspectacles.com/place/x"), "Voir sur place");
  assert.strictEqual(f("https://openagenda.com/fnac-spectacles/events/les-crinieres-dor"), "Voir sur place");
  const g = (texte) => completer({ title: "Cirque", price: "Voir sur place", link: "https://openagenda.com/fnac-spectacles/events/x" }, texte).price;
  assert.strictEqual(g("Tarif : 3 €"), "Voir sur place"); assert.strictEqual(g("Tarif : 21 €"), "Dès 21 €");
  const { completerPrix } = require("../prix.js"), e = { id: "z", title: "Les Crinières", date: "2027-01-22", price: "Voir sur place", description: "Accès gratuit.", link: "https://openagenda.com/fnac-spectacles/events/x" };
  completerPrix([e], []); assert.strictEqual(e.price, "Voir sur place", "split-data.js suit la même règle");
  assert.strictEqual(f("https://www.billetweb.fr/x"), "Gratuit");
});
test("les deux robots s'en servent", () => {
  const { convertir } = require("../openagenda-en-cours.js"); assert.strictEqual(typeof convertir, "function");
  const fs = require("fs"), path = require("path"), lu = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8").split("FICHE.completer(").length - 1;
  assert.strictEqual(lu("openagenda-sync.js"), 3); assert.strictEqual(lu("openagenda-en-cours.js"), 1);
});
console.log(n + " tests réussis");
