// Tests de prix.js, doublons.js, categories.js et reclass.js — aucun accès réseau.
// Lancer :  node tests/prix-doublons-categories.test.js
"use strict";
const assert = require("assert");
const { prixConditions, prixDuTexte, fauxGratuit, completerPrix } = require("../prix.js");
const { retirerDoublons, memeSortie } = require("../doublons.js");
const { corrigerCategories } = require("../categories.js");
const { reclassify } = require("../reclass.js");
let n = 0; const test = (nom, f) => { try { f(); n++; } catch (e) { console.log("ÉCHEC " + nom + " : " + e.message); process.exitCode = 1; } };
const S = (o) => Object.assign({ id: "x" + Math.random(), source: "openagenda", city: "lyon", category: "Spectacles", title: "", date: "2026-12-29", time: "20:00", place: "Bourse du Travail, 205 place Guichard, 69003 Lyon", lat: 45.758, lng: 4.852, price: "Voir sur place", description: "" }, o);

test("conditions OpenAgenda : « gratuit » seulement si c'est gratuit", () => {
  for (const c of ["Gratuit", "Entrée libre", "Gratuit sur inscription", "Gratuit pour tous", "0 €"]) assert.strictEqual(prixConditions(c), "Gratuit", c);
  assert.strictEqual(prixConditions("Gratuit pour les moins de 12 ans, 8 €"), "Payant · Gratuit pour les moins de 12 ans, 8 €");
  assert.strictEqual(prixConditions("Gratuit pour les moins de 26 ans"), "Gratuit sous conditions");
  assert(prixConditions("Non gratuit").startsWith("Payant"));
  assert.strictEqual(prixConditions("Freestyle"), "Freestyle"); assert.strictEqual(prixConditions(""), "Voir sur place"); assert.strictEqual(prixConditions("Tarif : 35,00 €"), "Tarif : 35,00 €");
});
test("prix écrit dans la description", () => {
  const p = (description, title) => prixDuTexte({ title: title || "Spectacle", description });
  assert.strictEqual(p("Tarif unique : 10 €."), "10 €"); assert.strictEqual(p("Tarifs : 6€/adulte 4€/enfant"), "Dès 4 €"); assert.strictEqual(p("Tarif 4€50 sur réservation"), "4,50 €");
  assert.strictEqual(p("Venez nombreux. Entrée libre."), "Gratuit"); assert.strictEqual(p("Spectacle gratuit pour petits et grands"), "Gratuit");
});
test("montants qui ne sont pas un prix d'entrée : rien", () => {
  const p = (description, title) => prixDuTexte({ title: title || "Loto", description });
  for (const d of ["Plus de 1000 € de lots à gagner", "Pinte à 4 €", "Repas choucroute 20€", "Tour de calèche 3€ sur la place des tilleuls", "Parking gratuit", "Dégustation gratuite", "Gratuit pour les moins de 12 ans", "Ateliers gratuits déco pour les enfants", "Inscription gratuite sur le site", ""]) assert.strictEqual(p(d), "", d);
});
test("faux « Gratuit » de billetterie", () => {
  const f = (description, title) => fauxGratuit({ price: "Gratuit", title: title || "Club", description });
  assert.strictEqual(f("Entrée gratuite avant 1H"), "Gratuit sous conditions"); assert.strictEqual(f("13€ avant minuit / 17€ après"), "Prix : voir la description");
  assert.strictEqual(f("ENTRÉE 7 € à partir de 21h00 - GRATUIT AVANT"), "Gratuit sous conditions");
  assert.strictEqual(f("HAPPY HOUR jusqu'à 2H, SHOT à 2€ // PINTE DE BIÈRE à 4€"), ""); assert.strictEqual(f("300 € de cadeaux à gagner"), "");
});
test("prix repris de la même sortie dans une autre source ; prix contradictoires : rien", () => {
  const tm = () => S({ source: "ticketmaster", title: "Ugly Kid Joe", price: "Billetterie en ligne" }), oa = (price) => S({ title: "Ugly Kid Joe", price });
  let l = [tm()]; completerPrix(l, [[oa("Tarif : 32,50 €")]]); assert.strictEqual(l[0].price, "Tarif : 32,50 €"); assert.strictEqual(l[0].priceSource, "openagenda");
  l = [tm()]; completerPrix(l, [[oa("Tarif : 32,50 €"), oa("Tarif : 40 €")]]); assert.strictEqual(l[0].price, "Billetterie en ligne");
  l = [tm()]; completerPrix(l, [[oa("Billet: 24")]]); assert.strictEqual(l[0].price, "Billetterie en ligne");
});
test("doublons reconnus", () => {
  const oui = (a, b) => assert.strictEqual(memeSortie(S(a), S(b)), true, a.title + " / " + b.title);
  oui({ title: "Le Lac des Cygnes - Imperial Heritage Ballet", place: "Le Cepac Silo, 35 Quai du Lazaret" }, { title: "Le Lac des Cygnes", place: "Le Cepac Silo, 35 Quai du Lazaret", lat: 45.768 });
  oui({ title: "Forever", place: "Zénith Limoges Métropole" }, { title: "Forever - Tribute To Michael Jackson", place: "Zénith Limoges Métropole" });
  oui({ title: "Bertrand Belin, Tournée" }, { title: "Bertrand Belin", source: "ticketmaster" });
});
test("sorties différentes gardées", () => {
  const non = (a, b) => assert.strictEqual(memeSortie(S(a), S(b)), false, a.title + " / " + b.title);
  non({ title: "Forever" }, { title: "Forever", time: "17:00" }); non({ title: "Forever" }, { title: "Forever", time: "" });
  non({ title: "Le Rouge et le Noir - Théâtre du Nord-Ouest", place: "Théâtre du Nord-Ouest" }, { title: "Louison - Théâtre du Nord-Ouest", place: "Théâtre du Nord-Ouest" });
  non({ title: "Les Samedis en Famille · Crèche Convention", place: "Crèche Convention" }, { title: "Les Samedis en Famille · Crèche Versailles", place: "Crèche Versailles" });
  non({ title: "Stage 7/12 ans : Sing in english" }, { title: "Stage 4/6 ans : Sing in english" }); non({ title: "Mémoires rochelaises #1" }, { title: "Mémoires rochelaises #2" });
  non({ title: "Adela" }, { title: "Package VIP Adela" }); non({ title: "Exposition Signatures" }, { title: "Vernissage exposition Signatures" });
  non({ title: "One More Time @ O'Sullivans Bastille", place: "O'Sullivans Bastille" }, { title: "One More Time @ O'Sullivans Rebel Bar", place: "O'Sullivans Rebel Bar" });
});
test("deux robots, même minute, même porte : sous-titre, nom rare, salle « de l'Atelier », minuit de Ticketmaster", () => {
  const oui = (a, b) => assert.strictEqual(memeSortie(S(a), S(b)), true, a.title + " / " + b.title), non = (a, b) => assert.strictEqual(memeSortie(S(a), S(b)), false, a.title + " / " + b.title);
  const T = "ticketmaster", atelier = "Théâtre de l'Atelier, 1 Place Charles Dullin, Paris";
  oui({ title: "500 Voix pour Johnny", source: T }, { title: "500 Voix Pour Johnny - 10 Ans Après - Paris & Tournée" });
  oui({ title: "Sellig", source: T }, { title: 'SELLIG "Episode 7"' });
  oui({ title: "Spectacle - Synchronicite", source: "datatourisme" }, { title: "Mathieu Chesneau dans Synchronicité" });
  oui({ title: "Va Aimer ! - Eva Rami", source: T, place: atelier }, { title: "Va Aimer ! - De et Avec Eva Rami - Théâtre de l'Atelier, Paris", place: atelier });
  oui({ title: "Laurent Voulzy", source: T, time: "00:00" }, { title: "Laurent Voulzy en Concert - Tournée", time: "20:30" });
  const g = retirerDoublons([S({ title: "Laurent Voulzy", source: T, time: "00:00", price: "45 €", photo: "https://x.fr/a.jpg" }), S({ title: "Laurent Voulzy en Concert - Tournée", time: "20:30" })], { rememberOldId() {} }).items;
  assert.strictEqual(g.length, 1); assert.strictEqual(g[0].time, "20:30");
  // un seul robot, une autre heure, un autre numéro, un vrai atelier, minuit chez Shotgun : on garde tout
  non({ title: "Sellig" }, { title: 'SELLIG "Episode 7"' }); non({ title: "Sellig", source: T, time: "18:00" }, { title: 'SELLIG "Episode 7"' });
  non({ title: "Sellig - Episode 6", source: T }, { title: 'Sellig "Episode 7"' });
  non({ title: "Va Aimer ! - Eva Rami", source: T }, { title: "Atelier Va Aimer ! - Eva Rami" });
  non({ title: "Laurent Voulzy", source: "shotgun", time: "00:00" }, { title: "Laurent Voulzy en Concert", time: "20:30" });
});
test("deux robots : heure absente, chiffre ou mot en plus", () => {
  const oui = (a, b) => assert.strictEqual(memeSortie(S(a), S(b)), true, a.title + " / " + b.title), non = (a, b) => assert.strictEqual(memeSortie(S(a), S(b)), false, a.title + " / " + b.title);
  const T = "ticketmaster", stade = "Matmut Stadium de Gerland, 350 Av Jean Jaurès, Lyon", cirque = "Cirque d'Hiver Bouglione, 110 rue Amelot, Paris";
  oui({ title: "Celtic Legends - 25th Anniversary" }, { title: "Celtic Legends", source: T });
  oui({ title: "Clubism - Fakear" }, { title: "Clubism - Fakear", source: T, time: "" });
  oui({ title: "On a aimé… le seul en scène d'Alex Lutz au Cirque d'hiver", place: cirque }, { title: "Alex Lutz", place: cirque, source: T });
  // un seul robot, deux numéros, un atelier du marché, un seul mot commun sans heure, deux matchs : on garde tout
  non({ title: "Celtic Legends - 25th Anniversary" }, { title: "Celtic Legends" });
  non({ title: "La Barbichette Cabaret #43" }, { title: "La Barbichette Cabaret #44", source: T });
  non({ title: "Marché de Noël So Nadal" }, { title: "Marché de Noël So Nadal : Ateliers", source: T, time: "" });
  non({ title: "Forever" }, { title: "Forever", source: T, time: "" });
  non({ title: "Lou Rugby / Racing 92", place: stade }, { title: "Lou Rugby / Newcastle Red Bulls", place: stade, source: T });
  non({ title: "Celtic Legends", time: "15:00" }, { title: "Celtic Legends - 25th Anniversary", source: T });
  const un = (a, b) => retirerDoublons([S(a), S(b)], { rememberOldId() {} }).items;
  assert.deepStrictEqual(un({ title: "Panique au Ministère", photo: "p.jpg", link: "https://exemple.fr" }, { title: "Panique au Ministere 2", source: T }).map((e) => e.title), ["Panique au Ministere 2"]);
  // le montant annoncé par la fiche retirée n'est pas perdu, « Gratuit » n'est jamais recopié
  const px = (price) => un({ title: "Celtic Legends - 25th Anniversary", photo: "p.jpg", link: "https://exemple.fr" }, { title: "Celtic Legends", source: T, price })[0];
  assert.strictEqual(px("Tarif : 35,00 €").price, "Tarif : 35,00 €"); assert.strictEqual(px("Tarif : 35,00 €").priceSource, T); assert.strictEqual(px("Gratuit").price, "Voir sur place");
  const ch = retirerDoublons([S({ title: "Celtic Legends - 25th Anniversary", photo: "p.jpg", link: "https://exemple.fr" }), S({ title: "Celtic Legends", source: T })], { rememberOldId() {}, prixDe: (p) => p.title === "Celtic Legends" ? { price: "Tarif : 41,00 €", source: "openagenda" } : null }).items;
  assert.strictEqual(ch[0].price, "Tarif : 41,00 €"); assert.strictEqual(ch[0].priceSource, "openagenda");
  // trois fiches de la même sortie, dont une sans heure : il en reste une, avec l'heure
  const l = retirerDoublons([S({ title: "Clubism Fakear" }), S({ title: "Clubism Fakear", source: T, time: "" }), S({ title: "Clubism Fakear", source: "shotgun" })], { rememberOldId() {} }).items;
  assert.strictEqual(l.length, 1); assert.ok(l[0].time);
});
test("fusion : ancien identifiant gardé, Zénith de Paris rangé à Paris", () => {
  const ids = [], a = S({ id: "a", title: "Acid Arab", city: "bobigny", place: "Zénith Paris La Villette, 211 av Jean Jaurès, 75019 Paris", photo: "p.jpg" }), b = S({ id: "b", title: "Acid Arab - Zénith Paris", city: "paris", place: "Zénith Paris La Villette, 75019 Paris" });
  const r = retirerDoublons([a, b], { rememberOldId: (k, g) => ids.push(k.id + "<" + g.id) }).items;
  assert.strictEqual(r.length, 1); assert.strictEqual(r[0].city, "paris"); assert.deepStrictEqual(ids, ["a<b"]);
});
test("fiche de plusieurs jours : aucune date perdue", () => {
  const f = (a, b) => retirerDoublons([a, b], { rememberOldId() {} }).items;
  const long = { dateDebut: "2026-12-29", dateFin: "2027-01-02" }, t = "Bertrand Belin", tt = "Bertrand Belin, Tournée";
  // la fiche d'un seul jour est mieux notée (photo, lien), mais c'est l'autre qui montre toutes les dates
  let l = f(S({ id: "un", title: tt, photo: "p.jpg", link: "https://exemple.fr" }), S(Object.assign({ id: "tous", title: t }, long)));
  assert.deepStrictEqual(l.map((e) => e.id), ["tous"]); assert.strictEqual(l[0].photo, "p.jpg");
  // chacune a des jours que l'autre n'a pas : on garde les deux
  l = f(S({ title: tt, dateDebut: "2026-12-29", dateFin: "2027-01-02", jours: [2, 3] }), S({ title: t, dateDebut: "2026-12-29", dateFin: "2027-01-02", jours: [2, 5] }));
  assert.strictEqual(l.length, 2);
});
test("rubriques", () => {
  const c = (o) => { const l = [S(o), S({ source: "ticketmaster", title: "Ultra Vomit", category: "Musique" })]; corrigerCategories(l); return l[0].category; };
  assert.strictEqual(c({ title: "Ldlc Asvel - Saison 2026/2027" }), "Sport"); assert.strictEqual(c({ title: "Msb Vs. Nancy - Betclic Élite", category: "Divers", place: "Antarès" }), "Sport");
  assert.strictEqual(c({ title: "Match d'improvisation - Lipaix vs Toulouse", place: "Gymnase" }), "Spectacles"); assert.strictEqual(c({ title: "Ados Vs Parents", place: "Stade" }), "Spectacles");
  assert.strictEqual(c({ title: "Rando pique-nique — Autour de Laugnac", category: "Marché" }), "Sport"); assert.strictEqual(c({ title: "Apéro des randonneurs — Agen", category: "Marché" }), "Divers");
  assert.strictEqual(c({ title: "Marché de Noël", category: "Marché" }), "Marché"); assert.strictEqual(c({ title: "Marche de Noël des producteurs", category: "Marché" }), "Marché");
  assert.strictEqual(c({ title: "Ultra Vomit - Tournée" }), "Musique"); assert.strictEqual(c({ title: "Visite Regard sur l'Art contemporain", category: "Famille" }), "Expo");
});
test("tri automatique : marche à pied et marché, conte et contemporain", () => {
  const r = (title) => reclassify({ category: "Festival", source: "datatourisme", title });
  assert.strictEqual(r("Marche nocturne - La Tronvilloise"), "Sport"); assert.strictEqual(r("Marché nocturne"), "Marché"); assert.strictEqual(r("MARCHE DE NOEL"), "Marché"); assert.strictEqual(r("Marche de Noël"), "Marché");
  assert.strictEqual(r("L'heure du conte"), "Famille"); assert.strictEqual(r("Contes d'hiver"), "Famille"); assert.notStrictEqual(r("Salon d'art contemporain"), "Famille");
});
console.log(n + " tests réussis");
