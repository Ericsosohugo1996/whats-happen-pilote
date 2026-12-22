// Tests automatiques de paris-events-sync.js (« Que faire à Paris », lot 2C bis) — aucun accès réseau.
// Lancer :  node tests/paris-events-sync.test.js
// Le script est lancé tel quel dans un dossier temporaire ; l'horloge et l'API sont simulées.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), assert = require("assert"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");

// séances au format de la source : heure de Paris écrite avec un décalage faux (+02:00 en hiver), comme dans les vraies données
const occ = (days, a, b) => days.map((d) => d + "T" + a + ":00+02:00_" + d + "T" + b + ":00+02:00").join(";");
const range = (a, b) => { const out = []; for (let d = new Date(a + "T12:00:00Z"); d.toISOString().slice(0, 10) <= b; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10)); return out; };
const base = (id, title, extra) => Object.assign({ id, title, lat_lon: { lat: 48.85, lon: 2.35 }, address_name: "Lieu", address_zipcode: "75001", address_city: "Paris", price_type: "gratuit" }, extra);
const ROWS = [
  // exemple réel : Village de Noël de Vincennes, tous les jours 10h00-19h30 du 04/12 au 24/12
  base(127145, "Village de Noël de Vincennes", { occurrences: occ(range("2026-12-04", "2026-12-24"), "10:00", "19:30"), date_start: "2026-12-04T11:00:00+01:00", date_end: "2026-12-24T20:30:00+01:00" }),
  // exemple réel exact : Marché des Créatrices, ven. 15-21 h, sam. 15-19 h, dim. 11-18 h
  base(128599, "Marché des Créatrices - édition de Noël 2026", { occurrences: "2026-12-04T15:00:00+02:00_2026-12-04T21:00:00+02:00;2026-12-05T15:00:00+02:00_2026-12-05T19:00:00+02:00;2026-12-06T11:00:00+02:00_2026-12-06T18:00:00+02:00" }),
  // marché du samedi matin, tous les samedis de décembre
  base(5001, "Marché bio du samedi", { occurrences: occ(["2026-12-05", "2026-12-12", "2026-12-19", "2026-12-26"], "08:00", "13:00") }),
  // concert unique en soirée qui finit après minuit
  base(5002, "Concert de minuit", { occurrences: "2026-12-10T21:00:00+02:00_2026-12-11T01:00:00+02:00" }),
  // exposition sans séances (dates à minuit, écrites avec un décalage faux)
  base(5003, "Exposition longue", { date_start: "2026-10-01T02:00:00+02:00", date_end: "2027-02-01T00:59:59+01:00" }), // forme réelle : « au dimanche 31 janvier 2027 »
  // séance d'aujourd'hui déjà finie à 18:00 : prochaine séance demain
  base(5004, "Atelier du matin", { occurrences: occ(["2026-12-04", "2026-12-05"], "09:00", "11:00") }),
  // tout est passé : écarté
  base(5005, "Spectacle terminé", { occurrences: occ(["2026-12-01"], "20:00", "22:00") }),
  // la source publie deux fois la même fiche : la seconde laisse ses identifiants à la première
  base(5006, "Visite guidée", { occurrences: occ(["2026-12-08"], "14:00", "16:00") }),
  base(5007, "Visite guidée", { occurrences: occ(["2026-12-08"], "14:00", "16:00") }),
];
// fichier de la veille (ancien format : identifiant daté)
const PREV = [
  { id: "pq-127145-2026-12-03", title: "Village de Noël de Vincennes", date: "2026-12-04", createdAt: 1000 },
  { id: "pq-5007-2026-12-08", title: "Visite guidée", date: "2026-12-08", createdAt: 3000 },
  { id: "pq-128599", title: "Marché des Créatrices", date: "2026-12-04", createdAt: 2000, anciensIds: ["pq-128599-2026-12-02"] },
];

function run(nowIso) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wz-pq-"));
  for (const f of ["paris-events-sync.js", "recurrence.js", "representations.js"]) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  fs.writeFileSync(path.join(dir, "rows.json"), JSON.stringify(ROWS));
  fs.writeFileSync(path.join(dir, "paris-events.json"), JSON.stringify(PREV));
  fs.writeFileSync(path.join(dir, "mock.js"),
    "const R=Date,F=new R(" + JSON.stringify(nowIso) + ").getTime();class D extends R{constructor(...a){if(a.length)super(...a);else super(F);}static now(){return F;}}global.Date=D;" +
    "global.fetch=async()=>({ok:true,status:200,json:async()=>JSON.parse(require('fs').readFileSync('rows.json','utf8'))});");
  // le script refuse d'écrire s'il y a moins de 50 fiches : on duplique des fiches neutres pour franchir ce seuil
  const rows = JSON.parse(fs.readFileSync(path.join(dir, "rows.json"), "utf8"));
  for (let i = 0; i < 60; i++) rows.push(base(9000 + i, "Remplissage " + i, { lat_lon: { lat: 48.8 + i / 1000, lon: 2.3 }, occurrences: occ(["2026-12-20"], "10:00", "11:00") }));
  fs.writeFileSync(path.join(dir, "rows.json"), JSON.stringify(rows));
  execFileSync(process.execPath, ["-r", "./mock.js", "paris-events-sync.js"], { cwd: dir, stdio: "pipe" });
  const out = JSON.parse(fs.readFileSync(path.join(dir, "paris-events.json"), "utf8"));
  fs.rmSync(dir, { recursive: true, force: true });
  const by = {}; for (const e of out) by[e.id] = e;
  return by;
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const NOW = "2026-12-04T17:00:00Z"; // vendredi 4 décembre 2026, 18:00 à Paris
let R; const get = () => (R = R || run(NOW));

test("Village de Noël de Vincennes : identifiant stable, du 04/12 au 24/12, 10:00-19:30 (heure annoncée, pas 09:00)", () => {
  const e = get()["pq-127145"];
  assert.ok(e, "fiche pq-127145");
  assert.strictEqual(e.date, "2026-12-04"); assert.strictEqual(e.time, "10:00");
  assert.strictEqual(e.dateDebut, "2026-12-04"); assert.strictEqual(e.dateFin, "2026-12-24"); assert.strictEqual(e.dateEnd, "2026-12-24");
  assert.deepStrictEqual(e.horaires, { debut: "10:00", fin: "19:30" });
  assert.strictEqual(e.jours, undefined);
  assert.deepStrictEqual(e.anciensIds, ["pq-127145-2026-12-03"]);
  assert.strictEqual(e.createdAt, 1000, "date d'ajout gardée (pas « nouveau » à tort)");
});
test("Marché des Créatrices : ven., sam., dim. jusqu'au 06/12, heure du jour (15:00 vendredi), horaires variables donc pas d'horaires communs", () => {
  const e = get()["pq-128599"];
  assert.strictEqual(e.date, "2026-12-04"); assert.strictEqual(e.time, "15:00");
  assert.strictEqual(e.dateFin, "2026-12-06"); assert.deepStrictEqual(e.jours, [0, 5, 6]);
  assert.strictEqual(e.horaires, undefined);
  assert.deepStrictEqual(e.anciensIds, ["pq-128599-2026-12-02"], "anciens identifiants de la veille repris");
});
test("Marché du samedi : jours [6], du 05/12 au 26/12, 08:00-13:00, date = samedi 05/12", () => {
  const e = get()["pq-5001"];
  assert.deepStrictEqual(e.jours, [6]); assert.strictEqual(e.periodes, undefined);
  assert.strictEqual(e.dateDebut, "2026-12-05"); assert.strictEqual(e.dateFin, "2026-12-26");
  assert.deepStrictEqual(e.horaires, { debut: "08:00", fin: "13:00" });
  assert.strictEqual(e.date, "2026-12-05"); assert.strictEqual(e.time, "08:00");
});
test("Concert qui finit après minuit : un seul jour (pas de date de fin)", () => {
  const e = get()["pq-5002"];
  assert.strictEqual(e.date, "2026-12-10"); assert.strictEqual(e.time, "21:00"); assert.strictEqual(e.dateFin, undefined);
});
test("Exposition sans séances : du jour au 31/01/2027 (pas le 01/02), sans heure", () => {
  const e = get()["pq-5003"];
  assert.strictEqual(e.date, "2026-12-04"); assert.strictEqual(e.time, "");
  assert.strictEqual(e.dateFin, "2027-01-31");
});
test("Séance du jour déjà finie : prochaine séance demain 09:00", () => {
  const e = get()["pq-5004"];
  assert.strictEqual(e.date, "2026-12-05"); assert.strictEqual(e.time, "09:00"); assert.strictEqual(e.dateFin, undefined);
});
test("Tout est passé : fiche écartée", () => { assert.strictEqual(get()["pq-5005"], undefined); });
test("Fiche publiée deux fois par la source : une seule, l'autre identifiant (et son ancien) gardés dans anciensIds", () => {
  const r = get();
  assert.ok(r["pq-5006"]); assert.strictEqual(r["pq-5007"], undefined);
  assert.deepStrictEqual(r["pq-5006"].anciensIds, ["pq-5007", "pq-5007-2026-12-08"]);
});
test("Aucun identifiant ne contient de date", () => {
  for (const id of Object.keys(get())) assert.ok(!/-\d{4}-\d{2}-\d{2}$/.test(id), id);
});

(async () => {
  let ko = 0;
  for (const t of tests) {
    try { await t.fn(); console.log("OK      " + t.name); }
    catch (e) { ko++; console.log("ÉCHEC   " + t.name + "\n        " + String(e.message).split("\n").join("\n        ")); }
  }
  console.log("\n" + (tests.length - ko) + "/" + tests.length + " tests réussis");
  process.exitCode = ko ? 1 : 0;
})();
