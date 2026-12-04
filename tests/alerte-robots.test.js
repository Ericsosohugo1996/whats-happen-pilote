// Tests automatiques de alerte-robots.js (lot 2B) — GitHub simulé, aucun accès réseau.
// Lancer :  node tests/alerte-robots.test.js
"use strict";
const assert = require("assert");
const A = require("../alerte-robots.js");

const NOW = Date.parse("2026-12-05T09:00:00Z");
const ilYa = (h) => new Date(NOW - h * 3600 * 1000).toISOString();

// GitHub simulé : dernière réussite de chaque robot, dernier commit DataTourisme, issues
function github(o) {
  o = o || {};
  const g = { issues: (o.issues || []).map((x, i) => Object.assign({ number: 100 + i, state: "open" }, x)), ecrits: [], label: !!o.label };
  const dernier = Object.assign({}, o.dernier); // fichier -> heures depuis la dernière réussite (absent = 2 h)
  g.fetch = async (url, req) => {
    req = req || {};
    const meth = req.method || "GET";
    const p = url.replace("https://api.github.com/repos/moi/depot", "");
    const rep = (x, st) => ({ ok: (st || 200) < 400, status: st || 200, json: async () => x });
    let m;
    if (meth !== "GET") g.ecrits.push(meth + " " + p + (req.body ? " " + req.body : ""));
    if ((m = /^\/actions\/workflows\/([^/]+)\/runs\?status=success/.exec(p))) {
      const f = m[1];
      if (f === "weekend-push.yml") return rep({ workflow_runs: (o.weekend || []).map((x) => ({ updated_at: ilYa(x.h), display_title: x.titre })) });
      const h = f in dernier ? dernier[f] : 2;
      return rep({ workflow_runs: h == null ? [] : [{ updated_at: ilYa(h) }] });
    }
    if (p.startsWith("/commits?path=datatourisme-events.json")) return rep([{ commit: { committer: { date: ilYa(o.dtHeures == null ? 6 : o.dtHeures) } } }]);
    if (p.startsWith("/actions/runs?event=workflow_dispatch")) return rep({ workflow_runs: o.planificateurMort ? [] : [{ created_at: ilYa(1), actor: { login: "moi" }, triggering_actor: { login: "moi" } }] });
    if (p === "/labels/alerte-robot") return g.label ? rep({ name: "alerte-robot" }) : rep({}, 404);
    if (p === "/labels" && meth === "POST") { g.label = true; return rep({}, 201); }
    if (p.startsWith("/issues?state=open&labels=alerte-robot")) return rep(g.issues.filter((i) => i.state === "open"));
    if (p === "/issues" && meth === "POST") { const b = JSON.parse(req.body); g.issues.push({ number: 200 + g.issues.length, title: b.title, state: "open", body: b.body }); return rep({}, 201); }
    if ((m = /^\/issues\/(\d+)\/comments$/.exec(p))) return rep({}, 201);
    if ((m = /^\/issues\/(\d+)$/.exec(p)) && meth === "PATCH") { g.issues.find((i) => i.number === +m[1]).state = "closed"; return rep({}); }
    throw new Error("appel inattendu : " + meth + " " + p);
  };
  return g;
}
async function lance(g, dryRun) {
  global.fetch = g.fetch;
  const logs = [];
  const r = await A.main({ token: "t", repo: "moi/depot", now: NOW, dryRun: !!dryRun, log: (s) => logs.push(s) });
  return Object.assign(r, { logs });
}
const RECENT_WEEKEND = [{ h: 40, titre: "Ton week-end — envoi réel" }];

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("tout est à l'heure : aucune issue ; l'étiquette « alerte-robot » est créée la 1re fois", async () => {
  const g = github({ weekend: RECENT_WEEKEND });
  const r = await lance(g);
  assert.deepStrictEqual(r.actions, []);
  assert.deepStrictEqual(g.ecrits.map((x) => x.split(" ").slice(0, 2).join(" ")), ["POST /labels"]);
});

test("Événements de Paris sans réussite depuis 40 h : UNE issue ouverte (titre, étiquette, dernière réussite en heure de Paris)", async () => {
  const g = github({ label: true, dernier: { "paris-events.yml": 40 }, weekend: RECENT_WEEKEND });
  const r = await lance(g);
  assert.deepStrictEqual(r.actions, ["OUVRIR  ⚠️ Robot en retard : Événements officiels de Paris"]);
  const iss = g.issues[0];
  assert.strictEqual(iss.title, "⚠️ Robot en retard : Événements officiels de Paris");
  assert.ok(/40 heures/.test(iss.body) && /heure de Paris/.test(iss.body) && /paris-events.yml/.test(iss.body));
  assert.ok(g.ecrits.some((x) => /"labels":\["alerte-robot"\]/.test(x)));
  // le lendemain, toujours en retard : pas de 2e issue (pas de rappel quotidien)
  const r2 = await lance(g);
  assert.deepStrictEqual(r2.actions, []); assert.strictEqual(g.issues.length, 1);
});

test("35 h : pas encore d'alerte (seuil 36 h)", async () => {
  const r = await lance(github({ label: true, dernier: { "paris-events.yml": 35 }, weekend: RECENT_WEEKEND }));
  assert.deepStrictEqual(r.actions, []);
});

test("la source repart : l'issue est commentée puis fermée", async () => {
  const g = github({ label: true, weekend: RECENT_WEEKEND, issues: [{ title: "⚠️ Robot en retard : Soirées et concerts (Shotgun)" }] });
  const r = await lance(g);
  assert.deepStrictEqual(r.actions, ["FERMER  ⚠️ Robot en retard : Soirées et concerts (Shotgun)"]);
  assert.strictEqual(g.issues[0].state, "closed");
  assert.ok(g.ecrits.some((x) => /^POST \/issues\/100\/comments .*Revenu à la normale/.test(x)));
});

test("robots hebdomadaires et mensuels : délais adaptés (OSM 5 jours = normal ; Wikidata 40 jours = alerte)", async () => {
  const r = await lance(github({ label: true, dernier: { "osm-places.yml": 5 * 24, "wikidata-places.yml": 40 * 24 }, weekend: RECENT_WEEKEND }));
  assert.deepStrictEqual(r.actions, ["OUVRIR  ⚠️ Robot en retard : Lieux à ne pas manquer (Wikidata)"]);
});

test("« Ton week-end » : seuls les envois réels comptent (un essai à blanc récent ne cache pas un envoi manqué)", async () => {
  const r = await lance(github({ label: true, weekend: [{ h: 3, titre: "Ton week-end — essai à blanc" }, { h: 9 * 24, titre: "Ton week-end — envoi réel" }] }));
  assert.deepStrictEqual(r.actions, ["OUVRIR  ⚠️ Robot en retard : Notification « Ton week-end »"]);
});

test("« Ton week-end » : un ancien envoi sans « envoi réel » dans le titre compte (envoi du 03/12) ; seul un essai à blanc est ignoré", async () => {
  const r = await lance(github({ label: true, weekend: [{ h: 2, titre: "Ton week-end — essai à blanc" }, { h: 36, titre: "Notification « Ton week-end »" }] }));
  assert.deepStrictEqual(r.actions, []);
  assert.strictEqual(r.etats.find((e) => /week-end/.test(e.nom)).heures, 36);
  // un essai à blanc seul, sans aucun envoi : toujours en retard
  const r2 = await lance(github({ label: true, weekend: [{ h: 2, titre: "Ton week-end — essai à blanc" }] }));
  assert.deepStrictEqual(r2.actions, ["OUVRIR  ⚠️ Robot en retard : Notification « Ton week-end »"]);
});

test("DataTourisme (Cloudflare) : dernier commit du fichier il y a 40 h -> alerte ; planificateur sans lancement depuis 36 h -> alerte", async () => {
  const r = await lance(github({ label: true, dtHeures: 40, planificateurMort: true, weekend: RECENT_WEEKEND }));
  assert.deepStrictEqual(r.actions.sort(), ["OUVRIR  ⚠️ Robot en retard : DataTourisme (Worker Cloudflare)", "OUVRIR  ⚠️ Robot en retard : Planificateur Cloudflare (whazup-planificateur)"]);
});

test("test à blanc (dry_run) : affiche ce qui serait fait, n'écrit rien sur GitHub", async () => {
  const g = github({ dernier: { "paris-events.yml": 50 }, weekend: RECENT_WEEKEND });
  const r = await lance(g, true);
  assert.deepStrictEqual(r.actions, ["OUVRIR  ⚠️ Robot en retard : Événements officiels de Paris"]);
  assert.deepStrictEqual(g.ecrits, []);
  assert.ok(r.logs.some((l) => /EN RETARD Événements officiels de Paris/.test(l)));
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
