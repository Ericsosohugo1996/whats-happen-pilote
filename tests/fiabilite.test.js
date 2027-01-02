// Lancer :  node tests/fiabilite.test.js
"use strict";
const assert = require("assert"), REC = require("../recurrence.js");
const { fiabiliser } = require("../fiabilite.js");
const fq = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const ids = []; const rememberOldId = (k, g) => ids.push(k.id + "<" + g.id);
let i = 0; const ev = (o) => Object.assign({ id: "e" + ++i, city: "paris", source: "openagenda", category: "Divers", scene: "festif", title: "X", date: "2026-12-26", time: "20:00", lat: 48.85, lng: 2.35 }, o);
const passe = (...l) => fiabiliser(l.map(ev), { fq, rememberOldId }).items;
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };
const h = (o) => { const e = passe(o)[0]; return e.date + " " + e.time; };
test("outre-mer : heure du lieu", () => {
  assert.strictEqual(h({ source: "shotgun", city: "fortdefrance", date: "2027-01-01", time: "03:00" }), "2026-12-31 22:00");
  assert.strictEqual(h({ source: "shotgun", city: "basseterre", date: "2027-01-01", time: "00:00" }), "2026-12-31 19:00");
  assert.strictEqual(h({ source: "shotgun", city: "stdenisreunion", date: "2026-12-22", time: "22:30" }), "2026-12-23 01:30");
  assert.strictEqual(h({ city: "fortdefrance", date: "2027-07-10", time: "02:00" }), "2027-07-09 20:00"); // heure d'été à Paris
});
test("pas de conversion : métropole, Ticketmaster, fiche déjà à l'heure du lieu, heure inconnue", () => {
  assert.strictEqual(h({ source: "shotgun" }), "2026-12-26 20:00"); assert.strictEqual(h({ source: "ticketmaster", city: "fortdefrance" }), "2026-12-26 20:00");
  const e = passe({ city: "fortdefrance", heureLocale: true })[0]; assert.strictEqual(e.time, "20:00"); assert(!("heureLocale" in e));
  assert.strictEqual(h({ city: "fortdefrance", time: "" }), "2026-12-26 ");
});
test("pas une sortie : retiré", () => { for (const title of ["Test VIT Régine", "Don du sang", "Le Grand Noël à Caen | Don du sang", "Permanence juridique avec l'association", "Conférence en ligne - Astronomie", "Test Fma Jb", "Groupe de parole", "Navettes - New Year 2027", "Abonnement 3 Spectacles", "Parking - PULSE"]) assert.strictEqual(passe({ title }).length, 0, title); });
test("articles, calendriers et salles : retirés ; les vrais programmes et les longues expos restent", () => {
  for (const title of ["Que faire à Paris quand on aime le vélo", "Où faire du football gratuitement à Paris ?", "Paris Basketball : le calendrier des matchs", "Paris Saint-Germain - Le calendrier 2026-2027 des matchs à domicile", "Marchés de Noël 2026 : le calendrier complet", "Festival d'Automne 2026 : tout le programme", "Toutes les expositions gratuites de la Ville", "Calendrier vacances de Noël ALSH Ahun", "Calendrier des Messes"]) assert.strictEqual(passe({ title }).length, 0, title);
  for (const title of ["Calendrier de l’Avent", "Programme du 28/12 au Village de Noël", "Programme du cinéma Pax", "Quand on parle du loup", "Où sont passés les lutins ?", "Messe de Minuit", "Agenda de nos bals costumés pour l'année 2027"]) assert.strictEqual(passe({ title }).length, 1, title);
  const long = (dateDebut, dateFin, category) => passe({ title: "Le Colisée", dateDebut, dateFin, category: category || "Divers" }).length;
  assert.strictEqual(long("2020-06-15", "2030-06-15"), 0); assert.strictEqual(long("2026-12-18", "2202-12-18"), 0);
  assert.strictEqual(long("2022-01-01", "2030-12-31"), 1); assert.strictEqual(long("2026-06-15", "2027-06-15"), 1); assert.strictEqual(long("2020-01-01", "2030-01-01", "Marché"), 1);
});
test("vraies sorties proches : gardées", () => { for (const title of ["Permanence « oiseaux hivernants » au lac Kir", "Gustave Parking - De Mieux en Mieux", "Inrocks Superb Club — Montevideo vs. Paul Parking", "SPACE CASTLE 2 (navettes toute la nuit)", "Le Don Juan", "Bons baisers du sang", "Déjouer les arnaques en ligne", "Rsko - Nouvelle Date !", "Contest", "Test Match France - Irlande"]) assert.strictEqual(passe({ title }).length, 1, title); });
test("classes, collectes, démarches, sorties annulées : retiré ; les voisins restent", () => {
  for (const title of ["L'hôtel de ville (scolaires)", "Chasse au trésor pour les scolaires", "Collecte de sang à Saint-Dizier", "Mercredi du maire", "Aide numérique", "Réunion de lancement du Budget participatif 2027", "[ANNULÉ] Concert de Vianney", "Loto - annulé"]) assert.strictEqual(passe({ title }).length, 0, title);
  for (const title of ["Stage en Anglais pendant les vacances scolaires", "Cérémonie des vœux du Maire", "Réunion d'urgence", "Conseils aux spectateurs", "[Reporté] Le Lac des Cygnes", "Au secours, le Père Noël a besoin d’aide !", "Exposition des travaux des écoles", "Grande collecte photographique", "L'année annulée"]) assert.strictEqual(passe({ title }).length, 1, title);
});
test("« Package » : retiré seulement si le concert est là", () => {
  assert.strictEqual(passe({ title: "Package Vip Adela" }).length, 1); assert.strictEqual(passe({ title: "Package Vip Adela" }, { title: "Adela", time: "19:30" }).length, 1);
  assert.strictEqual(passe({ title: "Package Vip Adela" }, { title: "Adela", date: "2026-12-27" }).length, 2);
});
test("billets datés : une seule carte avec toutes les dates", () => {
  const r = passe({ title: "Disneyland Paris 1 Jour - 2 Parcs Daté", date: "2026-12-24" }, { title: "Disneyland Paris - Billet Daté 3 Jours / 2 Parcs", date: "2026-12-23" }, { title: "Disneyland Paris 1 Jour - 1 Parc Daté", date: "2026-12-28" });
  assert.strictEqual(r.length, 1); assert.strictEqual(r[0].title, "Disneyland Paris");
  assert(REC.isOpenOn(r[0], "2026-12-24") && REC.isOpenOn(r[0], "2026-12-28") && !REC.isOpenOn(r[0], "2026-12-26")); assert.strictEqual(ids.length >= 2, true);
});
test("ateliers et cours : « Autres sorties » ; bals, concerts et soirées inchangés", () => {
  const c = (title, category) => passe({ title, category })[0].category;
  assert.strictEqual(c("Stage de danse du Haut Léon", "Spectacles"), "Divers"); assert.strictEqual(c("Cours de culture musicale", "Musique"), "Divers");
  for (const t of ["Atelier et bal trad", "Bal folk et stage", "Cours de salsa + soirée", "Répétition publique : Ballet Preljocaj", "Les ateliers du diable"]) assert.strictEqual(c(t, "Soirée"), "Soirée", t);
});
test("parc : la fiche normale qui couvre les mêmes dates suffit, sinon la carte reste", () => {
  const p = { title: "L'Odyssee Lumineuse - Billet Date", date: "2026-12-27" }, f = (dateFin) => ({ title: "L'Odyssée Lumineuse au Parc floral", dateDebut: "2026-12-20", dateFin, dateEnd: dateFin });
  assert.strictEqual(passe(p, f("2027-01-10")).length, 1); assert.strictEqual(passe(p, f("2026-12-26")).length, 2);
});
test("atelier pour enfants : Famille ; date de fin d'outre-mer jamais avant le début", () => {
  assert.strictEqual(passe({ title: "Atelier musical parent/enfant", category: "Musique" })[0].category, "Famille");
  const e = passe({ source: "shotgun", city: "stdenisreunion", time: "22:30", dateFin: "2026-12-26" })[0]; assert(e.dateFin >= e.date);
});
test("soirée qui passe minuit : pas de deuxième fiche le lendemain", () => {
  const a = { id: "oa-1-2026-12-31", title: "Réveillon", date: "2026-12-31", time: "20:00" }, b = { id: "oa-1-2026-12-31-hx", title: "Réveillon", date: "2027-01-01", time: "" };
  ids.length = 0; assert.deepStrictEqual(passe(a, b).map((e) => e.id), ["oa-1-2026-12-31"]); assert.deepStrictEqual(ids, ["oa-1-2026-12-31<oa-1-2026-12-31-hx"]);
  assert.strictEqual(passe(b).length, 0, "le 1er janvier, sans la fiche de la veille"); assert.strictEqual(passe({ ...b, title: "Marché" }).length, 1);
  // vraies sorties de deux jours : gardées (l'après-midi, avec une heure, ou sur plusieurs jours)
  assert.strictEqual(passe({ ...a, time: "14:00" }, b).length, 2); assert.strictEqual(passe(a, { ...b, time: "10:00" }).length, 2); assert.strictEqual(passe(a, { ...b, dateFin: "2027-01-03" }).length, 2);
});
test("texte qui cite un autre jour : on le dit, sans changer la date ; dans le doute, rien", () => {
  const { autreJour, dateDouteuse } = require("../fiabilite.js"), j = (o) => autreJour(ev(Object.assign({ date: "2027-01-09", time: "23:59" }, o)));
  assert.strictEqual(j({ description: "SAMEDI 26 DÉCEMBRE 2026, hangar DS" }), "samedi 26 décembre 2026");
  assert.strictEqual(j({ date: "2027-01-23", time: "14:00", description: "Nage à Hermanville le dimanche 24 janvier 2027." }), "dimanche 24 janvier 2027");
  // notre jour est cité, faute de frappe du jour, nuit après minuit, autre sujet, trop loin, plusieurs jours
  assert.strictEqual(j({ description: "Samedi 26 décembre et 9 janvier" }), ""); assert.strictEqual(j({ description: "Samedi 16 décembre 2026" }), "");
  assert.strictEqual(j({ date: "2027-01-16", time: "00:30", description: "Vendredi 15 janvier" }), ""); assert.strictEqual(j({ description: "Ouverture de la billetterie ce lundi 21 décembre" }), "");
  assert.strictEqual(j({ description: "Une rencontre aura lieu le samedi 21 novembre" }), ""); assert.strictEqual(j({ description: "Le samedi 19 septembre 2026" }), "");
  assert.strictEqual(j({ dateFin: "2027-02-01", description: "Samedi 26 décembre 2026" }), "");
  const e = passe({ date: "2027-01-09", time: "14:00", description: "Atelier couture. Samedi 12 décembre de 14h à 17h." })[0];
  assert.strictEqual(e.date, "2027-01-09"); assert.ok(e.description.startsWith("Date à vérifier : le texte de l'organisateur parle du samedi 12 décembre 2026.")); assert.ok(!dateDouteuse(e), "dit une seule fois");
  assert.ok(/\^\(Date à vérifier : \|/.test(require("fs").readFileSync(require("path").join(__dirname, "../idea.js"), "utf8")), "Surprends-moi ne la propose pas");
});
test("lieux « À voir » : ni gîtes, ni appart-hôtels, ni salles à louer ; les vrais lieux restent", () => {
  const fq = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const garde = (t) => require("../fiabilite.js").sansHebergements([{ title: t }], fq).length === 1;
  for (const t of ["Appart' City Confort Lyon Gerland", "Gîte du Château", "Chambres d'Hôtes le Moulin Neuf", "Chambre d'hôte du château de Belcastel", "Meublé de tourisme > Fort de Vauville", "Location de salles Château d'Effiat", "Château de Logne - studio 3"]) assert(!garde(t), t);
  for (const t of ["Comédie-Française - Studio-Théâtre", "Château de Chanteloup et ses gîtes", "Hôtel de Caumont", "Résidence préfectorale", "Vestiges du Temple de mercure à Orcines", "Location de kayaks au moulin de Vilaine", "Musée Paul Ricard", "Château de Miromesnil", "Appartement témoin Perret"]) assert(garde(t), t);
});
console.log(n + " tests réussis");
test("fin de nuit coupée à minuit, la veille au soir vendue par une autre billetterie : une seule fiche", () => {
  const lieu = { city: "nantes", lat: 47.2, lng: -1.573 };
  const a = { ...lieu, id: "tm-1", title: "Nantes Rave Techno W Anetha", date: "2027-01-22", time: "23:55" };
  const b = { ...lieu, id: "oa-2-2027-01-22-hx", title: "Nantes Rave Techno w/ Anetha & more", date: "2027-01-23", time: "" };
  assert.deepStrictEqual(passe(a, b).map((e) => e.id), ["tm-1"]);
  assert.strictEqual(passe({ ...a, lat: 47.3 }, b).length, 2);   // autre lieu : deux sorties
  assert.strictEqual(passe({ ...a, title: "Nuit du disco à Nantes" }, b).length, 2);
});

test("année mal écrite dans le texte : corrigée seulement si le jour de la semaine le prouve", () => {
  const { anneeFautive } = require("../fiabilite.js"), f = (description, date, dateFin) => { const e = { description, date, dateFin }; anneeFautive(e); return e.description; };
  assert.strictEqual(f("Le vendredi 22 janvier 2026 au Louroux", "2027-01-22"), "Le vendredi 22 janvier 2027 au Louroux");
  assert.strictEqual(f("les samedi 9 et dimanche 10 janvier 2026", "2027-01-09", "2027-01-10"), "les samedi 9 et dimanche 10 janvier 2027");
  for (const t of ["le samedi 24 janvier 2026", "le vendredi 15 janvier 2026", "le dimanche 24 janvier 2027"]) assert.strictEqual(f(t, "2027-01-24"), t);   // vrai texte de 2026, autre jour, déjà juste
});
test("« Rando-resto » publiées en série par une application : retirées ; les vraies randonnées restent", () => {
  const link = "https://openagenda.com/randodate/events/x";
  assert.strictEqual(passe({ title: "Rando-resto — Marmande", link }).length, 0);
  assert.strictEqual(passe({ title: "Rando-galette des rois", link }).length, 1);
  assert.strictEqual(passe({ title: "Rando-resto — Marmande", link: "https://openagenda.com/club-de-marche/events/x" }).length, 1);
});
test("l'organisateur écrit que le public n'entre pas : retiré ; adhérents, tarif scolaire et public réservé restent", () => {
  for (const price of ["Scolaires", "Représentation scolaire", "Scolaires (24) pour CE2 et cycles 3 (CM1-CM2)", "Séance réservée aux élèves et parents", "Visitorat strictement professionnel", "Sur réservation - Représentations scolaires", "Réservé aux résidents du foyer", "Invitation pour les professionnels"]) assert.strictEqual(passe({ price }).length, 0, price);
  assert.strictEqual(passe({ price: "Tarif scolaire 5,50€", description: "Représentation scolaire - Danse" }).length, 0);
  for (const price of ["Sur inscription; réservé aux adhérents", "Plein 22 €, groupes scolaires 5 €", "Public réservé", "Gratuit", "Sur réservation"]) assert.strictEqual(passe({ price, description: "Concert" }).length, 1, price);
});
