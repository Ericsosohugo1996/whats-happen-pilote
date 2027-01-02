// « À ne pas manquer ce soir » : une sortie commencée ou bientôt finie n'est plus proposée ; barre du bas complète dès le départ. Lancer :  node tests/deja-commencees.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), R = path.join(__dirname, "..");
const lire = (f) => fs.readFileSync(path.join(R, f), "utf8"), J = "2026-12-30", C = require("../premieres-cartes.js");
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };
function a(heure) {   // la règle du site, à telle heure de Paris
  const vrai = Date.parse(J + "T" + heure + ":00+01:00"), D = function (...x) { return x.length ? new Date(...x) : new Date(vrai); }; D.now = () => vrai; D.parse = Date.parse;
  const w = { window: { __wzIsoDay: (k) => new Date(Date.parse(J + "T12:00:00Z") + k * 864e5).toISOString().slice(0, 10) }, CITIES: {}, Date: D, Math, RegExp, String, Object, Array };
  vm.runInNewContext(lire("nouveau/selection.js"), w); return w.window.WzSelection;
}
const s = (o) => Object.assign({ id: "x", category: "Spectacles", title: "Le Roux", date: J, time: "19:30", place: "Théâtre X", photo: "https://x.fr/1.jpg" }, o);
const la = (heure, o, p) => a(heure).choisir([s(o)], p === undefined ? "wz-tonight" : p, 8).length === 1;

test("spectacle 19 h 30 à 21 h 30 (vidéo d'Eric) : là jusqu'à 19 h 50, plus à 19 h 51 ni à 21 h 41", () => {
  const o = { title: "Cirque Le Roux", horaires: { debut: "19:30", fin: "21:30" } };
  assert(la("19:00", o)); assert(la("19:50", o)); assert(!la("19:51", o)); assert(!la("21:41", o)); });
test("match, concert, visite guidée : pareil, même avec une heure de fin", () => {
  for (const o of [{ category: "Sport" }, { category: "Musique" }, { category: "Famille", title: "Atelier de Noël" }, { category: "Expo", title: "Visite guidée du musée" }])
    assert(!la("20:30", Object.assign({ horaires: { debut: "19:30", fin: "23:00" } }, o)), JSON.stringify(o)); });
test("marché ou expo ouverts : tant qu'il reste 45 minutes", () => {
  const o = { category: "Marché", title: "Marché de Noël", time: "11:00", horaires: { debut: "11:00", fin: "22:00" } };
  assert(la("21:15", o)); assert(!la("21:16", o));
  assert(la("15:00", { category: "Expo", title: "Le cirque, fabrique de l'art", time: "10:00", horaires: { debut: "10:00", fin: "18:00" } })); });
test("soirée qui finit après minuit : encore là", () => assert(la("23:30", { category: "Soirée", title: "Club", time: "22:00", horaires: { debut: "22:00", fin: "05:00" } })));
test("heure inconnue, demain, ou jour choisi : rien ne change", () => {
  assert(la("22:00", { time: "" })); assert(la("22:00", { time: "00:00" })); assert(la("22:00", { date: "2026-12-31" }, "tomorrow")); assert(la("22:00", {}, J)); });
test("même règle pour les cartes prises dans la liste quand il reste moins de deux idées", () => {
  assert(a("21:41").passee(s({}))); assert(!a("19:40").passee(s({}))); assert(!a("21:41").passee(s({ date: "2026-12-31" }))); assert(/WzSelection\.passee\(e\)/.test(lire("nouveau/nouveau.js"))); });
test("cartes choisies par le robot pour Paris : même règle, et la limite est écrite pour le téléphone", () => {
  const T = ["Orelsan", "Hamlet", "Carmen", "Molière", "Indochine", "Requiem", "Tosca", "Zazie"];
  const l = T.map((t, i) => s({ id: "e" + i, title: t, category: ["Musique", "Spectacles", "Soirée"][i % 3], city: "paris", time: i ? "22:30" : "19:30", place: "Salle " + i, photo: "https://x.fr/" + i + ".jpg", horaires: { debut: i ? "22:30" : "19:30", fin: "23:30" } }));
  const p = C.preparer(R, l, [J]); let vu; p.j[J].forEach((c) => { if (c[0] <= "20:00") vu = c[1]; });
  assert(vu.length === 7 && !vu.some((i) => p.e[i].id === "e0")); assert.strictEqual(p.e.find((e) => e.id === "e0").lim, 19 * 60 + 50);
  assert(/e\.lim \? mn <= e\.lim/.test(lire("data-loader.js"))); });
test("barre du bas : « Une idée ? » et « Photo souvenir » posées par home-v2.js, avant l'affichage", () => {
  assert(/b\.id = "nav-idea"/.test(lire("home-v2.js"))); assert(/lab\(pub, "Photo souvenir"\)/.test(lire("home-v2.js"))); assert(!/nav-idea/.test(lire("carnet-promo.js"))); });
console.log(n + " tests réussis");
