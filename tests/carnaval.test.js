// Tests de carnaval.js — aucun accès réseau.  Lancer :  node tests/carnaval.test.js
"use strict";
const assert = require("assert"), C = require("../carnaval.js");
for (const t of ["Carnaval de Nice", "Cavalcade nocturne", "Corso fleuri", "Bal carnavalesque de l'ACDM", "Carnaval de Nice - Batailles de Fleurs"]) assert.ok(C.vrai(t), t);
for (const t of ["Le Carnaval des animaux", "Campra : Le Carnaval de Venise - Opéra Royal", "« Villeglé », au musée Carnavalet", "Cavalcade en Cocazie", "Loto de Carnaval", "Monsieur Carnaval", "Exposition « Carnavals »", "Atelier fleurs", "À vous de voter pour la reine du Carnaval !"]) assert.ok(!C.vrai(t), t);
const f = (title, category) => C.fete({ title, category: category || "Divers" });
assert.ok(f("1er défilé du Carnaval 2027") && f("Bal traditionnel masqué de Carnaval", "Soirée") && f("1ère sortie du Carnaval de Jargeau : Contes de Grimm", "Famille"));
for (const [t, c] of [["Atelier : masques de Carnaval"], ["Masques Carnaval"], ["Contes : Carnavals d'ici"], ["Rio Carnaval - 29.01", "Soirée"], ["Soirée carnaval", "Soirée"], ["Spectacle familial de Carnaval"], ["Stages & Ateliers – Préparation au Carnaval de Romans"], ["Carnaval annulé"]]) assert.ok(!f(t, c), t);
const nameKey = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), km = (a, b, c, d) => Math.hypot(a - c, b - d) * 100;
const byName = new Map([["limoux", [["Limoux", "11", 43, 2]]], ["mathes", [["Mathes", "17", 45, -1]]], ["albi", [["Albi", "81", 44, 2]]], ["menton", [["Menton", "06", 43.7, 7.5]]]]);
const o = { byName, nameKey, km, coords: { albi: [44, 2] }, cities: { albi: "Albi" }, today: "2027-01-10" }, ev = (title, date, place, lat, lng, plus) => Object.assign({ id: title + date, title, date, place, lat, lng, category: "Divers" }, plus);
assert.deepStrictEqual(C.commune(ev("x", "", "Salle, Les Mathes", 45, -1), o).slice(0, 2), ["Les Mathes", "17"]);
assert.strictEqual(C.commune(ev("x", "", "Tribune, Promenade 06500 Menton", 43.7, 7.5), o)[0], "Menton");
assert.strictEqual(C.commune(ev("x", "", "Centre ville, Centre ville", 44, 2, { city: "albi" }), o)[0], "Albi");
assert.strictEqual(C.commune(ev("x", "", "Limoux", 48, 2), o), null);   // position loin du nom : rien n'est affirmé
const l = C.choisir([ev("Carnaval de Limoux", "2027-02-07", "Limoux", 43, 2), ev("Carnaval de Limoux 2027", "2027-02-07", "Place, Limoux", 43, 2), ev("Carnaval", "2027-01-09", "Limoux", 43, 2), ev("Carnaval", "2027-06-09", "Limoux", 43, 2), ev("Cavalcade", "2027-01-11", "Centre ville, Centre ville", 44, 2, { city: "albi" })], o);
assert.deepStrictEqual(l.map((x) => x.e.date + x.c[0]), ["2027-01-11Albi", "2027-02-07Limoux"]);   // passé, hors saison et double écartés, dans l'ordre
const p = (sorties, today) => C.page(sorties, Object.assign({}, o, { today, SITE: "https://whazup.fr", OUT: "sorties", villes: [], esc: String, shortDate: (d) => d, shell: (x) => "<meta charset=\"utf-8\">" + x.title + x.body, itemsHtml: (e) => e.map((x) => x.title + " · " + x.__ou).join("\n") }));
const bcp = Array.from({ length: 12 }, (_, i) => ev("Carnaval", "2027-02-" + (10 + i), "Limoux", 43, 2, i ? {} : { dateFin: "2027-02-20" }));
const r = p(bcp, "2027-01-10"); assert.ok(r.google && r.n === 12 && /Limoux \(11\), jusqu’au 2027-02-20/.test(r.html) && !/noindex/.test(r.html) && /n’est pas complète/.test(r.html));
const r2 = p(bcp, "2027-08-10"); assert.ok(!r2.google && /noindex/.test(r2.html) && /début janvier/.test(r2.html));   // hors saison : l'adresse reste, sans Google
console.log("carnaval : OK");
