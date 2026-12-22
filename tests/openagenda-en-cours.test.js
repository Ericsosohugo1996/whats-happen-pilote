// Tests automatiques de openagenda-en-cours.js — aucun accès réseau.
// Lancer :  node tests/openagenda-en-cours.test.js
"use strict";
const assert = require("assert");
const { calendrier, convertir, fetchEnCours, voisins } = require("../openagenda-en-cours.js");
const REC = require("../recurrence.js");
const parisParts = (s) => { const d = new Date(s); if (isNaN(d)) return null;
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
  return { date: p.slice(0, 10), time: p.slice(11, 16) }; };
const NOW = "2026-12-22T04:10:00Z", LIM = "2027-02-20";
const s = (d, a, b, d2) => ({ begin: d + "T" + a + ":00+01:00", end: (d2 || d) + "T" + b + ":00+01:00" });
const suite = (d, n, a, b, saut) => Array.from({ length: n }, (_, i) => s(REC.addDays(d, i * (saut || 1)), a, b));
const cal = (t, now) => calendrier(t, now || NOW, LIM, parisParts);
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };

test("expo tous les jours : visible aujourd'hui, jusqu'au bout", () => {
  const c = cal(suite("2026-12-10", 30, "10:00", "18:00"));
  assert.deepStrictEqual([c.date, c.time, c.dateFin, c.jours, c.periodes], ["2026-12-22", "10:00", "2027-01-08", undefined, undefined]);
});
test("tous les samedis : prochain samedi, fermé les autres jours", () => {
  const c = cal(suite("2026-12-05", 6, "14:00", "16:00", 7));
  assert.strictEqual(c.date, "2026-12-26"); assert.deepStrictEqual(c.jours, [6]);
  assert(!REC.isOpenOn(c, "2026-12-27")); assert(REC.isOpenOn(c, "2027-01-02"));
});
test("séance sautée : jour fermé respecté", () => {
  const c = cal([s("2026-12-19", "20:00", "22:00"), s("2026-12-26", "20:00", "22:00"), s("2027-01-09", "20:00", "22:00")]);
  assert(REC.isOpenOn(c, "2026-12-26")); assert(!REC.isOpenOn(c, "2027-01-02")); assert(REC.isOpenOn(c, "2027-01-09"));
});
test("dernière séance : une seule date, sans date de fin", () => {
  const c = cal([s("2026-12-19", "20:00", "22:00"), s("2026-12-23", "20:00", "22:00")]);
  assert.deepStrictEqual([c.date, c.dateFin], ["2026-12-23", undefined]);
});
test("séance d'aujourd'hui déjà finie : on passe à la suivante", () => {
  assert.strictEqual(cal([s("2026-12-22", "10:00", "11:00"), s("2026-12-24", "10:00", "11:00")], "2026-12-22T12:00:00Z").date, "2026-12-24");
});
test("pièce à moitié montrée ailleurs : ses autres dates sont gardées ; expo : non répétée", () => {
  const t = suite("2026-12-23", 6, "20:00", "22:00"), couvert = (d) => d < "2026-12-27", c = (o) => calendrier(t, NOW, LIM, parisParts, Object.assign({ couvert }, o));
  assert.strictEqual(c({}), null); const x = c({ garderReste: true }); assert.deepStrictEqual([x.date, x.dateFin], ["2026-12-27", "2026-12-28"]);
});
test("horaire différent selon le jour : une fiche par horaire, heure toujours vraie", () => {
  const { deplier } = require("../openagenda-en-cours.js"), { joursDe } = require("../representations.js");
  const t = [s("2026-12-23", "17:45", "19:00"), s("2026-12-24", "17:45", "19:00"), s("2026-12-27", "16:00", "17:00"), s("2027-01-02", "17:45", "19:00")];
  const r = deplier(Object.assign({ id: "oa-1-2026-12-11", city: "paris" }, cal(t)), { timings: t }, { parisParts, nowIso: NOW });
  assert.deepStrictEqual(r.flatMap((e) => joursDe(e).map((d) => d + " " + e.time)).sort(), t.map((x) => x.begin.slice(0, 10) + " " + x.begin.slice(11, 16)));
  assert.strictEqual(r[0].id, "oa-1-2026-12-11");
});
test("soirée qui finit après minuit : un seul jour", () => {
  assert.strictEqual(cal([s("2026-12-23", "22:00", "04:00", "2026-12-24")]).dateFin, undefined);
});
test("tout est passé, ou trop loin : rien", () => {
  assert.strictEqual(cal(suite("2026-12-01", 5, "10:00", "18:00")), null); assert.strictEqual(cal([s("2027-05-01", "10:00", "18:00")]), null);
});
test("plus de 40 périodes irrégulières : dates exactes gardées", () => {
  const t = suite("2026-12-20", 160, "10:00", "12:00").filter((x, i) => i % 2 === 0 || i % 5 === 0), c = cal(t);
  assert(c.periodes.length <= 40); assert.strictEqual(c.dateFin, c.periodes[c.periodes.length - 1][1]);
});

const ctx = { cities: [{ key: "reims", lat: 49.2583, lng: 4.0317 }], km: (a, b, c, d) => Math.hypot(a - c, b - d) * 100, strip: (x) => String(x).trim(),
  fold: (x) => String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), parisParts, classifyAll: () => ["expo", "Expo"], texteEntier: (x) => x,
  lire: () => null, maxKm: 50, joursAvance: 60, nowIso: NOW, prev: {}, log() {}, sleep: async () => {} };
const fiche = (o) => Object.assign({ uid: "7", title_fr: "Exposition Lumières", location_coordinates: { lat: 49.25, lon: 4.03 }, firstdate_begin: "2026-12-10T09:00:00Z",
  lastdate_end: "2027-01-08T17:00:00Z", updatedat: "2026-12-01T00:00:00Z", timings: JSON.stringify(suite("2026-12-10", 30, "10:00", "18:00")) }, o);
test("identifiant du premier jour gardé (favoris)", () => { const e = convertir(fiche(), ctx); assert.strictEqual(e.id, "oa-7-2026-12-10"); assert.strictEqual(e.city, "reims"); });
test("fiches écartées", () => {
  const r = (o) => convertir(fiche(o), ctx);
  assert.strictEqual(r({ title_fr: "Exposition virtuelle Regards" }), "pas une sortie"); assert.strictEqual(cal([s("2026-12-23", "09:00", "23:59")]).horaires, undefined);
  assert.strictEqual(r({ title_fr: "Test expositions" }), "pas une sortie"); assert.strictEqual(r({ title_fr: "Cours de yoga" }), "pas une sortie");
  assert.strictEqual(r({ lastdate_end: "2028-06-01T00:00:00Z" }), "permanente"); assert.strictEqual(r({ updatedat: "2025-01-01T00:00:00Z" }), "fiche ancienne");
  assert.strictEqual(r({ location_coordinates: null }), "hors villes"); assert.strictEqual(r({ timings: "cassé" }), "pas dans la période");
});
const P = { lat: 49.25, lng: 4.03, place: "Théâtre du Lac, Reims" };
const avec = (autres, o) => convertir(fiche(o), Object.assign({}, ctx, { ailleurs: voisins(ctx.fold, autres.map((a) => Object.assign({}, P, a)), () => null) }));
const piece = { title_fr: "Big Mother - Théâtre du Lac, Reims", location_name: "Théâtre du Lac", location_city: "Reims" };
test("même pièce chez un autre robot, toute la période : pas répétée", () => {
  assert.strictEqual(avec([{ title: "BIG MOTHER", date: "2026-12-22", dateDebut: "2026-12-22", dateFin: "2027-01-10" }], piece), "déjà montrée par un autre robot");
});
test("même pièce ailleurs un seul soir : seul ce soir-là est retiré", () => {
  const e = avec([{ title: "Big Mother", date: "2026-12-24" }], piece);
  assert(!REC.isOpenOn(e, "2026-12-24")); assert(REC.isOpenOn(e, "2026-12-23")); assert(REC.isOpenOn(e, "2026-12-25"));
});
test("autre spectacle au même endroit, ou même titre ailleurs : gardé en entier", () => {
  const ok = (a) => assert(REC.isOpenOn(avec([a], piece), "2026-12-24"));
  assert.notStrictEqual(typeof avec([{ title: "Big Mother – de Mélody Mourey", date: "2026-12-24" }], piece), "string");
  assert(!REC.isOpenOn(avec([{ title: "Big Mother – de Mélody Mourey", date: "2026-12-24" }], piece), "2026-12-24"));
  ok({ title: "Le Père", date: "2026-12-24" }); ok({ title: "Big Mother", date: "2026-12-24", lat: 48.85, lng: 2.35 });
  assert(REC.isOpenOn(avec([{ title: "Atelier en famille - Gravure", date: "2026-12-24" }], { title_fr: "Atelier en famille - Modelage céramique" }), "2026-12-24"));
});
test("« Marché - Samedi » annoncé tous les jours : seulement le samedi", () => {
  const e = convertir(fiche({ title_fr: "Marché de Patay - Samedi" }), ctx); assert.strictEqual(e.date, "2026-12-26"); assert(!REC.isOpenOn(e, "2026-12-23"));
});
test("Martinique : heure du lieu", () => {
  const e = convertir(fiche({ location_coordinates: { lat: 14.6, lon: -61.07 }, timings: [s("2026-12-23", "22:30", "23:30")] }), Object.assign({}, ctx, { cities: [{ key: "fortdefrance", lat: 14.6, lng: -61.07 }] }));
  assert.deepStrictEqual([e.date, e.time], ["2026-12-23", "17:30"]);
});
(async () => {
  const vrai = global.fetch;
  global.fetch = async () => ({ ok: true, json: async () => ({ total_count: 2, results: [fiche(), fiche({ uid: "8", title_fr: "Autre expo" })] }) });
  let r = await fetchEnCours(ctx, [{ id: "oa-7-2026-12-23" }], new Set());
  assert.deepStrictEqual(r.map((e) => e.id), ["oa-8-2026-12-10"]); n++; console.log("ok — fiche déjà prise ailleurs : pas ajoutée deux fois");
  global.fetch = async () => ({ ok: true, json: async () => ({ total_count: 2, results: [fiche(), fiche({ uid: "9", title_fr: "Lumières" })] }) });
  r = await fetchEnCours(ctx, [], new Set()); assert.strictEqual(r.length, 1); n++; console.log("ok — la même expo publiée deux fois : une seule carte");
  global.fetch = async () => { throw new Error("panne"); };
  r = await fetchEnCours(ctx, [], new Set()); assert.deepStrictEqual(r, []); n++; console.log("ok — source en panne : le robot continue sans elle");
  global.fetch = vrai; console.log(n + " tests réussis");
})().catch((e) => { console.error(e); process.exit(1); });
