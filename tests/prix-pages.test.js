// Tests de prix-pages.js — aucun accès réseau. Lancer :  node tests/prix-pages.test.js
"use strict";
const assert = require("assert"), P = require("../prix-pages.js");
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };
const page = (o, texte) => "<html><head><script type=\"application/ld+json\">" + JSON.stringify(o) + "</script></head><body><p>" + (texte || "") + "</p></body></html>";
const E = (x) => Object.assign({ "@context": "https://schema.org", "@type": "Event", name: "Noël des Lutins au Château", startDate: "2026-12-20T14:00", endDate: "2026-12-30" }, x);
const offre = (price, x) => Object.assign({ "@type": "Offer", price, priceCurrency: "EUR" }, x);
const prix = (x, t) => (P.lirePage(page(E(x), t))[0] || {}).p || "";

test("un seul montant, plusieurs montants, fourchette", () => {
  assert.strictEqual(prix({ offers: offre("12.50") }), "12,50 €"); assert.strictEqual(prix({ offers: offre(8) }), "8 €");
  assert.strictEqual(prix({ offers: [offre(8), offre(15), offre(0)] }), "Dès 8 €"); assert.strictEqual(prix({ offers: { "@type": "AggregateOffer", lowPrice: "5", highPrice: "9", priceCurrency: "EUR" } }), "Dès 5 €");
});
test("0 € ne suffit pas : la page doit écrire « gratuit »", () => {
  assert.strictEqual(prix({ offers: offre(0) }), ""); assert.strictEqual(prix({ offers: offre(0) }, "Entrée libre, venez nombreux"), "Gratuit");
  assert.strictEqual(prix({ isAccessibleForFree: true }, "Gratuit pour les moins de 12 ans"), ""); assert.strictEqual(prix({ isAccessibleForFree: false }, "Gratuit"), "");
});
test("au moindre doute, rien : autre monnaie, monnaie absente, montant énorme ou illisible", () => {
  for (const o of [offre(10, { priceCurrency: "CHF" }), offre(10, { priceCurrency: undefined }), offre(900), offre("sur demande")]) assert.strictEqual(prix({ offers: o }), "");
});
test("sortie trouvée dans @graph ; page sans fiche ou abîmée : rien", () => {
  assert.strictEqual(P.lirePage(page({ "@graph": [{ "@type": "WebPage" }, E({ "@type": ["TheaterEvent"], offers: offre(7) })] })).length, 1);
  assert.deepStrictEqual(P.lirePage("<script type='application/ld+json'>{oups</script> Tarif : 10 €"), []);
  assert.deepStrictEqual(P.lirePage(page({ "@type": "Product", name: "Mug", offers: offre(9) })), []);
});
const l = [{ n: "Noël des Lutins au Château", d: "2026-12-20", f: "2026-12-30", p: "8 €" }], ev = (x) => Object.assign({ title: "Noël des lutins au château", date: "2026-12-24", price: "Voir sur place", link: "https://www.chateau.fr/noel" }, x);
test("même titre et date couverte exigés ; deux prix : on ne choisit pas", () => {
  assert.strictEqual(P.prixPour(ev(), l), "8 €"); assert.strictEqual(P.prixPour(ev({ date: "2027-01-04" }), l), ""); assert.strictEqual(P.prixPour(ev({ title: "Visite du château" }), l), "");
  assert.strictEqual(P.prixPour(ev(), l.concat(Object.assign({}, l[0], { p: "12 €" }))), "");
});
test("un prix déjà connu n'est jamais remplacé, une vieille lecture n'est pas reprise", () => {
  const auj = new Date().toISOString().slice(0, 10), a = ev(), b = ev({ price: "5 €" });
  assert.strictEqual(P.appliquer([a, b], { [a.link]: { t: auj, l } }), 1); assert.strictEqual(a.price, "8 €"); assert.strictEqual(a.priceSource, "chateau.fr"); assert.strictEqual(b.price, "5 €");
  assert.strictEqual(P.appliquer([ev()], { [a.link]: { t: "2026-01-01", l } }), 0);
});
console.log(n + " tests réussis");
