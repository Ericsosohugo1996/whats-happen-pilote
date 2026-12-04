// Tests automatiques du Worker « whazup-planificateur » (lot 2B) — aucun accès réseau, aucun jeton.
// Lancer :  node tests/planificateur.test.js
// GitHub est simulé : la liste des exécutions de robots, et les lancements (workflow_dispatch).
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const FILE = path.join(__dirname, "..", "planificateur-worker.js");

function load(fetchImpl) {
  let src = fs.readFileSync(FILE, "utf8").replace("export default {", "const __worker = {");
  src += "\nmodule.exports = { passe, creneau, ROBOTS, planTexte, __worker };";
  const ctx = { module: { exports: {} }, console, Response, URL, Promise, fetch: fetchImpl || (() => { throw new Error("pas de réseau"); }) };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.module.exports;
}

// GitHub simulé
function github(opts) {
  opts = opts || {};
  const g = { runs: [], lances: [], appels: 0, introuvables: new Set(opts.introuvables || []), nextId: 1 };
  g.ajoute = (fichier, created, status, conclusion, titre) => g.runs.push({ id: g.nextId++, path: ".github/workflows/" + fichier, fichier, created_at: created, status, conclusion: conclusion || null, display_title: titre || fichier });
  g.fetch = async (url, o) => {
    g.appels++;
    o = o || {};
    assert.ok(url.startsWith("https://api.github.com/repos/ericsosohugo1996/whats-happen-pilote/"), "dépôt : " + url);
    assert.strictEqual(o.headers.Authorization, "Bearer JETON-DE-TEST");
    const p = url.slice("https://api.github.com/repos/ericsosohugo1996/whats-happen-pilote".length);
    const rep = (x, st) => ({ ok: (st || 200) < 400, status: st || 200, json: async () => x, text: async () => JSON.stringify(x) });
    let m;
    if (p.startsWith("/actions/runs?")) return rep({ workflow_runs: g.runs.slice().reverse().slice(0, 50) });
    if ((m = /^\/actions\/workflows\/([^/]+)\/runs\?per_page=30&created=(.+)$/.exec(p))) {
      if (g.introuvables.has(m[1])) return rep({ message: "Not Found" }, 404);
      const depuis = decodeURIComponent(m[2]).replace(">=", "");
      return rep({ workflow_runs: g.runs.filter((r) => r.fichier === m[1] && Date.parse(r.created_at) >= Date.parse(depuis)).reverse() }); // comme GitHub : comparaison de dates
    }
    if ((m = /^\/actions\/workflows\/([^/]+)\/dispatches$/.exec(p)) && o.method === "POST") {
      if (g.introuvables.has(m[1])) return rep({ message: "Not Found" }, 404);
      const body = JSON.parse(o.body);
      assert.strictEqual(body.ref, "main");
      g.lances.push({ fichier: m[1], quand: g.maintenant, inputs: body.inputs || null });
      const titre = m[1] === "weekend-push.yml" ? "Ton week-end — " + (body.inputs && body.inputs.dry_run === "false" ? "envoi réel" : "essai à blanc") : m[1];
      g.ajoute(m[1], g.maintenant.replace(/\.\d{3}Z$/, "Z"), "queued", null, titre); // GitHub : heure sans millisecondes
      return { ok: true, status: 204, json: async () => ({}), text: async () => "" };
    }
    throw new Error("appel inattendu : " + (o.method || "GET") + " " + p);
  };
  return g;
}
const ENV = { GITHUB_DISPATCH_TOKEN: "JETON-DE-TEST" };
async function passeA(g, iso) { g.maintenant = iso; const P = load(g.fetch); return P.passe(ENV, new Date(iso)); }

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
// vendredi 4 décembre 2026
const VEN = "2026-12-04";

test("avant l'heure (03:10 UTC) : rien n'est lancé", async () => {
  const g = github();
  const j = await passeA(g, VEN + "T03:10:00.000Z");
  assert.strictEqual(g.lances.length, 0); assert.deepStrictEqual(Array.from(j), []);
});

test("03:20 UTC : un seul robot du groupe « split-data » (le 1er de la liste : Événements officiels de Paris)", async () => {
  const g = github();
  await passeA(g, VEN + "T03:20:00.000Z");
  assert.deepStrictEqual(g.lances.map((l) => l.fichier), ["paris-events.yml"]);
});

test("groupe occupé (découpage en cours après l'envoi DataTourisme) : on attend, rien n'est lancé", async () => {
  const g = github();
  g.ajoute("split-data.yml", VEN + "T03:18:00Z", "in_progress");
  await passeA(g, VEN + "T03:20:00.000Z");
  assert.strictEqual(g.lances.length, 0);
});

test("robot déjà passé depuis son heure (horaire GitHub gardé en secours) : pas relancé, on passe au suivant", async () => {
  const g = github();
  g.ajoute("paris-events.yml", VEN + "T03:25:00Z", "completed", "success");
  await passeA(g, VEN + "T03:40:00.000Z");
  assert.deepStrictEqual(g.lances.map((l) => l.fichier), ["ticketmaster-events.yml"]);
});

test("échec : relancé (2e essai) ; après 3 échecs dans la journée : abandon, le suivant passe", async () => {
  const g = github();
  g.ajoute("paris-events.yml", VEN + "T03:20:00Z", "completed", "failure");
  let j = await passeA(g, VEN + "T03:30:00.000Z");
  assert.deepStrictEqual(g.lances.map((l) => l.fichier), ["paris-events.yml"]);
  assert.ok(j.some((l) => /essai 2/.test(l)));
  g.runs.forEach((r) => { r.status = "completed"; r.conclusion = "failure"; });
  g.ajoute("paris-events.yml", VEN + "T03:35:00Z", "completed", "failure");
  j = await passeA(g, VEN + "T03:50:00.000Z");
  assert.deepStrictEqual(g.lances.map((l) => l.fichier), ["paris-events.yml", "ticketmaster-events.yml"]);
  assert.ok(j.some((l) => /3 échecs/.test(l)));
});

test("lundi : Brocantes (groupe à part) ET Événements de Paris partent au même passage", async () => {
  const g = github();
  await passeA(g, "2026-12-07T03:20:00.000Z");
  assert.deepStrictEqual(g.lances.map((l) => l.fichier).sort(), ["build-paris-brocantes.yml", "paris-events.yml"]);
});

test("1er et 2 du mois : Wikidata le 1er, Bars OpenStreetMap le 2 ; dimanche : Lieux OSM et Photos des villes dans la file", async () => {
  let g = github(); await passeA(g, "2027-01-01T03:20:00.000Z");
  assert.ok(g.lances.some((l) => l.fichier === "wikidata-places.yml")); assert.ok(!g.lances.some((l) => l.fichier === "bars-sympa.yml"));
  g = github(); await passeA(g, "2027-01-02T03:20:00.000Z");
  assert.ok(g.lances.some((l) => l.fichier === "bars-sympa.yml"));
  const P = load();
  assert.ok(P.creneau(P.ROBOTS.find((r) => r.fichier === "osm-places.yml"), new Date("2026-12-06T04:00:00Z")), "dimanche");
  assert.strictEqual(P.creneau(P.ROBOTS.find((r) => r.fichier === "osm-places.yml"), new Date("2026-12-05T04:00:00Z")), null, "samedi");
});

test("nuit complète simulée (passages toutes les 10 min, chaque robot dure 6 min) : chaque robot une seule fois, jamais deux du même groupe en même temps", async () => {
  const g = github();
  g.ajoute("split-data.yml", VEN + "T02:47:00Z", "completed", "success"); // découpage après l'envoi DataTourisme
  for (let t = Date.parse(VEN + "T03:00:00Z"); t <= Date.parse(VEN + "T10:00:00Z"); t += 10 * 60000) {
    const iso = new Date(t).toISOString();
    // GitHub : les robots lancés il y a plus de 6 minutes ont fini (réussite)
    for (const r of g.runs) if (r.status !== "completed" && Date.parse(r.created_at) + 6 * 60000 <= t) { r.status = "completed"; r.conclusion = "success"; }
    const enCours = g.runs.filter((r) => r.status !== "completed");
    await passeA(g, iso);
    const nouveaux = g.runs.filter((r) => r.status !== "completed" && !enCours.includes(r));
    const split = enCours.concat(nouveaux).filter((r) => !/brocantes|wikidata|bars-sympa|alerte|weekend/.test(r.fichier));
    assert.ok(split.length <= 1, "deux robots split-data en même temps à " + iso);
  }
  const quotidiens = ["paris-events.yml", "ticketmaster-events.yml", "openagenda-events.yml", "shotgun-events.yml", "place-photos.yml", "dt-photos.yml", "og-photos.yml", "city-pages.yml", "photo-cache.yml", "alerte-robots.yml"];
  assert.deepStrictEqual(g.lances.map((l) => l.fichier), quotidiens, "ordre et nombre");
  const h = (f) => g.lances.find((l) => l.fichier === f).quand.slice(11, 16);
  assert.strictEqual(h("paris-events.yml"), "03:20");
  assert.ok(h("og-photos.yml") <= "04:40", "toutes les sources et photos avant 04:40 UTC (05:40 à Paris) : " + h("og-photos.yml"));
  assert.strictEqual(h("city-pages.yml"), "06:00");
  assert.strictEqual(h("alerte-robots.yml"), "09:00");
  assert.deepStrictEqual(g.lances.find((l) => l.fichier === "alerte-robots.yml").inputs, { dry_run: "false" });
});

test("jeudi 16:20 UTC : « Ton week-end » en envoi réel ; un essai à blanc du jour ne bloque pas ; un envoi réel déjà fait, si", async () => {
  let g = github();
  g.ajoute("weekend-push.yml", "2026-12-10T16:21:00Z", "completed", "success", "Ton week-end — essai à blanc");
  await passeA(g, "2026-12-10T16:30:00.000Z");
  assert.deepStrictEqual(g.lances.filter((l) => l.fichier === "weekend-push.yml").map((l) => l.inputs), [{ dry_run: "false", only_uid: "" }]);
  g = github();
  g.ajoute("weekend-push.yml", "2026-12-10T16:23:00Z", "completed", "success", "Ton week-end — envoi réel");
  await passeA(g, "2026-12-10T16:30:00.000Z");
  assert.ok(!g.lances.some((l) => l.fichier === "weekend-push.yml"));
  g = github(); await passeA(g, "2026-12-11T16:30:00.000Z"); // vendredi : rien
  assert.ok(!g.lances.some((l) => l.fichier === "weekend-push.yml"));
});

test("robot absent de main (branche pas encore fusionnée) : signalé dans le journal, les autres continuent", async () => {
  const g = github({ introuvables: ["alerte-robots.yml"] });
  const j = await passeA(g, VEN + "T09:00:00.000Z");
  assert.ok(j.some((l) => /alerte-robots.yml : robot introuvable/.test(l)));
  assert.ok(g.lances.some((l) => l.fichier === "paris-events.yml"));
});

test("sans le secret GITHUB_DISPATCH_TOKEN : rien n'est appelé", async () => {
  const g = github(); const P = load(g.fetch);
  const j = await P.passe({}, new Date(VEN + "T05:00:00Z"));
  assert.strictEqual(g.appels, 0); assert.ok(/absent/.test(j[0]));
});

test("adresse du Worker : affiche le programme sans appeler GitHub ; déclencheur : un passage", async () => {
  const g = github(); const P = load(g.fetch);
  const res = await P.__worker.fetch({ url: "https://whazup-planificateur.workers.dev/" }, ENV);
  const txt = await res.text();
  assert.ok(/prêt/.test(txt) && /paris-events.yml/.test(txt)); assert.strictEqual(g.appels, 0);
  g.maintenant = VEN + "T03:20:00.000Z";
  const jobs = []; await P.__worker.scheduled({ scheduledTime: Date.parse(g.maintenant) }, ENV, { waitUntil: (p) => jobs.push(p) }); await Promise.all(jobs);
  assert.deepStrictEqual(g.lances.map((l) => l.fichier), ["paris-events.yml"]);
});

test("aucun appel ne modifie le dépôt (seulement lectures et lancements de robots)", async () => {
  const g = github(); const methodes = new Set();
  const f = g.fetch; g.fetch = async (u, o) => { methodes.add((o && o.method) || "GET"); return f(u, o); };
  for (const h of ["03:20", "06:00", "09:00"]) await passeA(g, VEN + "T" + h + ":00.000Z");
  assert.deepStrictEqual([...methodes].sort(), ["GET", "POST"]);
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
