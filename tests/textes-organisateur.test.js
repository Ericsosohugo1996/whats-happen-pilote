"use strict";
const assert = require("assert"), test = require("node:test");
const { extrait, appliquer: poser, mentions, autreDate, mention, droitsApi, droitsOuverts } = require("../textes-organisateur.js"), { completer } = require("../openagenda-fiche.js");
const appliquer = (l) => { const n = poser(l); assert.strictEqual(mentions(l), n); return n; };
const D = { nom: "Monuments de Toulouse", maj: "2026-09-08T12:06:57+00:00", licence: "Licence Ouverte" }, M = "Texte : Monuments de Toulouse, sur OpenAgenda, mis à jour le 08/09/2026 (Licence Ouverte).";
const T = "Une compagnie de sept acrobates raconte la chute et l'envol. Musique en direct, dès six ans.";
test("balises ôtées, entités lues, mots inchangés", () => assert.strictEqual(extrait("<p>Une soir&eacute;e d&#8217;hiver &amp; de contes, pour toute la famille.</p><p>Au chaud, pr&egrave;s du feu.</p>"), "Une soirée d’hiver & de contes, pour toute la famille.\nAu chaud, près du feu."));
test("coupé à la fin d'une phrase, 300 signes au plus", () => { const t = extrait((T + " ").repeat(8)); assert.ok(t.length <= 300 && /\.$/.test(t)); });
test("sans fin de phrase : coupé entre deux mots, avec « … »", () => { const t = extrait("mot long ".repeat(60)); assert.ok(t.length <= 302 && /mot …$|long …$/.test(t)); });
test("trop court, vide ou mal exporté : rien", () => { for (const x of ["", null, "À venir.", "[color=red]" + T]) assert.strictEqual(extrait(x), ""); });
test("point ou bout de phrase en tête ôté", () => { assert.strictEqual(extrait(". " + T), T); assert.strictEqual(extrait("et Machin Production. " + T), T); });
test("le robot ne garde le texte que si la fiche est presque vide", () => {
  assert.deepStrictEqual(completer({ title: "Cirque", price: "12 €", description: "" }, T, "", D).texteComplet, { t: T, mention: M });
  assert.strictEqual(completer({ title: "Cirque", price: "12 €", description: T }, T, "", D).texteComplet, undefined);
});
const f = (o) => Object.assign({ id: "oa-1", title: "Pour que les ailes tombent", date: "2027-01-09", time: "20:00", price: "12 €", description: "", texteComplet: { t: T, mention: M } }, o);
test("montré ; date, heure et prix jamais changés ; champ de travail retiré", () => { const e = f(); assert.strictEqual(appliquer([e]), 1); assert.deepStrictEqual(e, { id: "oa-1", title: "Pour que les ailes tombent", date: "2027-01-09", time: "20:00", price: "12 €", description: T + "\n\n" + M }); });
test("résumé court gardé en tête, sauf s'il redit le titre", () => {
  const a = f({ description: "Cirque aérien" }); appliquer([a]); assert.strictEqual(a.description, "Cirque aérien\n\n" + T + "\n\n" + M);
  const b = f({ description: "Les ailes tombent" }); appliquer([b]); assert.strictEqual(b.description, T + "\n\n" + M);
});
test("texte d'une autre séance, ou marché : pas montré", () => {
  const a = f({ texteComplet: { t: T + " Rendez-vous le 23 décembre.", mention: M } }), m = f({ title: "Marché de Bièvres" }); assert.strictEqual(appliquer([a, m]), 0); assert.strictEqual(a.texteComplet, undefined);
  assert.ok(!autreDate({ date: "2027-01-09" }, "Samedi 9 janvier 2027")); assert.ok(!autreDate({ date: "2027-01-02", dateFin: "2027-01-31" }, "le 23 décembre et le 9 janvier")); assert.ok(autreDate({ date: "2027-01-09" }, "le 9 janvier 2026")); assert.ok(autreDate({ date: "2027-01-23" }, "Le 10/10/2026 à 16 h → Lyon")); assert.ok(!autreDate({ date: "2027-01-23" }, "Le 10/10/2026 puis le 23/01/2027"));
});
test("droits : jamais de texte sans agenda nommé, sans date ou sous une autre licence", () => {
  assert.strictEqual(mention(droitsOuverts({ originagenda_title: "Monuments de Toulouse", updatedat: "2026-09-08T12:06:57+00:00" })), M);
  const ev = (id) => ({ updatedAt: "2026-12-01T00:00:00Z", rights: { license: { id }, licensor: { name: "Le Plan" } } });
  assert.strictEqual(mention(droitsApi(ev("etalab-2.0"))), "Texte : Le Plan, sur OpenAgenda, mis à jour le 01/12/2026 (Licence Ouverte 2.0).");
  for (const d of [droitsApi(ev("tous-droits-reserves")), droitsApi({}), droitsOuverts({}), droitsOuverts({ originagenda_title: "X" }), undefined]) assert.strictEqual(completer({ title: "Cirque", price: "12 €", description: "" }, T, "", d).texteComplet, undefined);
});
