// Jours écrits seulement dans le texte : un marché du mardi n'est plus annoncé tous les jours ; au moindre doute, rien ne change
const assert = require("assert"), { lire, regulier, completer } = require("../jours-texte.js");
const t = (n, f) => { try { f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
const eq = (texte, jours, h, titre) => assert.deepStrictEqual(lire(texte, titre), jours && { jours, horaires: h ? (h[1] ? { debut: h[0], fin: h[1] } : { debut: h[0] }) : null }, texte);
t("cours et ateliers : seulement les jours nommés dans le texte", () => {
  const r = (x, titre) => (regulier(x, titre) || {}).jours;
  assert.deepStrictEqual(r("Cours hebdomadaires le mardi.", "Atelier Feldenkrais"), [2]);
  assert.deepStrictEqual(r("MERCREDIS : enfants de 14h30 à 15h45 JEUDIS : adultes de 20h à 22h", "Ateliers de théâtre"), [3, 4]);
  assert.deepStrictEqual(r("Les mercredis, jeudis et vendredis : l'après-midi. Durant le week-end : toute la journée", "Les Ateliers Palavasiens"), [0, 3, 4, 5, 6]);
  assert.strictEqual(r("Reprise de l'atelier à partir du lundi 7 septembre 2026.", "Atelier Art-Cad'"), undefined);
  assert.strictEqual(r("Bimensuels les samedis au Domaine", "Ateliers artistiques"), undefined);
  assert.strictEqual(r("Un dimanche après-midi par mois", "Atelier jeux"), undefined);
  assert.strictEqual(r("Inscriptions le lundi matin", "Cours de danse"), undefined);
  assert.strictEqual(r("Deux sessions, les lundi et mercredi, ou mardi et jeudi", "Atelier modelage"), undefined);
  assert.strictEqual(r("Tous les mardis, la troupe joue", "Le Malade imaginaire"), undefined);
});
t("jours et une plage", () => {
  eq("Tous les mercredis de 8h à 13h sur la place de l'Eglise.", [3], ["08:00", "13:00"]);
  eq("Les mardis et vendredis de 8 h 00 à 13 h 00", [2, 5], ["08:00", "13:00"]);
  eq("Exposition à découvrir du mercredi au dimanche de 15h à 19h", [0, 3, 4, 5, 6], ["15:00", "19:00"]);
  eq("À découvrir tous les jours de 7h à 21h !", [0, 1, 2, 3, 4, 5, 6], ["07:00", "21:00"]);
  eq("Rejoignez-nous chaque lundi et jeudi. Jour et horaires : Lundi : 12h00-13h30 Jeudi : 12h00-13h30", [1, 4], ["12:00", "13:30"]);
});
t("pause ou heures différentes : les jours seulement", () => {
  eq("Ouverte le mercredi et le samedi, de 10h à 12h et de 14h à 17h.", [3, 6]);
  eq("Le samedi de 10h à 12h et le mercredi de 14h à 17h00", [3, 6]);
});
t("jours sans plage", () => {
  eq("Marché tous les vendredis sur la place du village.", [5]);
  eq("Tous les dimanches, dès 7h30.", [0], ["07:30"]);
  eq("Ouvert du mercredi au dimanche", [0, 3, 4, 5, 6]);
});
t("« le mardi matin » : le jour, pas l'heure", () => { eq("Tous les mardis matins, place de l'église", [2]); eq("Le mardi de 9h à 12h, rendez-vous le matin", [2]); });
t("au moindre doute, rien", () => {
  for (const x of ["", "Marché gourmand", "Le samedi 9 janvier de 10h à 18h", "Tous les jours sauf le mardi de 10h à 18h", "Le mardi de 10h à 12h. Pendant les vacances, tous les jours de 10h à 18h",
    "Du 24 août au 19 septembre : le mardi de 17h à 19h", "Le premier samedi du mois de 10h à 12h", "Un samedi sur deux de 10h à 12h", "Ouvert les jeudis, deux fois par mois", "Bimensuels les samedis de 10h à 12h", "Le mardi de 10h à 12h, et aussi le jeudi",
    "Pourtant, chaque samedi depuis deux mois, je les retrouve dans la rue.", "Marché le mardi de 8h à 12h, et le vendredi soir"]) assert.strictEqual(lire(x, ""), null, x);
});
t("l'atelier ou la billetterie d'une exposition ne sont pas ses jours", () => {
  eq("Ateliers pour enfants le mercredi de 14h à 16h", null, null, "Exposition Monet"); eq("Ateliers pour enfants le mercredi de 14h à 16h", [3], ["14:00", "16:00"], "Atelier terre");
  eq("Nouveauté, un temps -fort musical sera organisé tous les dimanches.", null, null, "Noël à Pau");
  eq("Billetterie ouverte le mardi de 14h à 16h", null, null, "Le Cid");
});
t("fiche : seulement plusieurs jours, sans jours connus ; une heure connue n'est jamais changée", () => {
  const f = (x) => { const e = { title: "Marché", date: "2026-12-28", dateDebut: "2026-12-01", dateFin: "2027-12-01", description: "Tous les mardis de 8h à 13h", ...x }; completer([e]); return e; };
  let e = f({}); assert.deepStrictEqual([e.jours, e.time, e.horaires.fin, e.date], [[2], "08:00", "13:00", "2026-12-01"]);
  e = f({ time: "09:00" }); assert.deepStrictEqual([e.jours, e.time, e.horaires], [[2], "09:00", undefined]);
  e = f({ jours: [5] }); assert.deepStrictEqual([e.jours, e.time], [[5], undefined]);
  e = f({ dateFin: "2026-12-02" }); assert.strictEqual(e.jours, undefined);
  e = f({ periodes: [["2026-12-01", "2026-12-01"], ["2026-12-09", "2026-12-09"]] }); assert.strictEqual(e.jours, undefined);
  e = f({ isPlace: true }); assert.strictEqual(e.jours, undefined);
});
