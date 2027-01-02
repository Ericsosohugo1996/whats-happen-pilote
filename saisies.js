// saisies.js — les sorties saisies à la main (SEED_EVENTS de app.js) ont aussi leur place dans les pages lues par Google (2 janv. 2027).
// Avant : ces pages ne lisaient que les données des robots. Cayenne y affichait « Aucune sortie annoncée » alors que le site en montrait 38.
// Une saisie déjà trouvée par un robot (même règle que le site : dedupe.js) n'est pas ajoutée : la page du robot garde son adresse.
// Les données des robots sont seulement lues. Utilisé par city-pages.js et partage-pages.js (lecteur). Testé par tests/saisies.test.js
// Pour annuler : faire rendre « liste » tel quel par ajouter().
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const { nextOpening } = require("./recurrence.js");
// rubriques du site (« Concerts », « Spectacles ») : les saisies en emploient de plus fines
const RUBRIQUE = { "Théâtre": "Spectacles", "Humour": "Spectacles", "Danse": "Spectacles", "Spectacle": "Spectacles", "Spectacle jeune public": "Spectacles", "Musique classique": "Musique" };
let parVille = null, regle = null;

function lireSaisies() {
  const src = fs.readFileSync(path.join(__dirname, "app.js"), "utf8"), debut = "const SEED_EVENTS = [", a = src.indexOf(debut), b = src.indexOf("\n];", a);
  if (a < 0 || b < 0) throw new Error("SEED_EVENTS introuvable");
  return vm.runInNewContext("(" + src.slice(a + debut.length - 1, b + 2) + ")", {});
}
// dedupe.js sans modification, dans un bac à sable neuf ; rend le nombre de sorties gardées
function gardees(saisies, robots) {
  regle = regle || new vm.Script(fs.readFileSync(path.join(__dirname, "dedupe.js"), "utf8"), { filename: "dedupe.js" });
  const ctx = { console: { log() {}, warn() {}, error() {} }, __s: saisies, __l: saisies.concat(robots).map((e) => e) }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext("const SEED_EVENTS = __s; var allEvents = function () { return __l; };", ctx); regle.runInContext(ctx);
  return vm.runInContext("allEvents()", ctx).length;
}
// date du jour : une sortie sur plusieurs jours est à sa prochaine ouverture, comme dans app.js
function de(ville, aujourdhui) {
  if (!parVille) { parVille = new Map(); try { for (const e of lireSaisies()) { if (!parVille.has(e.city)) parVille.set(e.city, []); parVille.get(e.city).push(e); } } catch (e) { console.log("sorties saisies à la main : illisibles, ignorées :", e.message); } }
  return (parVille.get(ville) || []).map((e) => { const d = e.dateFin ? nextOpening(e, aujourdhui) : e.date; return Object.assign({}, e, { date: d || e.date, category: RUBRIQUE[e.category] || e.category, saisie: true }); }).filter((e) => e.id && e.title && e.date >= aujourdhui && !e.isPlace);
}
const memo = new Map();
function ajouter(ville, liste, aujourdhui) {
  const robots = Array.isArray(liste) ? liste : [], cle = ville + "|" + aujourdhui + "|" + robots.length;
  if (!memo.has(cle)) memo.set(cle, de(ville, aujourdhui).filter((s) => {
    const memes = robots.filter((r) => r && r.date === s.date && !r.isPlace && r.id).map((r) => Object.assign({}, r));   // copies : dedupe.js peut compléter un prix
    return !memes.length || gardees([Object.assign({}, s)], memes) > gardees([], memes);
  }));
  const neuves = memo.get(cle); return neuves.length ? robots.concat(neuves.map((e) => Object.assign({}, e))) : liste;
}
module.exports = { ajouter, de };
