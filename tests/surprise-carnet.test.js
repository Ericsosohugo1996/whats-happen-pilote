// Tests automatiques du lien entre « Surprends-moi » et le carnet (nouveau/surprise.js) : la question du lendemain et la commune du souvenir.
// Lancer :  node tests/surprise-carnet.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "nouveau", "surprise.js"), "utf8");
const morceau = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, "repère introuvable dans surprise.js : " + a); return src.slice(i, j); };
let proposees = [];
function a(heure) {
  const jour = (n) => new Date(Date.parse("2026-12-27T12:00:00Z") + n * 864e5).toISOString().slice(0, 10), garde = {};
  class D extends Date { constructor(...x) { if (x.length) super(...x); else super(2026, 11, 27, heure, 0); } }
  const ctx = vm.createContext({ Date: D, D: jour, CITIES: { toulouse: { name: "Toulouse", lat: 43.6045, lng: 1.444 } }, haversineKm: (a, b, c, d) => Math.hypot(a - c, (b - d) * 0.72) * 111,
    localStorage: { getItem: (k) => garde[k] || null, setItem: (k, v) => { garde[k] = v; }, removeItem: (k) => { delete garde[k]; } }, window: { WzSelection: { titre: (e) => e.title.replace(/ - 26 Décembre$/, "") } }, mins: (t) => { const m = /^(\d+):(\d+)/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; }, nowM: () => heure * 60, api: () => ({ list: () => proposees, find: (id) => id === "ouvert" ? { fin: "18 h" } : null }), ouvert: (e) => e.fin || "", openFrom: (e) => e.category === "Expo", hh: (t) => t ? t.replace(":", " h ") : "", dayWord: (e) => e.date === jour(0) ? "Aujourd’hui" : "Demain" });
  vm.runInContext(morceau("  function lieu(p)", "\n") + "\n" + morceau("  function titre(ev)", "  function free(ev)") + "\n" + morceau("  var SUIVI = ", "  window.__wzSurpriseSuivi") + "\n" + morceau("  function noterVu(", "  function question(") + "\nvar G = null; function shut() {}\n" + morceau("  function fermer()", "  function click(e)") + "\nthis.t = { noter, pastille, noterVu, aDemander, choisie, passees, retirer, remettre, liste, fermer, poser: (id) => { G = { passee: id }; }, salleDe, communeDe, suivi, prochaines, commencee, quand: jourProchain };", ctx);
  ctx.t.propose = (l) => { proposees = l; }; return ctx.t;
}
const choix = (id, date) => ({ ev: { id, title: "Concert " + id, date, time: "20:00", place: "Salle, Toulouse" }, src: "" });
const muret = { lieu: "Théâtre des Préambules, Muret", lat: 43.4617, lng: 1.3267 };

const t = a(10);
t.choisie(choix("hier", "2026-12-26")); t.choisie(choix("jour", "2026-12-27")); t.choisie(choix("vieux", "2026-12-01"));
assert.strictEqual(t.passees().map((s) => s.id).join(), "hier", "seulement les sorties passées, à partir du lendemain, 14 jours au plus");
const vue = () => (t.aDemander() || {}).id;
assert.strictEqual(vue(), "hier"); t.noterVu("hier", 1); assert.strictEqual(vue(), "hier", "site quitté sans rien toucher : la question revient une fois");
t.noterVu("hier", 2); assert.strictEqual(vue(), undefined, "vue deux fois ou passée : plus jamais"); assert.strictEqual(t.passees().length, 1, "mais elle attend dans le carnet");
const otee = t.retirer("hier"); assert.strictEqual(t.passees().length, 0); t.remettre(otee); t.remettre(otee); assert.strictEqual(t.passees().length, 1, "« Annuler » remet la sortie, une seule fois");
t.retirer("hier"); assert.strictEqual(t.passees().length, 0, "une réponse suffit : la question ne revient pas");
for (let i = 0; i < 8; i++) t.choisie(choix("n" + i, "2026-12-27")); assert.strictEqual(t.suivi().length, 5, "cinq sorties gardées au plus");
const titres = a(10); titres.choisie({ ev: { id: "x", title: "La Fièvre du Samedi - 26 Décembre", date: "2026-12-26", time: "23:30", place: "Podium, Paris" }, src: "" });
assert.strictEqual(titres.passees()[0].titre, "La Fièvre du Samedi", "la date répétée n'est pas reprise dans la question ni dans le souvenir");
const nuit = a(2); nuit.choisie(choix("soir", "2026-12-26")); assert.strictEqual(nuit.passees().length, 0, "pas de question avant 5 h du matin");
// la croix vaut « Passer », et une sortie déjà choisie n'est plus une surprise (vidéo d'iPhone du 2 janvier 2027)
const croix = a(10); croix.choisie(choix("cheers", "2026-12-26")); croix.noterVu("cheers", 1); croix.poser("cheers"); croix.fermer();
assert.strictEqual(croix.aDemander(), undefined, "question fermée avec la croix : elle ne revient pas"); assert.strictEqual(croix.passees().length, 1, "elle attend dans le carnet");
const autres = [{ ev: { id: "cheers", title: "Autre titre" } }, { ev: { id: "cheers-2", title: "Concert CHEERS" } }, { ev: { id: "neuf", title: "Un autre concert" } }]; croix.propose(autres);
assert.strictEqual(croix.liste([], "now").map((x) => x.ev.id).join(), "neuf", "ni la même fiche, ni le même titre");
croix.retirer("cheers"); assert.strictEqual(croix.liste([], "now").length, 1, "même après « Je n'y étais pas » ou un souvenir gardé");
croix.choisie({ ev: { id: "bar1", title: "Chez Paul", date: "2026-12-26", duSoir: true }, src: "" }); croix.propose([{ ev: { id: "bar1", title: "Chez Paul", duSoir: true } }]);
assert.strictEqual(croix.liste([], "now").length, 1, "un bar peut revenir un autre jour"); croix.propose(autres); assert.strictEqual(a(10).liste([], "now").length, 3, "rien de choisi : rien n'est retiré");
// le carnet montre la sortie avant qu'elle ait lieu
const soir = a(21); ["2026-12-29", "2026-12-26", "2026-12-27"].forEach((d) => soir.choisie(choix(d, d)));
assert.strictEqual(soir.prochaines().map((s) => s.id).join(), "2026-12-27,2026-12-29", "à venir seulement, la plus proche d'abord");
assert.strictEqual(soir.prochaines().map(soir.commencee).join(), "true,false", "la photo se propose seulement une fois la sortie commencée");
assert.strictEqual(a(19).commencee({ date: "2026-12-27", heure: "20:00" }), false);
const apres = a(2); apres.choisie(choix("soir", "2026-12-26")); assert.strictEqual(apres.prochaines().filter(apres.commencee).length, 1, "à 2 h du matin, la soirée est encore en cours");
assert.strictEqual(soir.quand({ date: "2026-12-27", heure: "" }), "Aujourd’hui", "aucune heure inventée");
assert.strictEqual(soir.quand({ id: "x", date: "2026-12-27", heure: "09:30", genre: "Expo" }), "Aujourd’hui, dès 9 h 30".replace("9 h", "09 h"), "une heure d'ouverture n'est pas un début");
assert.strictEqual(soir.quand({ id: "ouvert", date: "2026-12-27", heure: "09:30", genre: "Expo" }), "Ouvert jusqu’à 18 h", "ouverte en ce moment : l'heure de fermeture connue");
assert.strictEqual(soir.quand({ date: "2027-01-09", heure: "20:00" }), "Samedi 9 janvier, 20 h 00", "date entière au-delà d'une semaine");
assert.strictEqual(t.communeDe(muret), "Muret");
const salle = (lieu, titre) => t.salleDe({ lieu, titre: titre || "Visite matinale" });
assert.strictEqual(salle("Bourse de commerce - Pinault Collection, 2, rue de Viarmes, 75001 Paris"), "Bourse de commerce - Pinault Collection");
for (const l of ["13 Rue de la Pleau, Toulouse", "Rue de la Paix, Paris", "Paris", ""]) assert.strictEqual(salle(l), "", "une adresse n'est pas un nom de salle : " + l);
assert.strictEqual(salle("Le Bikini, Toulouse", "Soirée au Bikini : le Bikini fête Noël"), "", "le nom de la salle n'est pas répété");
assert.strictEqual(t.communeDe({ lieu: "Salle, Toulouse", lat: 43.6, lng: 1.43 }), "");
assert.strictEqual(t.communeDe({ lieu: "Salle sans commune", lat: 43.46, lng: 1.32 }), "", "commune jamais devinée");
// « J'y vais » touché sur une fiche : gardé comme une surprise, seulement quand la sortie n'a qu'une date
const fiche = (x) => ({ id: "f", title: "Concert", category: "Musique", date: "2026-12-27", time: "20:00", place: "Salle, Toulouse", ...x }), f = a(14), mot = (x) => (x.pastille() || {}).mot;
assert.strictEqual(mot(f), undefined, "rien de choisi : pas de pastille");
for (const x of [{ isPlace: true }, { category: "Marché" }, { jours: [0, 6] }, { periodes: [["2026-12-20", "2026-12-30"]] }, { dateFin: "2027-03-01" }, { date: "2026-12-26" }, { date: null }]) assert.strictEqual(f.noter(fiche(x)), false, "jour de la visite inconnu ou passé : " + JSON.stringify(x));
assert.strictEqual(f.suivi().length, 0); assert.strictEqual(f.noter(fiche()), true); f.noter(fiche()); assert.strictEqual(f.suivi().length, 1, "touché deux fois : une seule ligne"); assert.strictEqual(f.suivi()[0].fiche, 1);
assert.strictEqual(mot(f), "ce soir"); const g = a(21); g.noter(fiche()); assert.strictEqual(mot(g), "en ce moment");
const plusTard = a(14); plusTard.noter(fiche({ date: "2026-12-30", dateFin: "2026-12-30" })); assert.strictEqual(mot(plusTard), "ta sortie");
const apresCoup = a(10); apresCoup.choisie(choix("hier", "2026-12-26")); assert.strictEqual(mot(apresCoup), "tu y étais ?"); assert.notStrictEqual(apresCoup.pastille().cle, g.pastille().cle, "une nouvelle pastille le lendemain, même si celle du jour a été vue");
const deja = a(14); deja.choisie(choix("f", "2026-12-27")); deja.noter(fiche()); assert.strictEqual(deja.suivi()[0].fiche, undefined, "choisie dans une enveloppe : elle reste une surprise");
console.log("Surprends-moi et le carnet : tests réussis");
const cirque = a(10); cirque.choisie({ ev: { id: "c1", title: "Noël au Cirque - Edition 2026", place: "Cirque Imagine, Vaulx", date: "2026-12-26" }, src: "" });
cirque.propose([{ ev: { id: "c2", title: "Noël au Cirque Imagine" } }, { ev: { id: "c3", title: "Cirque" } }, { ev: { id: "c4", title: "Marché de Noël" } }]);
assert.strictEqual(cirque.liste([], "now").map((x) => x.ev.id).join(), "c3,c4", "la deuxième fiche du même spectacle n'est pas proposée, les autres restent");
