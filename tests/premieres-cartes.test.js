// Paris : cartes « À ne pas manquer ce soir » choisies à l'avance (premieres-cartes.js). Aucun accès réseau. Lancer :  node tests/premieres-cartes.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), C = require("../premieres-cartes.js");
const lire = (f) => fs.readFileSync(path.join(R, f), "utf8"), J = "2026-12-28";
const TITRES = ["Orelsan", "Hamlet", "Carmen", "Molière", "Indochine", "Requiem", "Tosca", "Casse-Noisette", "Zazie", "Giselle"];
const s = (i, o) => Object.assign({ id: "e" + i, city: "paris", category: ["Musique", "Spectacles", "Soirée"][i % 3], title: TITRES[i], date: J, time: "20:00", place: "Salle " + i, source: "ticketmaster", photo: "https://x.fr/" + i + ".jpg", description: "d".repeat(130) }, o);
const ids = (p, h, j) => { let l = []; p.j[j || J].forEach((c) => { if (c[0] <= h) l = c[1]; }); return Array.from(l).map((i) => p.e[i].id); };
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };

test("jamais une sortie annulée, complète, reportée, sans photo, d'un autre jour ou de l'après-midi", () => {
  const l = TITRES.map((_, i) => s(i));
  l[0].title = "ANNULÉ - Orelsan"; l[1].title = "Hamlet complet"; l[2].photo = ""; l[3].date = "2026-12-30"; l.push(s(4, { id: "aprem", title: "Goûter", time: "14:00" }), s(5, { id: "rep", title: "Reporté : Faust" }));
  assert.deepStrictEqual(ids(C.preparer(R, l, [J]), "10:00").sort(), ["e4", "e5", "e6", "e7", "e8", "e9"]);
});
test("une sortie commencée depuis plus de 20 minutes s'en va, à la demi-heure suivante", () => {
  const l = TITRES.map((_, i) => s(i, { time: i < 2 ? "19:00" : "21:00" })), p = C.preparer(R, l, [J]);
  assert(ids(p, "19:00").includes("e0") && !ids(p, "19:30").includes("e0") && !ids(p, "20:00").includes("e1"));
  assert.strictEqual(ids(p, "19:30").length, 8); assert.strictEqual(ids(p, "21:30").length, 0);
});
test("moins de 6 sorties : rien, l'accueil ne s'ouvrira pas sur « Ce soir »", () => {
  assert.strictEqual(ids(C.preparer(R, TITRES.slice(0, 5).map((_, i) => s(i)), [J]), "12:00").length, 0);
  assert(/chipN\("wz-tonight"\) >= 6/.test(lire("nouveau/nouveau.js")));
});
test("sortie de plusieurs jours : datée du jour où elle est ouverte, absente le jour de fermeture", () => {
  const l = TITRES.slice(0, 7).map((_, i) => s(i)); l[0] = s(0, { date: "2026-12-26", dateDebut: "2026-12-26", dateFin: "2026-12-29", dateEnd: "2026-12-29", horaires: { debut: "20:00" }, jours: [6, 1] });
  const p = C.preparer(R, l, [J, "2026-12-29"]); assert(ids(p, "10:00").includes("e0")); assert.strictEqual(p.e[p.j[J][0][1].find((i) => p.e[i].id === "e0")].date, J);
  assert.strictEqual(ids(p, "10:00", "2026-12-29").length, 0);
});
test("Paris seulement, sans les longs textes", () => {
  assert.deepStrictEqual(C.VILLES, ["paris"]); assert.strictEqual(C.ecrire("/nulle-part", "lyon", [], () => J), 0);
  assert(!/"description"/.test(JSON.stringify(C.preparer(R, TITRES.map((_, i) => s(i)), [J]))));
});
test("la photo préparée en avance est celle que la carte affichera, jamais l'originale en plus", () => {
  const vm = require("vm"), src = lire("data-loader.js"), a = src.indexOf('  var PROXY = "https://wsrv.nl'), b = src.indexOf("  // dernier recours affiché", a); assert(a > 0 && b > a);
  const w = { window: {}, Math, Date, encodeURIComponent }; vm.createContext(w); vm.runInContext(src.slice(a, b) + "\nthis.candidates = candidates; this.liste = function (m) { local = m; };", w);
  const h = JSON.parse(lire("photos-local/index.json")).h[0], chez = "https://x.fr/a.jpg", loin = "https://s1.ticketm.net/b.jpg", A = w.window.__wzAdressePhoto;
  assert.strictEqual(A(loin), w.candidates({}, loin)[0]); assert(/^https:\/\/wsrv\.nl\//.test(A(loin)));
  const p = A(chez, 1); assert(/^photos-local\/[0-9a-f]{8}\.webp$/.test(p)); assert.strictEqual(w.candidates({}, chez)[0], p);
  w.liste({}); assert(/^https:\/\/wsrv/.test(w.candidates({}, chez)[0]), "la vraie liste, une fois là, décide");
  assert(/^[0-9a-f]{8}$/.test(h)); assert(/p\.href = window\.__wzAdressePhoto\(e\.photo, e\.local\)/.test(src));
});
console.log(n + " tests réussis");
