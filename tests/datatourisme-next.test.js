// Tests automatiques du robot DataTourisme (version suivante, lot 2C) — aucun accès réseau, aucune clé.
// Lancer :  node tests/datatourisme-next.test.js      (sortie : liste des tests, code de sortie 1 si un test échoue)
// Le robot est chargé tel quel ; l'horloge, GitHub et l'API DataTourisme sont simulés.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const FILE = path.join(__dirname, "..", "datatourisme-sync-worker.next.js");

// exemple EXACT renvoyé par l'API réelle (Marché du Vieux Pays : samedi et mercredi, 09:00-13:30, toute l'année 2026)
const TAKES_PLACE_AT = JSON.parse('[{"endDate":"2026-12-31","appliesOnDay":[{"label":{"@en":"Saturday","@fr":"Samedi"},"key":"Saturday"},{"label":{"@en":"Wednesday","@fr":"Mercredi"},"key":"Wednesday"}],"startTime":"09:00","endTime":"13:30","startDate":"2026-01-01"}]');

function load(nowIso, fetchImpl) {
  let src = fs.readFileSync(FILE, "utf8").replace("export default {", "const __worker = {");
  src += "\nmodule.exports = { daysFrom, recurrenceFromApi, parsePeriods, applyPeriods, nextOpening, parisIso, runHeures, __worker };";
  const Real = Date, fixed = new Real(nowIso).getTime();
  class FakeDate extends Real { constructor(...a) { if (a.length) super(...a); else super(fixed); } static now() { return fixed; } }
  const ctx = { module: { exports: {} }, Date: FakeDate, Intl, console, TextEncoder, TextDecoder, btoa, atob, URL, setTimeout, Promise, JSON, Math, fetch: fetchImpl || (() => { throw new Error("pas de réseau"); }) };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.module.exports;
}
const plain = (x) => JSON.parse(JSON.stringify(x)); // objets du bac à sable -> objets ordinaires (comparaisons)

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const NOW = "2026-12-04T02:45:00Z"; // vendredi 4 décembre 2026, 03:45 à Paris (2e passage du robot)

test("appliesOnDay sous forme d'objets {label, key} -> jours [3, 6] (mercredi, samedi)", () => {
  const W = load(NOW);
  assert.deepStrictEqual(plain(W.daysFrom(TAKES_PLACE_AT[0].appliesOnDay)), [3, 6]);
});

test("recurrenceFromApi sur l'exemple exact -> jours [3,6], horaires 09:00-13:30, période jusqu'au 2026-12-31", () => {
  const W = load(NOW);
  const r = plain(W.recurrenceFromApi(TAKES_PLACE_AT, W.parisIso(0)));
  assert.deepStrictEqual(r.jours, [3, 6]);
  assert.deepStrictEqual(r.horaires, { debut: "09:00", fin: "13:30" });
  assert.deepStrictEqual(r.periods, [["2026-01-01", "2026-12-31"]]);
});

test("événement complet : dateFin 2026-12-31, date = samedi 2026-12-05 (pas le vendredi 4)", () => {
  const W = load(NOW);
  const today = W.parisIso(0);
  const r = W.recurrenceFromApi(TAKES_PLACE_AT, today);
  const ev = { id: "dt-test", date: "" };
  ev.jours = r.jours; ev.horaires = r.horaires;
  W.applyPeriods(ev, r.periods, today);
  assert.strictEqual(today, "2026-12-04");
  assert.deepStrictEqual(plain(ev.jours), [3, 6]);
  assert.deepStrictEqual(plain(ev.horaires), { debut: "09:00", fin: "13:30" });
  assert.strictEqual(ev.dateDebut, "2026-01-01");
  assert.strictEqual(ev.dateFin, "2026-12-31");
  assert.strictEqual(ev.dateEnd, "2026-12-31");
  assert.strictEqual(ev.date, "2026-12-05");
});

// passage complet « heures » (runHeures) avec GitHub et l'API simulés : c'est le vrai chemin du robot
async function runHeuresWith(fileEvents) {
  let published = null;
  const fetchMock = async (url, opts) => {
    opts = opts || {};
    const json = (o) => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => o, text: async () => JSON.stringify(o) });
    if (url.startsWith("https://api.datatourisme.fr/")) {
      const city = /geo_distance=([\d.]+),([\d.]+)/.exec(url);
      const paris = city && Math.abs(+city[1] - 48.8566) < 0.01;
      return json({ meta: { total_pages: 1 }, objects: paris ? [{ uuid: "vieux-pays-0001", label: { "@fr": "Marché du Vieux Pays" }, takesPlaceAt: TAKES_PLACE_AT }] : [] });
    }
    if (url.includes("/contents/datatourisme-events.json")) {
      if ((opts.method || "GET") === "PUT") { published = JSON.parse(Buffer.from(JSON.parse(opts.body).content, "base64").toString("utf8")); return json({}); }
      if (opts.headers && /raw/.test(opts.headers.Accept || "")) return json(fileEvents);
      return json({ sha: "abc" });
    }
    throw new Error("adresse inattendue : " + url);
  };
  const W = load(NOW, fetchMock);
  const res = await W.runHeures({ DATATOURISME_API_KEY: "test", GITHUB_TOKEN: "test" });
  return { res: plain(res), ev: published && published.find((e) => e.id === "dt-vieux-pays-0001") };
}

test("passage « heures » complet (fichier de la nuit avec la période du CSV) -> jours, horaires, date samedi, publié", async () => {
  const { res, ev } = await runHeuresWith([{ id: "dt-vieux-pays-0001", city: "paris", title: "Marché du Vieux Pays", date: "2026-12-04", time: "",
    dateDebut: "2026-01-01", dateFin: "2026-12-31", dateEnd: "2026-12-31", lat: 48.86, lng: 2.34 }]);
  assert.ok(ev, "le fichier doit être republié");
  assert.deepStrictEqual(ev.jours, [3, 6]);
  assert.deepStrictEqual(ev.horaires, { debut: "09:00", fin: "13:30" });
  assert.strictEqual(ev.dateFin, "2026-12-31");
  assert.strictEqual(ev.date, "2026-12-05");
  assert.strictEqual(ev.time, "09:00");
  assert.ok(res.heures.requests <= 850, "limite de requêtes respectée");
});

test("passage « heures » complet (ancien fichier sans période) -> la période vient de l'API : dateFin 2026-12-31", async () => {
  const { ev } = await runHeuresWith([{ id: "dt-vieux-pays-0001", city: "paris", title: "Marché du Vieux Pays", date: "2026-12-04", time: "", lat: 48.86, lng: 2.34 }]);
  assert.ok(ev);
  assert.deepStrictEqual(ev.jours, [3, 6]);
  assert.deepStrictEqual(ev.horaires, { debut: "09:00", fin: "13:30" });
  assert.strictEqual(ev.dateDebut, "2026-01-01");
  assert.strictEqual(ev.dateFin, "2026-12-31");
  assert.strictEqual(ev.date, "2026-12-05");
});

test("autres formes acceptées : textes anglais/français, adresses schema.org ; rien -> pas de restriction", () => {
  const W = load(NOW);
  assert.deepStrictEqual(plain(W.daysFrom(["Saturday", "Wednesday"])), [3, 6]);
  assert.deepStrictEqual(plain(W.daysFrom(["samedi", "mercredi"])), [3, 6]);
  assert.deepStrictEqual(plain(W.daysFrom([{ "@id": "https://schema.org/Saturday" }])), [6]);
  assert.deepStrictEqual(plain(W.daysFrom(undefined)), []);
});

test("minuit à Paris : robot lancé à 00:30 le samedi 05/12 (23:30 UTC le 04) -> aujourd'hui = 05/12, marché ouvert ce jour", () => {
  const W = load("2026-12-04T23:30:00Z");
  const today = W.parisIso(0);
  const r = W.recurrenceFromApi(TAKES_PLACE_AT, today);
  const ev = { id: "x", date: "", jours: r.jours, horaires: r.horaires };
  W.applyPeriods(ev, r.periods, today);
  assert.strictEqual(today, "2026-12-05");
  assert.strictEqual(ev.date, "2026-12-05");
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
