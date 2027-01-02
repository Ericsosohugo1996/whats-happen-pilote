// Tests de salles.js — aucun accès réseau.  Lancer :  node tests/salles.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), S = require("../salles.js");
for (const [place, nom] of [["Rue Suzanne Bacarisse Zenith de Pau, Pau", "Zénith de Pau"], ["7 rue des Augustins La Luna Negra", "La Luna Negra"], ["23 Avenue du Maréchal Foch Gare du Midi", "Gare du Midi"], ["Le Cepac Silo 35 Quai du Lazaret", "Le Cepac Silo"],
  ["La Scène Rue Saint-Pierre le Vif", "La Scène"], ["Opéra de Vichy place Aletti", "Opéra de Vichy"], ["La Laiterie - Grande Salle", "La Laiterie"], ["Café de la Place", "Café de la Place"], ["1 Square du Théâtre Comédie de Caen – Théâtre d’Hérouville", "Comédie de Caen – Théâtre d’Hérouville"], ["comedie de Rennes", "Comédie de Rennes"], ["6MIC", "6MIC"], ["Grand Theatre 3T", "Grand Théâtre 3T"]]) assert.strictEqual(S.nom(place), nom, place);
for (const place of ["9 Rue Clémence Isaure", "Place du Théâtre", "Rue de l'École de Médecine", "6 route d’Ingersheim", "3", "Salle des fêtes", "Cinéma La Lanterne", "Médiathèque centre-ville", "Église Saint-Ephrem", "20 Grande Rue", "", "Stade Robert-Diochon"]) assert.strictEqual(S.nom(place), "", place);
const memes = (a, b, c) => S.memes(S.mots(a, c), S.mots(b, c));
assert.ok(memes("Zénith de Caen", "Zénith de Caen - Normandie", "Caen") && memes("Le Liberte - Rennes", "Le Liberté", "Rennes") && memes("La Passerelle", "Centre Culturel La Passerelle", "Orléans"));
assert.ok(!memes("Le Rouge", "La Machine du Moulin Rouge", "Paris") && !memes("Théâtre Montparnasse", "La Gaîté-Montparnasse", "Paris") && !memes("Comédie de Paris", "La Grande Comédie", "Paris") && !memes("Théâtre Graslin", "Théâtre de Poche Graslin", "Nantes"));
assert.ok(!memes("Palais des Glaces", "Petit Palais des Glaces", "Paris") && !memes("Théâtre de Paris", "Théâtre Mogador", "Paris") && !memes("Comédie de Toulouse", "Comédie de la Roseraie", "Toulouse"));
const d = (a, ta, b, tb, hors) => S.double({ date: "2027-02-12", title: a, time: ta }, { date: "2027-02-12", title: b, time: tb }, new Set(hors || ["toulouse", "bikini"]));
assert.ok(d("NTO", "19:30", "NTO ( nouveau live) - Toulouse !", "19:30") && d("Adèle Castillon", "19:30", "Adele Castillon - Toulouse", "20:00"));
assert.ok(!d("Concert - Le Bikini", "20:00", "Zaoui - Le Bikini", "20:00") && !d("Le Lac des cygnes", "15:00", "Le Lac des cygnes", "20:00"));

// pages écrites dans un dossier d'essai
const km = (a, b, c, e) => Math.hypot(a - c, b - e) * 100, ici = process.cwd(), T = fs.mkdtempSync(path.join(os.tmpdir(), "salles-")); process.chdir(T);
const fr = (x) => String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const o = { shell: (x) => "<meta charset=\"utf-8\"><title>" + x.title + "</title>" + x.body + "\n<footer>", esc: String, itemsHtml: (l) => l.map((e) => "<li>" + e.title).join(""), regrouper: (l) => l.map((e) => Object.assign({}, e, { __n: 1, __fin: e.date })), parMois: (l) => [{ titre: "Février 2027", l, reste: 0 }], rubriques: () => ["concerts"], joinFr: (l) => l.join(" et "), shortDate: (x) => x,
  slugify: (x) => fr(x).replace(/ /g, "-"), ldList: () => null, today: "2027-02-01", km, coords: { toulouse: [43.6, 1.44] }, cities: { toulouse: "Toulouse" }, habitants: (n) => (n === "Toulouse" ? 5e5 : 1e4), SITE: "https://whazup.fr", OUT: "sorties", ordre: (l) => l.slice().sort((a, b) => a.date.localeCompare(b.date)), nameKey: fr, communes: new Map([["luz", []]]), commune: () => ["Ramonville", "31"] };
const ev = (i, place, plus) => Object.assign({ id: place + i, title: "Artiste" + i, date: "2027-02-" + String(10 + i), time: "20:00", place, city: "toulouse", category: "Musique", lat: 43.55, lng: 1.47 }, plus);
const dix = (place, plus) => Array.from({ length: 10 }, (_, i) => ev(i, place, plus)), villes = { toulouse: "/sorties/toulouse/" };
const lit = (k) => fs.readFileSync("sorties/salle/" + k + "/index.html", "utf8");
let r = S.pages({ sorties: dix("Le Bikini").concat(dix("Luz", { lat: 42 }), dix("Salle A", { category: "Divers", lat: 41 }), dix("Le Lac", { lat: 40 }).slice(0, 7)), connus: {}, villes, o });
assert.deepStrictEqual(r.liste.map((s) => s.slug), ["ramonville-le-bikini"]);   // une commune, des ateliers, moins de 8 rendez-vous : pas de page
assert.ok(/Le Bikini, près de Toulouse : programme, 10 rendez-vous à venir/.test(lit("ramonville-le-bikini")) && /pas forcément complète/.test(lit("ramonville-le-bikini")) && r.urls.length === 2);
// le nom change un peu et il reste 2 dates : même adresse, hors de Google ; plus aucune date : l'adresse reste ouverte
r = S.pages({ sorties: dix("Bikini - Toulouse").slice(0, 2), connus: S.lire("sorties"), villes, o }); assert.ok(r.liste[0].slug === "ramonville-le-bikini" && !r.urls.length && /noindex/.test(lit("ramonville-le-bikini")));
r = S.pages({ sorties: [], connus: S.lire("sorties"), villes, o }); assert.ok(/noindex/.test(lit("ramonville-le-bikini")) && /Aucun rendez-vous/.test(lit("ramonville-le-bikini")) && S.lire("sorties")["ramonville-le-bikini"]);
// la page de la ville mène à ses salles
fs.mkdirSync("sorties/toulouse"); fs.writeFileSync("sorties/toulouse/index.html", "<main>x\n<footer>y");
assert.strictEqual(S.relier({ parVille: { toulouse: [{ nom: "Le Bikini", href: "/sorties/salle/b/", n: 9 }] }, villes, cities: o.cities, esc: String, OUT: "sorties" }), 1);
assert.ok(/salles à Toulouse[^]*salle\/b\/[^]*<footer>y$/.test(fs.readFileSync("sorties/toulouse/index.html", "utf8")));
// la fiche d'une sortie mène au programme de sa salle, sous le lieu ; jamais si deux salles se la disputent
fs.mkdirSync("sorties/evenement"); for (const x of ["a", "b"]) fs.writeFileSync("sorties/evenement/" + x + ".html", "<h2>Où\u00a0?</h2>\n<p><b>Le Bikini</b></p>\n<h2>Tarif</h2>\n<p>10 €</p>");
const salle = (slug, ids, google = true) => ({ nom: "Le Bikini", slug, ids, google, l: dix("x") });
assert.strictEqual(S.relierFiches({ liste: [salle("s1", [1, 2, 3]), salle("s2", [4]), salle("s3", [5], false)], adresse: (id) => ({ 1: "/sorties/evenement/a", 2: "/sorties/evenement/a", 3: "/sorties/evenement/b", 4: "/sorties/evenement/b", 5: "/sorties/evenement/c" })[id], esc: String, OUT: "sorties" }), 1);
assert.ok(/<b>Le Bikini<\/b><br><a href="\/sorties\/salle\/s1\/">Le Bikini : 10 rendez-vous à venir<\/a><\/p>\n<h2>Tarif/.test(fs.readFileSync("sorties/evenement/a.html", "utf8")) && !/salle/.test(fs.readFileSync("sorties/evenement/b.html", "utf8")));
process.chdir(ici); fs.rmSync(T, { recursive: true });
console.log("salles : OK");
