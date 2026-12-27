// Recherche : budget, pluie, et remplacement proche quand rien ne correspond (nouveau/recherche.js). Lancer : node tests/recherche-phrases.test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm");
const L = [
  { id: "a", title: "Concert de Noël", category: "Musique", price: "8 €", date: "2026-12-26", time: "20:00", place: "Salle A" },
  { id: "b", title: "Récital", category: "Musique", price: "5 à 30 €", date: "2026-12-26", time: "18:00", place: "Salle B" },
  { id: "c", title: "Grand concert", category: "Musique", price: "45 €", date: "2026-12-26", time: "20:00", place: "Zénith" },
  { id: "d", title: "Concert surprise", category: "Musique", price: "", date: "2026-12-26", time: "20:00", place: "Salle D" },
  { id: "e", title: "Concert en plein air", category: "Musique", price: "Gratuit", date: "2026-12-26", time: "15:00", place: "Parc" },
  { id: "f", title: "Exposition Matisse", category: "Expo", price: "12,50 €", date: "2026-12-26", time: "10:00", place: "Musée" },
  { id: "g", title: "Lyon / Dijon", category: "Sport", price: "20 €", date: "2026-12-27", time: "20:00", place: "Astroballe" },
  { id: "h", title: "Balade en forêt", category: "Divers", price: "", date: "2026-12-28", time: "09:00", place: "Forêt" },
  { id: "i", title: "Visite guidée des traboules", category: "Divers", price: "", date: "2026-12-28", time: "14:00", place: "Place Bellecour" }];
const ctx = { window: { __wzIsoDay: () => "2026-12-25" }, state: { city: "lyon" }, CITIES: { lyon: { name: "Lyon" } }, allEvents: () => L, eventPriceType: (e) => (/gratuit/i.test(e.price || "") ? "free" : "paid"), WeakMap, Set, Date, console };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(__dirname + "/../nouveau/recherche.js", "utf8"), ctx);
const R = ctx.window.WzRecherche, ids = (q) => { const r = R.lire(q); return L.filter((e) => R.garde(e, r)).map((e) => e.id).join(""); };
// budget : le plus petit prix annoncé ; un prix inconnu n'est jamais supposé bas
for (const q of ["moins de 10 euros", "10 € max", "à moins de 10€", "jusqu'à 10 euros", "budget 10 euros"]) { assert.strictEqual(R.lire(q).max, 10, q); assert.strictEqual(R.lire(q).reste, "", q); assert.strictEqual(R.lire(q).heure, null, q); }
assert.strictEqual(ids("concert moins de 10 euros"), "abe");
assert.strictEqual(R.lire("plus de 20 euros").max, null);
assert.strictEqual(R.lire("concert pas cher ce week-end").max, 15);
assert.ok(R.dire(R.lire("concert pas cher")).includes("15 € ou moins"), "le seuil est écrit");
assert.deepStrictEqual(R.lire("petit budget bon marché").types.length, 0, "« bon marché » n'est pas un marché");
// pluie : en salle seulement
assert.strictEqual(ids("activité quand il pleut"), "abcdf");
assert.strictEqual(R.lire("activité quand il pleut").reste, "");
// un titre, une heure et un âge restent lus comme avant
assert.strictEqual(ids("exposition matisse"), "f"); assert.strictEqual(R.lire("concert à 20h").max, null); assert.strictEqual(R.lire("musée ouvert demain").reste, "musee");
assert.strictEqual(R.lire("porte ouverte").reste, "porte ouverte");
// remplacements : proches de la demande, et la phrase dit la différence
const P = (q) => { const x = R.proches(L, R.lire(q), "Bientôt"); return x && [x.l.map((e) => e.id).join(""), x.dit]; };
assert.deepStrictEqual(P("match de foot"), ["g", "Rien pour « foot ». Bientôt, le même genre :"]);
assert.deepStrictEqual(P("randonnée"), ["h", "Rien d’exact. Bientôt, le même genre :"]);
assert.strictEqual(P("visite guidée du musée romain")[0], "i");
assert.strictEqual(P("expo moins de 5 euros")[0], "f"); assert.ok(/Aucun prix annoncé à 5 € ou moins/.test(P("expo moins de 5 euros")[1]));
assert.strictEqual(P("zzz"), null);
// mots de tous les jours : randonnée = rando = balade, thé dansant, concert classique, « seul », Saint-Valentin
{
  const M = [
    { id: "r", title: "4ème Rando pédestre", category: "Sport", date: "2026-12-27", time: "09:00" },
    { id: "t", title: "Thé dansant", category: "Divers", date: "2026-12-27", time: "14:30" },
    { id: "u", title: "Balade ornithologique", category: "Divers", date: "2026-12-27", time: "10:00" },
    { id: "k", title: "Geryy - Je comprends seul", category: "Musique", date: "2026-12-27", time: "20:00" },
    { id: "q", title: "Quatuor Debussy", category: "Musique", date: "2026-12-27", time: "18:00" },
    { id: "v", title: "Dîner de la Saint-Valentin", category: "Divers", date: "2027-02-13", time: "20:00" },
    { id: "w", title: "Bourse aux jouets", category: "Brocante", date: "2027-02-14", time: "09:00" }];
  const g = (q) => { const r = R.lire(q); return M.filter((e) => R.garde(e, r)).map((e) => e.id).join(""); };
  for (const q of ["randonnée", "rando", "balades"]) assert.strictEqual(g(q), "ru", q);
  assert.strictEqual(g("bal"), "t", "« bal » n'est pas « balade »"); assert.strictEqual(g("après-midi thé dansant"), "t"); assert.strictEqual(R.lire("après-midi thé dansant").reste, "");
  assert.strictEqual(g("concert classique"), "q"); assert.strictEqual(R.lire("danse classique").reste, "danse classique");
  assert.strictEqual(R.lire("sortir seul").reste, ""); assert.strictEqual(g("sortir seul"), "rtukqvw");
  assert.strictEqual(R.lire("saint valentin").p, "range:2027-02-12:2027-02-14"); assert.strictEqual(g("saint valentin"), "v");
  assert.strictEqual(R.lire("demain après-midi").moment, "après-midi"); assert.strictEqual(g("que faire l'après-midi"), "t");
  assert.ok(R.dire(R.lire("thé dansant après-midi")).includes("l’après-midi"));
  assert.ok(/Pas encore de sortie annoncée/.test(R.proches([M[4]], R.lire("saint valentin"), "Un autre jour").dit));
  assert.strictEqual(R.proches([L[8]], R.lire("randonnée"), "Bientôt").dit, "Rien d’exact. Bientôt, des balades et des visites :");
}
console.log("recherche-phrases : tout est bon");
