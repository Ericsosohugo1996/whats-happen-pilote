// Tests automatiques des règles de « Surprends-moi, maintenant » et « Plus tard » (idea.js), sur les vraies fonctions du fichier, sans navigateur.
// Lancer :  node tests/surprise-maintenant.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "idea.js"), "utf8");
const morceau = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, "repère introuvable dans idea.js : " + a); return src.slice(i, j); };
const code = [
  morceau("  function today() {", "  function esc(s) {"), morceau("  function walkMin(km)", "\n"), morceau("  function normT(s)", "\n"),
  morceau("  var SEANCE_DEBUT_RE", "  function timing(ev) {"), morceau("  var JOB_RE", "  // ---- mémoire"),
  morceau("  function vraiePhoto(ev)", "\n"), morceau("  function photoDuLieu(ev)", "\n"), morceau("  function prochaine(ev, w)", "  function envList(")
].join("\n");
// samedi 26 décembre 2026, 12 h 15
const JOUR = "2026-12-26", jour = (n) => new Date(Date.parse(JOUR + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
function a(heure) {
  const [h, m] = heure.split(":").map(Number);
  class D extends Date { constructor(...x) { if (x.length) super(...x); else super(2026, 11, 26, h, m); } }
  const ctx = vm.createContext({ window: { __wzIsoDay: jour }, Date: D });
  vm.runInContext(code + "\nthis.t = { etat, maintenant, ouverte, surpriseOk, vraiePhoto, photoDuLieu, prochaine, faisable: function (ev) { return surpriseOk(ev) && !!maintenant(ev, mins(ev.time), nowMin()); } };", ctx);
  return ctx.t;
}
const ev = (o) => Object.assign({ title: "Concert", category: "Musique", date: JOUR, time: "13:15", distance: 0.5 }, o);
const expo = (o) => ev(Object.assign({ title: "Exposition Matisse", category: "Expo", time: "10:00", horaires: { debut: "10:00", fin: "18:00" } }, o));
const tests = [], test = (n, f) => tests.push([n, f]), midi = a("12:15");

test("« Plus tard » : aucun jour sauté d'ici la fin du week-end, et 25 km comme l'écran le dit", () => {
  const bout = morceau("  function mins(t)", "\n") + "\n" + morceau("  function nowMin()", "\n") + "\n" + morceau("  function hh(t)", "\n") + "\n" + morceau("  function weekendDates()", "  function esc(s)") + "\n" + morceau("  function timing(ev) {", " // Règles de qualité des surprises");
  for (const [lundi, decalage] of [["2027-01-04", 0], ["2027-01-05", 1], ["2027-01-06", 2], ["2027-01-07", 3], ["2027-01-08", 4], ["2027-01-09", 5]]) {
    const j = (n) => new Date(Date.parse(lundi + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
    class D extends Date { constructor(...x) { if (x.length) super(...x); else super(2027, 0, 4 + decalage, 14, 30); } }
    const ctx = vm.createContext({ Date: D, S: {}, today: () => j(0), plus: j }); vm.runInContext(bout + "\nthis.timing = timing;", ctx);
    for (let n = 1; n <= 6 - decalage; n++) {
      const quand = ["tomorrow", "entre", "weekend"].filter((w) => { ctx.S.when = w; return ctx.timing({ date: j(n), time: "20:00", category: "Musique" }); });
      assert.ok(quand.length >= 1, "jour sauté : " + j(n) + " vu depuis " + lundi); assert.ok(quand.indexOf("entre") === -1 || quand.length === 1, "jour compté deux fois");
    }
  }
  const liste = morceau("  function envList(", "  // ---- « Un programme »"); assert.strictEqual(liste.split('"entre", "weekend"').length, 4); assert.ok(liste.includes("loin: 25") && liste.includes("now ? 10 : 25"));
  assert.ok(src.includes("S.loin || 20)) return;"));
});
test("exposition déjà ouverte, fermeture connue : proposée", () => { assert.strictEqual(midi.etat(expo()), "ouvert"); assert.ok(midi.faisable(expo())); });
test("exposition sans heure de fermeture : horaires inconnus, jamais « Maintenant »", () => { const e = expo({ horaires: { debut: "10:00" } }); assert.strictEqual(midi.etat(e), "inconnu"); assert.ok(!midi.faisable(e)); });
test("exposition fermée ce jour-là d'après la fiche : jamais", () => assert.ok(!midi.faisable(expo({ jours: [2, 3] }))));
test("exposition qui ferme trop tôt une fois le trajet compté : jamais", () => {
  assert.ok(a("17:00").faisable(expo({ distance: 0.5 })));
  assert.ok(!a("17:10").faisable(expo({ distance: 0.5 })));
  assert.ok(!a("17:00").faisable(expo({ distance: 5 })));
  assert.strictEqual(a("18:30").etat(expo()), "ferme");
});
test("visite guidée rangée en « Expo » : une heure de début, jamais proposée une fois commencée", () => {
  for (const t of ["Visite guidée de l'exposition Matisse", "La Fabuleuse visite de Reims !", "Maxi-visite guidée de l'exposition", "Conférence - Hokusaï", "Exposition Matisse : visite commentée", "Vernissage de l'exposition"]) {
    const e = expo({ title: t }); assert.strictEqual(midi.etat(e), "commence", t); assert.ok(!midi.faisable(e), t);
  }
  assert.strictEqual(midi.etat(expo({ title: "Visite libre de la chapelle" })), "ouvert");
});
test("concert déjà commencé, même avec une heure de fin : jamais", () => { const e = ev({ time: "11:45", horaires: { debut: "11:45", fin: "20:00" } }); assert.strictEqual(midi.etat(e), "commence"); assert.ok(!midi.faisable(e)); });
test("commence bientôt : dans les deux heures, et seulement si on a le temps d'arriver", () => {
  assert.ok(midi.faisable(ev({ time: "14:15" }))); assert.ok(!midi.faisable(ev({ time: "14:20" })));
  assert.ok(midi.faisable(ev({ time: "12:30", distance: 0.5 }))); assert.ok(!midi.faisable(ev({ time: "12:30", distance: 4 }))); assert.ok(!midi.faisable(ev({ time: "12:20", distance: 0 })));
});
test("sans horaire : jamais « Maintenant »", () => { for (const t of ["", null, "00:00"]) { assert.strictEqual(midi.etat(ev({ time: t })), "inconnu"); assert.ok(!midi.faisable(ev({ time: t }))); } });
test("complet, annulé ou reporté : jamais", () => {
  for (const o of [{ title: "COMPLET - Concert" }, { title: "Concert ANNULÉ" }, { title: "Reporté : concert" }, { description: "COMPLET Réveillon de la Saint-Sylvestre" }, { description: "ANNULÉ. Le concert n'aura pas lieu" }]) assert.ok(!midi.faisable(ev(o)), JSON.stringify(o));
  assert.ok(midi.faisable(ev({ description: "Après deux concerts sold out, le groupe revient au complet" })));
});
test("sortie annoncée sans heure : montrée « heure à vérifier », jamais dans une enveloppe", () => {
  const c = vm.createContext({ window: { __wzIsoDay: jour }, Date });
  vm.runInContext(code + "\n" + morceau("  var A_VERIFIER_RE", "\n") + "\n" + morceau("  function sansHeureOk(", "  function heureAVerifier()") + "\nthis.f = sansHeureOk;", c);
  const ok = (o) => c.f(ev(Object.assign({ title: "Les Stentors enchantent Noël", date: jour(1), time: "" }, o)), JOUR, jour(1));
  for (const t of ["", null, "00:00"]) assert.ok(ok({ time: t }));
  for (const o of [{ time: "20:30" }, { date: jour(2) }, { distance: 26 }, { category: "Marché" }, { isPlace: true }, { title: "ANNULÉ - Concert" }, { title: "Atelier couture" }]) assert.ok(!ok(o), JSON.stringify(o));
});
test("sortie du jour sans heure : à partir de 18 h, seulement un genre du soir", () => {
  const vue = (h, o) => {
    class D extends Date { constructor(...x) { if (x.length) super(...x); else super(2026, 11, 26, h, 0); } }
    const c = vm.createContext({ window: { __wzIsoDay: jour }, Date: D });
    vm.runInContext(code + "\n" + morceau("  var A_VERIFIER_RE", "\n") + "\n" + morceau("  function sansHeureOk(", "  function heureAVerifier()") + "\nthis.f = sansHeureOk;", c);
    return c.f(ev(Object.assign({ title: "Les Stentors enchantent Noël", category: "Musique", date: JOUR, time: "" }, o)), JOUR, jour(1));
  };
  assert.ok(vue(20, {}) && vue(14, { category: "Famille" }) && vue(20, { category: "Famille", date: jour(1) }) && vue(20, { category: "Expo", title: "Exposition", dateFin: jour(8) }));
  for (const o of [{ category: "Famille" }, { category: "Spectacles", title: "Ciné-goûter jeune public" }, { title: "Visite et concert" }]) assert.ok(!vue(20, o), JSON.stringify(o));
});
test("petite commune : au-delà de 25 km, le plus proche est montré, jamais au-delà de 60 km ni une sortie qu'on raterait", () => {
  const L = [["a", 30, {}], ["b", 28, { time: "" }], ["c", 70, {}], ["d", 27, { category: "Marché" }], ["e", 35, { date: JOUR, time: "12:30" }], ["f", 31, {}], ["g", 40, { category: "Famille" }], ["h", 32, { isPlace: true, category: "À voir", date: null }]]
    .map(([id, km, o]) => ev(Object.assign({ id, title: "Sortie " + id, date: jour(3), time: "20:00", lat: 45, lng: km }, o)));
  class D extends Date { constructor(...x) { if (x.length) super(...x); else super(2026, 11, 26, 12, 15); } }
  const c = vm.createContext({ window: { __wzIsoDay: jour }, Date: D, allEvents: () => L, referencePoint: () => ({ lat: 45, lng: 0 }), haversineKm: (a1, b1, a2, b2) => Math.abs(b2 - b1) });
  vm.runInContext(code + "\n" + morceau("  var A_VERIFIER_RE", "\n") + "\n" + morceau("  function plusLoin()", "  // ni maintenant ni plus tard") + "\nthis.p = plusLoin;", c);
  const r = c.p(); assert.strictEqual(r.ev.map((x) => x.ev.id).join(), "a,g,f"); assert.strictEqual(r.lieux.map((x) => x.ev.id).join(), "h");
});
test("un autre jour : jamais « Maintenant »", () => assert.ok(!midi.faisable(expo({ date: jour(1) }))));
test("sortie de nuit qui ferme après minuit : ouverte et proposée", () => assert.strictEqual(a("23:00").etat(ev({ title: "Marché de nuit", category: "Marché", time: "18:00", horaires: { debut: "18:00", fin: "01:00" } })), "ouvert"));
test("photo d'illustration : reconnue, le dessin Whazup la remplace", () => {
  assert.ok(midi.vraiePhoto({ photo: "https://x.fr/a.jpg" }));
  for (const o of [{ photo: "" }, { photo: "https://x.fr/a.jpg", photoGeneric: true }, { photo: "https://x.fr/a.jpg", photoVenue: true }, { photo: "https://images.pexels.com/a.jpg" }, { photo: "https://x.fr/a.jpg", photoCredit: "Shutterstock" }]) assert.ok(!midi.vraiePhoto(o));
});
test("photo du lieu : montrée seulement quand sa mention l'accompagne, jamais prise pour une photo de la sortie", () => {
  const p = { photo: "https://x.fr/a.jpg", photoVenue: true, photoCredit: "Photo du lieu : Ana, CC BY-SA · Wikimedia Commons" };
  assert.ok(midi.photoDuLieu(p) && !midi.vraiePhoto(p));
  for (const o of [{ photoVenue: false }, { photoCredit: "" }, { photoGeneric: true }, { photo: "" }]) assert.ok(!midi.photoDuLieu(Object.assign({}, p, o)));
});
test("exposition en cours : reproposée demain seulement si ses jours d'ouverture sont connus", () => {
  const e = expo({ dateFin: jour(8), jours: [0, 6] });
  assert.strictEqual(midi.prochaine(e, "tomorrow").date, jour(1)); assert.strictEqual(e.date, JOUR);
  assert.strictEqual(midi.prochaine(expo({ dateFin: jour(8) }), "tomorrow").date, JOUR);
  assert.strictEqual(midi.prochaine(expo({ dateFin: jour(8), jours: [6] }), "tomorrow").date, JOUR);
  assert.strictEqual(midi.prochaine(expo({ dateFin: JOUR, jours: [0, 6] }), "tomorrow").date, JOUR);
});

// ce que l'écran écrit (nouveau/surprise.js)
const ecran = fs.readFileSync(path.join(__dirname, "..", "nouveau", "surprise.js"), "utf8");
const bout = (a, b) => { const i = ecran.indexOf(a), j = ecran.indexOf(b, i); assert.ok(i >= 0 && j > i, "repère introuvable dans surprise.js : " + a); return ecran.slice(i, j); };
const { far, titre } = new Function(bout("  function far(km)", "\n") + "\n" + bout("  function titre(ev)", "  function free(ev)") + "; return { far: far, titre: titre };")();
test("distance : jamais « 1000 m »", () => { const d = (k) => far(k).replace(/\u00a0/g, " "); assert.strictEqual(d(.94), "À 900 m"); for (const k of [.95, .97, .9999, 1]) assert.strictEqual(d(k), "À 1 km"); assert.strictEqual(d(1.24), "À 1,2 km"); assert.strictEqual(d(null), ""); });
test("trajet à vélo : écrit au-delà de 2 km, seulement avec la position", () => {
  const v = (km, pos) => new Function("moi", "tropJuste", bout("  function velo(ev)", "\n") + "; return velo;")(() => pos, () => false)({ distance: km }).replace(/\u00a0/g, " ");
  assert.strictEqual(v(4.3, true), ", environ 25 min à vélo"); assert.strictEqual(v(1.8, true), ""); assert.strictEqual(v(4.3, false), "");
});
test("titre : le nom du lieu répété à la fin est retiré, et rien d'autre", () => {
  const t = (title, place) => titre({ title, place });
  assert.strictEqual(t("Le Bourgeois Gentilhomme - Comédie Tour Eiffel, Paris", "Comédie Tour Eiffel, 14 rue Desaix, 75015, Paris"), "Le Bourgeois Gentilhomme");
  assert.strictEqual(t("Melha Bedia | Comédie des Volcans", "Comédie des Volcans 15 boulevard Louis-Chartoire, Clermont-Ferrand"), "Melha Bedia");
  assert.strictEqual(t("Monsieur Fernandez - Dans L'Avis Des Autres - Théâtre Le Boui-Boui de Lyon", "Le Boui-Boui, 7 Rue Mourguet, 69005, Lyon"), "Monsieur Fernandez - Dans L'Avis Des Autres");
  for (const [x, y] of [["Noël au château de Chambord", "Château de Chambord, Chambord"], ["Marché - Place du Marché", "Place du Marché, Roanne"], ["Exposition - Les presque riens", "Galerie PJ, Metz"], ["Concert", ""]]) assert.strictEqual(t(x, y), x);
});

// le bar du soir (idea.js)
const soir = (o) => {
  const deg = 1 / 111.2, bar = Object.assign({ id: "osm-node-1", title: "Le Zinc", kind: "Pub", tags: [], hours: "Mo-Su 17:00-01:00", lat: 45 + .5 * deg, lng: 4, score: 20 }, o.bar);
  const f = new Function("CITIES", "state", "referencePoint", "haversineKm", "findEv", "vraiePhoto", "today", "nowMin", "mins",
    morceau("  function walkMin(km)", "\n") + "\n" + morceau("  function trajet(km)", "\n") + "\n" + morceau("  var barsVille = {}", "  function envList(") + "; barsVille.x = [state.bar]; return { choix: barDuSoir, heures: heuresOsm, special: jourSpecial };");
  return f({ x: { name: "Ville" } }, { city: "x", bar }, () => ({ lat: 45, lng: 4 }), (a, b, c, d) => Math.hypot(c - a, d - b) * 111.2, () => null, () => false, () => o.jour || "2027-01-12", () => o.n || 1200,
    (t) => { const m = /^(\d+):(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; });
};
test("bar du soir : ouvert, heures connues, encore une heure sur place", () => {
  const x = soir({}).choix([]); assert.strictEqual(x.ev.horaires.fin, "01:00"); assert.strictEqual(x.ev.date, "2027-01-12");
  for (const bar of [{ hours: "" }, { hours: "Mo-Su 17:00+" }, { hours: "Mo-Su 17:00-20:45" }, { hours: "We-Su 17:00-01:00" }, { hours: "Mo-Su 21:00-02:00" }, { lat: 45.05 }, { kind: "Bar" }, { title: "Au Bureau" }]) assert.strictEqual(soir({ bar }).choix([]), null, JSON.stringify(bar));
});
test("bar du soir : jamais l'après-midi, ni un jour férié ou une veille de fête, ni deux fois le même jour", () => {
  assert.strictEqual(soir({ n: 900 }).choix([]), null);
  for (const jour of ["2026-12-31", "2027-01-01", "2026-12-24", "2027-03-29", "2027-05-06"]) assert.strictEqual(soir({ jour }).choix([]), null, jour);
  assert.strictEqual(soir({}).choix(["osm-node-9"]), null);
});
test("heures d'OpenStreetMap : lues exactement, ou pas du tout", () => {
  const h = soir({}).heures;
  assert.deepStrictEqual(h("Mo-Th,Su 16:00-02:00; Fr-Sa 14:00-02:00", 0), [[960, 1560]]);
  assert.deepStrictEqual(h("Mo-We 16:00-24:00, Th 16:00-01:00", 4), [[960, 1500]]);
  assert.deepStrictEqual(h("Mo-Fr 12:00-14:00,18:00-23:00; PH off", 2), [[720, 840], [1080, 1380]]);
  assert.deepStrictEqual(h("Mo-Su 08:00-00:00; Su off", 0), []);
  for (const t of ["May-Sep Mo-Su 17:00-23:00", "Mo-Su 17:00-sunset", "sur réservation", ""]) assert.strictEqual(h(t, 2), null, t);
});

test("trop juste à pied : dit seulement pour une heure fixe, aujourd'hui, qu'on raterait en marchant", () => {
  const f = (n) => new Function("api", "D", "openFrom", "mins", "nowM", bout("  function tropJuste(ev)", "\n") + "; return tropJuste;")(() => ({ aPied: (km) => Math.max(2, Math.round(km * 1.3 / 0.08)) }), jour, (e) => e.category === "Expo", (t) => +t.slice(0, 2) * 60 + +t.slice(3), () => n);
  const s = { date: JOUR, time: "23:30", distance: 1.9, category: "Soirée" };
  assert.strictEqual(f(1393)(s), true); assert.strictEqual(f(1370)(s), false); assert.strictEqual(f(1411)(s), false);
  assert.strictEqual(f(1393)(Object.assign({}, s, { category: "Expo" })), false); assert.strictEqual(f(1393)(Object.assign({}, s, { date: jour(1) })), false);
  assert.ok(a("12:15").maintenant(ev({ time: "12:40", distance: 1.9 }), 760, 735).score > a("12:15").maintenant(ev({ time: "13:30", distance: 1.9 }), 810, 735).score);
});

// ---- « Un programme » ----
function prog(heure) {
  const [h, m] = heure.split(":").map(Number);
  class D extends Date { constructor(...x) { if (x.length) super(...x); else super(2026, 11, 26, h, m); } }
  const ctx = vm.createContext({ window: { __wzIsoDay: jour }, Date: D, haversineKm: (a, b, c, d) => Math.hypot(a - c, b - d) });
  vm.runInContext(code + "\n" + morceau("  var PLAN_MAX_STOPS", "\n") + morceau("  function durOf(ev)", "\n") + morceau("  function creneau(ev, jour)", "  function programmes(") + "\nthis.t = function (l, n, d) { return enchaine(l.map(function (e) { return { ev: e, score: 0, k: creneau(e, e.date) }; }).filter(function (x) { return x.k; }), n, d).map(function (st) { return st.map(function (x) { return x.c.ev.id + '@' + x.deb; }); }); }; this.c = creneau;", ctx);
  return ctx;
}
const pg = (id, o) => ev(Object.assign({ id, title: id, lat: 0, lng: 0 }, o)), dit = (x) => JSON.parse(JSON.stringify(x));
const musee = pg("expo", { title: "Exposition Matisse", category: "Expo", time: "10:00", horaires: { debut: "10:00", fin: "18:00" }, lng: 0.2 });
test("programme : une expo ouverte puis un spectacle, dans l'ordre et avec le temps de marcher", () => {
  const l = [musee, pg("piece", { category: "Spectacles", time: "16:00", distance: 1 })];
  assert.deepStrictEqual(dit(prog("14:30").t(l, 870, 300)), [["expo@" + (870 + 10), "piece@960"]]);
  assert.deepStrictEqual(dit(prog("14:30").t(l, 870, 180)), []);   // 3 heures : la pièce finirait trop tard
});
test("programme : rien de commencé, rien sans heure de fermeture, rien de trop loin l'un de l'autre", () => {
  const p = prog("14:30"), s = pg("piece", { category: "Spectacles", time: "16:00" });
  assert.deepStrictEqual(dit(p.t([pg("tot", { time: "14:00" }), s], 870, 600)), []);
  assert.deepStrictEqual(dit(p.t([Object.assign({}, musee, { horaires: null }), s], 870, 600)), []);
  assert.deepStrictEqual(dit(p.t([Object.assign({}, musee, { lng: 2.5 }), s], 870, 600)), []);
  assert.strictEqual(p.c(pg("x", { time: "10:00", horaires: { debut: "10:00", fin: "18:00" } }), JOUR), null);   // une séance de huit heures : on ne sait pas quand elle commence
});
test("programme : une expo qui ferme trop tôt ou un jour de fermeture ne compte pas", () => {
  const s = pg("concert", { time: "15:00", category: "Musique" }), p = prog("14:30");
  assert.deepStrictEqual(dit(p.t([s, Object.assign({}, musee, { horaires: { debut: "10:00", fin: "17:30" } })], 870, 600)), []);
  assert.strictEqual(p.c(Object.assign({}, musee, { jours: [1, 2] }), JOUR), null);
});

let ko = 0;
for (const [n, f] of tests) { try { f(); console.log("ok  " + n); } catch (e) { ko++; console.log("KO  " + n + "\n    " + e.message); } }
console.log(ko ? ko + " échec(s) sur " + tests.length : tests.length + " tests réussis");
process.exit(ko ? 1 : 0);
