// Tests automatiques de l'outil de contrôle des photos (outils/controle-humain.js) — aucun accès réseau, aucun navigateur.
// Lancer :  node tests/controle-humain.test.js
// L'outil est copié dans un dossier temporaire avec de fausses villes ; le réseau, Playwright et la date sont simulés.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert"), { spawnSync } = require("child_process");
const OUTIL = path.join(__dirname, "..", "outils", "controle-humain.js");

const FAUX = `
const fs = require("fs"), Vrai = Date, jour = process.env.JOUR;
global.Date = class extends Vrai { constructor(...a) { super(...(a.length ? a : [jour + "T12:00:00Z"])); } };
const st = global.setTimeout; global.setTimeout = (f) => st(f, 0);
const JPG = Buffer.from("ffd8ffe000104a464946", "hex"), regles = JSON.parse(process.env.RESEAU || "{}");
global.fetch = async (u) => {
  fs.appendFileSync(process.env.JOURNAL, u + "\\n");
  const r = regles[Object.keys(regles).find((k) => String(u).includes(k))];
  if (r === "bloque") throw new Error("fetch failed");
  if (r === "pdf") return new Response("%PDF-1.7 faux");
  if (typeof r === "number") return new Response("", { status: r });
  return new Response(JPG);
};`;
const PLAYWRIGHT = `exports.chromium = { launch: async () => ({ newPage: async () => ({ goto() {}, waitForTimeout() {}, screenshot() {} }), close() {} }) };`;

function site(villes) {
  const R = fs.mkdtempSync(path.join(os.tmpdir(), "controle-")), j = (f, d) => { fs.mkdirSync(path.dirname(path.join(R, f)), { recursive: true }); fs.writeFileSync(path.join(R, f), JSON.stringify(d)); };
  const s = { R, j, lire: (f) => JSON.parse(fs.readFileSync(path.join(R, f), "utf8")), villes };
  s.ecrire = () => {
    j("data/photos-verifiees/_etat.json", { ordre: Object.keys(villes), faites: Object.fromEntries(Object.keys(villes).map((k) => [k, "2026-12-15T00:00:00Z"])), prochain: 0 });
    for (const [k, items] of Object.entries(villes)) j("data/photos-verifiees/" + k + ".json", { ville: k, items });
  };
  s.ecrire(); j("photos-refusees.json", {});
  fs.mkdirSync(path.join(R, "outils")); fs.copyFileSync(OUTIL, path.join(R, "outils/controle-humain.js"));
  fs.mkdirSync(path.join(R, "node_modules/playwright"), { recursive: true }); fs.writeFileSync(path.join(R, "node_modules/playwright/index.js"), PLAYWRIGHT);
  fs.writeFileSync(path.join(R, "faux.js"), FAUX);
  s.lancer = (jour, args, reseau) => {
    const J = path.join(R, "journal.txt"); fs.writeFileSync(J, "");
    const r = spawnSync(process.execPath, ["-r", path.join(R, "faux.js"), path.join(R, "outils/controle-humain.js"), ...args], { cwd: R, encoding: "utf8", env: { ...process.env, JOUR: jour, JOURNAL: J, RESEAU: JSON.stringify(reseau || {}) } });
    assert.strictEqual(r.status, 0, r.stderr); s.appels = fs.readFileSync(J, "utf8").split("\n").filter(Boolean); return r.stdout;
  };
  let n = 0;
  s.lot = (jour, reseau, max) => { s.dir = "lot" + (++n); s.sortie = s.lancer(jour, ["planche", "lot", s.dir, String(max || 300)], reseau); return s.lire(s.dir + "/a-controler.json"); };
  s.decider = (jour, ...a) => s.lancer(jour, ["decider", s.dir, ...a]);
  return s;
}
const wm = (nom) => ({ file: nom + ".jpg", u: "https://upload.wikimedia.org/wikipedia/commons/a/ab/" + nom + ".jpg", titre: nom });
const dt = (nom, hote) => ({ file: "datatourisme:" + nom, u: "https://" + hote + "/" + nom + ".jpg", titre: nom });
const ids = (l) => l.map((x) => x.ville + "/" + x.id);
const tests = [], test = (nom, f) => tests.push([nom, f]);

test("12 villes avec un doute chacune : les villes suivantes passent dès le lendemain", () => {
  const v = {}; for (let i = 1; i <= 12; i++) v["v" + i] = { a: wm("Lieu" + i) };
  const s = site(v), l1 = s.lot("2026-12-01"); assert.strictEqual(new Set(l1.map((x) => x.ville)).size, 10);
  s.decider("2026-12-01", "revoir=" + l1.map((x) => x.n).join());
  assert.deepStrictEqual(ids(s.lot("2026-12-02")), ["v11/a", "v12/a"]);
});
test("un doute revient après 30 jours, ou tout de suite avec « attente »", () => {
  const s = site({ v1: { a: wm("A") } }); s.lot("2026-12-01"); s.decider("2026-12-01", "revoir=1");
  assert.strictEqual(s.lot("2026-12-30").length, 0); assert.strictEqual(s.lot("2026-12-31").length, 1);
  s.lancer("2026-12-02", ["planche", "attente", "att"]); assert.strictEqual(s.lire("att/a-controler.json").length, 1);
});
test("image non chargée : en attente, jamais refusée, réessayée après 7 jours, derrière les nouvelles", () => {
  const s = site({ v1: { a: dt("a", "bloque.fr") }, v2: {} }); s.lot("2026-12-01", { "bloque.fr": "bloque" }); s.decider("2026-12-01", "refus=1:vide");
  assert.strictEqual(s.lire("photos-controlees/_attente.json").v1.a.motif, "non-chargee"); assert.deepStrictEqual(s.lire("photos-refusees.json"), {});
  s.villes.v2.b = wm("B"); s.ecrire();
  assert.deepStrictEqual(ids(s.lot("2026-12-07")), ["v2/b"]); assert.deepStrictEqual(ids(s.lot("2026-12-08")), ["v2/b", "v1/a"]); s.decider("2026-12-08");
  assert.strictEqual(s.lire("photos-controlees/v1.json").valide.a, "datatourisme:a"); assert.deepStrictEqual(s.lire("photos-controlees/_attente.json"), {});
});
test("plus de 40 images non chargées : elles tournent, aucune n'est oubliée", () => {
  const items = {}; for (let i = 0; i < 90; i++) items["i" + i] = dt("i" + i, "bloque.fr");
  const s = site({ v1: items }), non = { "bloque.fr": "bloque" }, vus = new Set(); s.lot("2026-12-01", non); s.decider("2026-12-01");
  for (const j of ["08", "09", "10"]) { const l = s.lot("2026-12-" + j, non); assert.ok(l.length <= 40); l.forEach((x) => vus.add(x.id)); s.decider("2026-12-" + j); }
  assert.strictEqual(vus.size, 90);
});
test("un site bloqué n'est pas attendu à chaque photo", () => {
  const items = {}; for (let i = 0; i < 20; i++) items["i" + i] = dt("i" + i, "bloque.fr"); items.ok = dt("ok", "ouvert.fr");
  const s = site({ v1: items }), l = s.lot("2026-12-01", { "bloque.fr": "bloque" });
  assert.strictEqual(s.appels.filter((u) => u.includes("bloque.fr")).length, 2); assert.ok(l.find((x) => x.id === "ok").img);
});
test("Wikimedia : serveur de vignettes, puis adresse du robot si la vignette n'existe pas", () => {
  const s = site({ v1: { a: wm("Église d'Ay"), p: { file: "https://ot.fr/x.jpg", u: "https://ot.fr/x.jpg", titre: "P" } } });
  s.lot("2026-12-01"); assert.ok(s.appels[0].startsWith("https://thumb.wikimedia.org/wikipedia/commons/thumb/")); assert.ok(s.appels[0].includes("/330px-")); assert.deepStrictEqual(s.appels.slice(1), ["https://ot.fr/x.jpg"]);
  const l = s.lot("2026-12-01", { "thumb.wikimedia.org": 404 }); assert.ok(s.appels[1].startsWith("https://upload.wikimedia.org/")); assert.ok(l[0].img);
});
test("un PDF n'est pas une image : en attente, jamais validé", () => {
  const s = site({ v1: { a: dt("a", "pdf.fr") } }), l = s.lot("2026-12-01", { "pdf.fr": "pdf" }); assert.strictEqual(l[0].img, null); s.decider("2026-12-01");
  assert.ok(!fs.existsSync(path.join(s.R, "photos-controlees/v1.json")));
});
test("photo remplacée par le robot : elle redevient nouvelle", () => {
  const s = site({ v1: { a: wm("A") } }); s.lot("2026-12-01"); s.decider("2026-12-01", "revoir=1"); s.villes.v1.a = wm("Autre"); s.ecrire();
  assert.strictEqual(s.lot("2026-12-02").length, 1);
});
test("refus et validations : enregistrés comme avant", () => {
  const s = site({ v1: { a: wm("A"), b: wm("B") } }); s.lot("2026-12-01"); s.decider("2026-12-01", "refus=2:carte");
  assert.deepStrictEqual(s.lire("photos-controlees/v1.json").valide, { a: "A.jpg" }); assert.deepStrictEqual(s.lire("photos-refusees.json").lieux, { "B.jpg": ["B"] });
});
test("tracé GPS ou PDF reconnu à son adresse : écarté, jamais présenté, ni validé ni refusé", () => {
  const s = site({ v1: { a: { ...dt("a", "ot.fr"), u: "https://ot.fr/tour.gpx" }, b: { ...dt("b", "ot.fr"), u: "https://ot.fr/plan.PDF?v=2" }, c: dt("c", "ot.fr") } });
  assert.deepStrictEqual(ids(s.lot("2026-12-01")), ["v1/c"]); assert.ok(s.appels.every((u) => u.endsWith("/c.jpg"))); s.decider("2026-12-01");
  assert.deepStrictEqual(s.lire("photos-controlees/v1.json").valide, { c: "datatourisme:c" }); assert.deepStrictEqual(s.lire("photos-refusees.json"), {});
  const e = s.lancer("2026-12-01", ["etat"]); assert.ok(e.includes("1 ville(s) terminée(s) sur 1")); assert.ok(e.includes("introuvables 0 · pas une photo 2"));
});
test("page absente : écartée au 3e constat, jamais refusée, et nouvelle si le robot change l'adresse", () => {
  const s = site({ v1: { a: dt("a", "ot.fr") } }), non = { "ot.fr": 404 };
  for (const j of ["01", "08", "15"]) { assert.strictEqual(s.lot("2026-12-" + j, non).length, 1); s.decider("2026-12-" + j); }
  assert.strictEqual(s.lot("2026-12-31", non).length, 0); assert.deepStrictEqual(s.lire("photos-refusees.json"), {}); assert.ok(!fs.existsSync(path.join(s.R, "photos-controlees/v1.json")));
  assert.ok(s.lancer("2026-12-31", ["etat"]).includes("introuvables 1 · pas une photo 0"));
  s.lancer("2026-12-31", ["planche", "introuvables", "intr"]); assert.ok(s.lire("intr/a-controler.json")[0].img);
  s.villes.v1.a = { ...dt("a", "ot.fr"), u: "https://ot.fr/neuve.jpg" }; s.ecrire(); assert.strictEqual(s.lot("2026-12-31").length, 1);
});
test("un seul constat d'absence par jour ; un site bloqué ne compte jamais", () => {
  const s = site({ v1: { a: dt("a", "ot.fr") } }), att = (jour, r) => { s.dir = "att" + Math.random(); s.lancer(jour, ["planche", "attente", s.dir], r); s.decider(jour); };
  s.lot("2026-12-01", { "ot.fr": 404 }); s.decider("2026-12-01"); att("2026-12-01", { "ot.fr": 404 }); att("2026-12-01", { "ot.fr": 404 });
  for (const j of ["02", "03", "04"]) att("2026-12-" + j, { "ot.fr": "bloque" }); att("2026-12-05", { "ot.fr": 500 });
  assert.strictEqual(s.lire("photos-controlees/_attente.json").v1.a.absences, 1);
});
test("Wikimedia : vignette absente mais site principal bloqué, ce n'est pas une absence", () => {
  const s = site({ v1: { a: wm("A") } }); s.lot("2026-12-01", { "thumb.wikimedia.org": 404, "upload.wikimedia.org": "bloque" }); s.decider("2026-12-01");
  assert.strictEqual(s.lire("photos-controlees/_attente.json").v1.a.absences, undefined);
});
test("ville terminée : seulement quand il ne reste rien à contrôler", () => {
  const s = site({ v1: { a: wm("A") }, v2: { b: wm("B") } }); s.lot("2026-12-01"); s.decider("2026-12-01", "revoir=2");
  assert.ok(s.lancer("2026-12-01", ["etat"]).includes("Tour national : 1 ville(s) terminée(s) sur 2"));
});

let ko = 0;
for (const [nom, f] of tests) try { f(); console.log("✓ " + nom); } catch (e) { ko++; console.log("✗ " + nom + "\n  " + e.message); }
console.log(ko ? ko + " test(s) en échec" : tests.length + " tests réussis"); process.exit(ko ? 1 : 0);
