// Tests de representations.js et du robot Ticketmaster (faux serveur, aucun accès réseau).  Lancer : node tests/representations.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), { spawn } = require("child_process");
const { champs, reunir, etaler, sansDoublons, joursDe, resteDe } = require("../representations.js");
const REC = require("../recurrence.js"), { voisins } = require("../openagenda-en-cours.js");
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };
const tous = (l) => { const o = []; for (const e of l) for (const d of joursDe(e)) o.push(d + " " + (e.time || "")); return o.sort(); };
const tm = (d, t, x) => Object.assign({ id: "tm-" + d + t, title: "Le Spectacle", date: d, time: t, lat: 48.87, lng: 2.33, place: "Théâtre X, 75009 Paris", source: "ticketmaster", category: "Spectacles", city: "paris", description: "Billetterie : Théâtre X", createdAt: 5 }, x);
const suite = (d, k) => Array.from({ length: k }, (_, i) => REC.addDays(d, i));

test("jours au hasard (500 tirages) : aucun jour ajouté, aucun jour perdu", () => {
  let g = 7; const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 500; i++) { const l = suite("2026-12-22", 60).filter(() => al() < 0.05 + (i % 10) / 11); if (!l.length) continue;
    const e = champs(l); assert.deepStrictEqual(joursDe(e), l); assert.strictEqual(REC.nextOpening(e, "2026-12-22"), l[0]); }
});
test("30 soirs à 20 h et dimanche à 16 h : 2 fiches, heure exacte chaque jour", () => {
  const l = suite("2026-12-22", 30).map((d) => tm(d, REC.dow(d) === 0 ? "16:00" : "20:00"));
  const r = reunir(l, fold, []).items; assert.strictEqual(r.length, 2); assert.deepStrictEqual(tous(r), tous(l));
  for (const e of r) assert.strictEqual(e.horaires.debut, e.time);
});
test("deux séances le même jour : une fiche qui annonce les deux", () => {
  const r = reunir(suite("2026-12-22", 5).flatMap((d) => [tm(d, "15:00"), tm(d, "20:30")]), fold, []).items;
  assert.strictEqual(r.length, 1); assert(r[0].description.startsWith("Séances à 15 h et 20 h 30.")); assert.strictEqual(joursDe(r[0]).length, 5);
});
test("3 dates seulement : fiches inchangées ; deux salles : jamais mélangées", () => {
  const l = suite("2026-12-22", 3).map((d) => tm(d, "20:00")); assert.deepStrictEqual(reunir(l, fold, []).items, l);
  const s = suite("2026-12-22", 5); assert.strictEqual(reunir([...s.map((d) => tm(d, "20:00")), ...s.map((d) => tm(d, "20:00", { id: "b" + d, lat: 45 }))], fold, []).items.length, 2);
});
test("favoris : anciens identifiants gardés, identifiant stable jusqu'à la dernière séance", () => {
  const l = suite("2026-12-22", 6).map((d) => tm(d, "20:00")), a = reunir(l, fold, l).items;
  assert.strictEqual(a[0].anciensIds.length, 6);
  const b = reunir(l.slice(5), fold, a).items; assert.strictEqual(b[0].id, a[0].id); assert.strictEqual(b[0].date, "2026-12-27"); assert.strictEqual(b[0].anciensIds.length, 6);
});
const oa = { id: "oa-9-2026-12-26", title: "Pièce", date: "2026-12-26", time: "20:00", lat: 45, lng: 4, source: "openagenda", category: "Spectacles" };
test("OpenAgenda : la première date garde son identifiant, les autres dates apparaissent à leur heure", () => {
  const s = [["2026-12-26", "20:00"], ["2026-12-27", "16:00"], ["2026-12-28", "20:00"], ["2027-01-03", "16:00"]].map(([d, t]) => ({ d, t, et: "22:00" }));
  const r = etaler(oa, s); assert.strictEqual(r[0].id, oa.id); assert.strictEqual(r[0].date, "2026-12-26"); assert.strictEqual(new Set(r.map((e) => e.id)).size, r.length);
  assert.deepStrictEqual(tous(r), s.map((x) => x.d + " " + x.t).sort());
});
test("OpenAgenda : jour déjà montré ailleurs non répété ; horaires trop variés : jamais d'heure inventée", () => {
  const s = suite("2026-12-26", 8).map((d, i) => ({ d, t: "1" + i + ":00", et: "22:00" })); s[0].t = "20:00";
  const r = etaler(oa, s, (d) => d !== "2026-12-28"), t = tous(r); assert.strictEqual(t.length, 7); assert(!t.some((x) => x.startsWith("2026-12-28")));
  assert(r.length <= 2); assert.strictEqual(r[1].time, "");
});
test("doublon sur UN jour : les autres jours restent", () => {
  const e = Object.assign({}, oa, champs(suite("2026-12-26", 5)), { horaires: { debut: "20:00" } });
  assert.deepStrictEqual(joursDe(resteDe(e, { date: "2026-12-26" })), suite("2026-12-27", 4));
  assert.strictEqual(resteDe(e, Object.assign({}, e)), null);
});
test("même spectacle ailleurs : retiré seulement si tous ses jours et son heure sont couverts", () => {
  const b = reunir(suite("2026-12-22", 6).map((d) => tm(d, "20:00")), fold, []).items[0], x = (d, t, p) => Object.assign({}, tm(d, t), { id: "dt-" + d + t, source: "datatourisme" }, p), vieux = [];
  const r = sansDoublons([b, x("2026-12-24", "20:00"), x("2026-12-24", "15:00"), x("2027-01-15", "20:00"), x("2026-12-25", "20:00", champs(suite("2026-12-25", 9)))], voisins, fold, (m, e) => vieux.push(e.id));
  assert.deepStrictEqual(vieux, ["dt-2026-12-2420:00"]); assert.strictEqual(r.items.length, 4);
});

test("fiche « toutes dates » + fiche « une date » : chaque jour une seule fois, aucune date perdue", () => {
  const { sansRepetition } = require("../representations.js"), v = [];
  const m = Object.assign({}, oa, { id: "m", city: "x" }, champs(suite("2026-12-26", 5)), { horaires: { debut: "20:00" } }), u = (id, d, t) => Object.assign({}, oa, { id, city: "x", date: d, time: t });
  const m2 = Object.assign({}, m, { id: "m2" }, champs(suite("2026-12-29", 5)));
  const r = sansRepetition([m, u("a", "2026-12-28", "20:00"), u("b", "2026-12-28", "15:00"), u("c", "2027-01-09", "20:00"), m2], fold, (k, e) => v.push(e.id)).items;
  assert.deepStrictEqual(v, ["a"]); assert.deepStrictEqual(tous(r), [...suite("2026-12-26", 8).map((d) => d + " 20:00"), "2026-12-28 15:00", "2027-01-09 20:00"].sort());
});

test("source à moitié en panne : ancien fichier gardé ; petite baisse ou premier lancement : accepté", () => {
  const { tropPauvre } = require("../representations.js"), f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "tp-")), "x.json"), l = suite("2026-12-23", 50).map((d) => tm(d, "20:00")), t = Date.parse("2026-12-22T12:00:00Z"), dit = [];
  assert.strictEqual(tropPauvre(f, l, 0.9, (x) => dit.push(x), t), false); fs.writeFileSync(f, JSON.stringify(l));
  assert.strictEqual(tropPauvre(f, l.slice(0, 46), 0.9, (x) => dit.push(x), t), false); assert.strictEqual(dit.length, 0);
  assert.strictEqual(tropPauvre(f, l.slice(0, 30), 0.9, (x) => dit.push(x), t), true); assert(/ancien fichier conservé/.test(dit[0]));
  assert.strictEqual(tropPauvre(f, l.slice(25), 0.9, () => {}, t + 26 * 86400000), false); // les jours passés ne comptent pas
});

// faux Ticketmaster : 3 500 séances en 60 jours, et comme le vrai, jamais plus de 1 000 par recherche
(async () => {
  const deb = Date.now() + 3600000, S = Array.from({ length: 3500 }, (_, i) => { const d = new Date(deb + i * 59 * 86400000 / 3500), iso = d.toISOString();
    return { t: +d, ev: { id: "e" + i, name: "Piece " + (i % 90), dates: { start: { localDate: iso.slice(0, 10), localTime: "20:00:00" } }, classifications: [{ segment: { name: "Arts & Theatre" }, genre: { name: "Theatre" } }], _embedded: { venues: [{ name: "Salle " + (i % 90), location: { latitude: "48.8" + String(i % 90).padStart(3, "0"), longitude: "2.35" } }] } } }; });
  let panne = false; const srv = http.createServer((q, res) => { if (panne && --panne < 1) { panne = 1; res.statusCode = 500; return res.end("{}"); } const u = new URL(q.url, "http://x"), g = (k) => u.searchParams.get(k); let l = [];
    if (g("classificationName") === "arts & theatre" && g("latlong").startsWith("48.85")) l = S.filter((s) => s.t >= Date.parse(g("startDateTime")) && s.t <= Date.parse(g("endDateTime")));
    const p = +g("page"); if (p * 200 >= 1000) { res.statusCode = 400; return res.end("{}"); }
    res.end(JSON.stringify({ _embedded: { events: l.slice(p * 200, p * 200 + 200).map((s) => s.ev) }, page: { totalElements: l.length, totalPages: Math.ceil(l.length / 200) } })); }).listen(0);
  await new Promise((r) => srv.once("listening", r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tm-")), rac = path.join(__dirname, "..");
  fs.copyFileSync(path.join(rac, "app.js"), path.join(dir, "app.js"));
  const lance = () => new Promise((r) => spawn(process.execPath, [path.join(rac, "ticketmaster-sync.js")], { cwd: dir, env: Object.assign({}, process.env, { TICKETMASTER_KEY: "x", TM_BASE: "http://127.0.0.1:" + srv.address().port }), stdio: "inherit" }).on("close", r));
  assert.strictEqual(await lance(), 0);
  const rap = fs.readFileSync(path.join(dir, "ticketmaster-report.txt"), "utf8"), res = JSON.parse(fs.readFileSync(path.join(dir, "ticketmaster-events.json"), "utf8"));
  test("robot Ticketmaster : au-delà de 1 000 résultats, tout est lu", () => { assert(/événements distincts : 3500/.test(rap)); assert(/recherches incomplètes : 0/.test(rap));
    const att = new Set(S.map((s) => s.ev.name + s.ev.dates.start.localDate)), eu = new Set(res.flatMap((e) => joursDe(e).map((d) => e.title + d))); assert.strictEqual(eu.size, att.size); });
  const avant = fs.readFileSync(path.join(dir, "ticketmaster-events.json"), "utf8"); panne = 14; assert.strictEqual(await lance(), 0); srv.close();
  test("robot Ticketmaster : panne au milieu de la lecture, l'ancien fichier complet est gardé", () => {
    assert.strictEqual(fs.readFileSync(path.join(dir, "ticketmaster-events.json"), "utf8"), avant); assert(/ancien fichier conservé/.test(fs.readFileSync(path.join(dir, "ticketmaster-report.txt"), "utf8"))); });
  console.log(n + " tests réussis");
})().catch((e) => { console.error(e); process.exit(1); });
