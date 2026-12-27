// Tests automatiques du lien entre « Surprends-moi » et le carnet (nouveau/surprise.js) : la question du lendemain et la commune du souvenir.
// Lancer :  node tests/surprise-carnet.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "nouveau", "surprise.js"), "utf8");
const morceau = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, "repère introuvable dans surprise.js : " + a); return src.slice(i, j); };
function a(heure) {
  const jour = (n) => new Date(Date.parse("2026-12-27T12:00:00Z") + n * 864e5).toISOString().slice(0, 10), garde = {};
  class D extends Date { constructor(...x) { if (x.length) super(...x); else super(2026, 11, 27, heure, 0); } }
  const ctx = vm.createContext({ Date: D, D: jour, CITIES: { toulouse: { name: "Toulouse", lat: 43.6045, lng: 1.444 } }, haversineKm: (a, b, c, d) => Math.hypot(a - c, (b - d) * 0.72) * 111,
    localStorage: { getItem: (k) => garde[k] || null, setItem: (k, v) => { garde[k] = v; }, removeItem: (k) => { delete garde[k]; } }, window: { WzSelection: { titre: (e) => e.title.replace(/ - 26 Décembre$/, "") } }, mins: () => 0 });
  vm.runInContext(morceau("  function lieu(p)", "\n") + "\n" + morceau("  function titre(ev)", "  function free(ev)") + "\n" + morceau("  var SUIVI = ", "  window.__wzSurpriseSuivi") + "\nthis.t = { choisie, passees, retirer, communeDe, suivi };", ctx);
  return ctx.t;
}
const choix = (id, date) => ({ ev: { id, title: "Concert " + id, date, time: "20:00", place: "Salle, Toulouse" }, src: "" });
const muret = { lieu: "Théâtre des Préambules, Muret", lat: 43.4617, lng: 1.3267 };

const t = a(10);
t.choisie(choix("hier", "2026-12-26")); t.choisie(choix("jour", "2026-12-27")); t.choisie(choix("vieux", "2026-12-01"));
assert.strictEqual(t.passees().map((s) => s.id).join(), "hier", "seulement les sorties passées, à partir du lendemain, 14 jours au plus");
t.retirer("hier"); assert.strictEqual(t.passees().length, 0, "une réponse suffit : la question ne revient pas");
for (let i = 0; i < 8; i++) t.choisie(choix("n" + i, "2026-12-27")); assert.strictEqual(t.suivi().length, 5, "cinq sorties gardées au plus");
const titres = a(10); titres.choisie({ ev: { id: "x", title: "La Fièvre du Samedi - 26 Décembre", date: "2026-12-26", time: "23:30", place: "Podium, Paris" }, src: "" });
assert.strictEqual(titres.passees()[0].titre, "La Fièvre du Samedi", "la date répétée n'est pas reprise dans la question ni dans le souvenir");
const nuit = a(2); nuit.choisie(choix("soir", "2026-12-26")); assert.strictEqual(nuit.passees().length, 0, "pas de question avant 5 h du matin");
assert.strictEqual(t.communeDe(muret), "Muret");
assert.strictEqual(t.communeDe({ lieu: "Salle, Toulouse", lat: 43.6, lng: 1.43 }), "");
assert.strictEqual(t.communeDe({ lieu: "Salle sans commune", lat: 43.46, lng: 1.32 }), "", "commune jamais devinée");
console.log("Surprends-moi et le carnet : tests réussis");
