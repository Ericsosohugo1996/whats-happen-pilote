// Tests automatiques du robot DataTourisme (version suivante, lot 2C) — aucun accès réseau, aucune clé.
// Lancer :  node tests/datatourisme-next.test.js      (sortie : liste des tests, code de sortie 1 si un test échoue)
// Le robot est chargé tel quel ; l'horloge, GitHub et l'API DataTourisme sont simulés.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const FILE = path.join(__dirname, "..", "datatourisme-sync-worker.next.js");

// exemple EXACT renvoyé par l'API réelle (Marché du Vieux Pays : samedi et mercredi, 09:00-13:30, toute l'année 2026)
const TAKES_PLACE_AT = JSON.parse('[{"endDate":"2026-12-31","appliesOnDay":[{"label":{"@en":"Saturday","@fr":"Samedi"},"key":"Saturday"},{"label":{"@en":"Wednesday","@fr":"Mercredi"},"key":"Wednesday"}],"startTime":"09:00","endTime":"13:30","startDate":"2026-01-01"}]');

function load(nowIso, fetchImpl, fakeStream) {
  let src = fs.readFileSync(FILE, "utf8").replace("export default {", "const __worker = {");
  // lot 2B : l'import du CSV (téléchargement de 58 Mo) est remplacé par une liste fournie par le test
  if (fakeStream) src = src.replace("async function streamAndFilter(", "async function __vraiStreamAndFilter(") + "\nasync function streamAndFilter(t) { return __fakeStream(t); }";
  src += "\nmodule.exports = { nearestCity, streamAndFilter, sortiesDeSecours, daysFrom, recurrenceFromApi, parsePeriods, applyPeriods, nextOpening, parisIso, priceFromApi, pickTexte, runHeures, runSync, runRattrapage, __worker };";
  const Real = Date, fixed = new Real(nowIso).getTime();
  class FakeDate extends Real { constructor(...a) { if (a.length) super(...a); else super(fixed); } static now() { return fixed; } }
  const ctx = { module: { exports: {} }, Date: FakeDate, Intl, console, Response, TextEncoder, TextDecoder, btoa, atob, URL, setTimeout, Promise, JSON, Math, fetch: fetchImpl || (() => { throw new Error("pas de réseau"); }), __fakeStream: fakeStream };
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
async function runHeuresWith(fileEvents, plus) {
  let published = null;
  const fetchMock = async (url, opts) => {
    opts = opts || {};
    const json = (o) => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => o, text: async () => JSON.stringify(o) });
    if (url.startsWith("https://api.datatourisme.fr/")) {
      const city = /geo_distance=([\d.]+),([\d.]+)/.exec(url);
      const paris = city && Math.abs(+city[1] - 48.8566) < 0.01;
      return json({ meta: { total_pages: 1 }, objects: paris ? [{ uuid: "vieux-pays-0001", label: { "@fr": "Marché du Vieux Pays" }, takesPlaceAt: TAKES_PLACE_AT, ...plus }] : [] });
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

test("prix de l'API : montant, fourchette, gratuit ; rien ou autre devise -> prix inconnu, jamais inventé", () => {
  const W = load(NOW), prix = (...specs) => W.priceFromApi({ offers: [{ priceSpecification: specs }] });
  assert.strictEqual(prix({ minPrice: 12, maxPrice: 12, priceCurrency: "EUR" }), "12 €");
  assert.strictEqual(prix({ minPrice: 7.5, maxPrice: 20 }), "Dès 7,50 €");
  assert.strictEqual(prix({ price: "10" }, { price: "0" }), "10 €", "gratuit pour certains, 10 € pour les autres");
  assert.strictEqual(prix({ minPrice: 0, maxPrice: 0 }), "Gratuit");
  assert.strictEqual(prix({ minPrice: 0, maxPrice: 15 }), "Payant");
  assert.strictEqual(prix({ price: 30, priceCurrency: "CHF" }), "");
  assert.strictEqual(prix({ name: "Plein tarif" }), "");
  assert.strictEqual(W.priceFromApi({}), ""); assert.strictEqual(W.priceFromApi({ offers: null }), "");
  assert.strictEqual(W.priceFromApi({ offers: { "schema:priceSpecification": { "schema:minPrice": [{ "@value": "5.00" }] } } }), "5 €");
});

test("passage « heures » : le prix de l'API est publié, et retiré s'il a disparu", async () => {
  const base = { id: "dt-vieux-pays-0001", city: "paris", title: "Marché du Vieux Pays", date: "2026-12-04", time: "", lat: 48.86, lng: 2.34 };
  const avec = await runHeuresWith([{ ...base, price: "Voir sur place" }], { offers: [{ priceSpecification: [{ minPrice: 4, maxPrice: 8 }] }] });
  assert.strictEqual(avec.ev.price, "Dès 4 €"); assert.strictEqual(avec.res.heures.prix, 1);
  const sans = await runHeuresWith([{ ...base, price: "Dès 4 €" }]);
  assert.strictEqual(sans.ev.price, "Voir sur place");
});

test("prix : si l'API refuse le champ « offers », les heures sont quand même ajoutées et aucun prix n'est touché", async () => {
  let published = null;
  const W = load("2026-12-04T02:45:00Z", async (url, opts) => {
    if (String(url).startsWith("https://api.datatourisme.fr/")) {
      if (url.includes("offers")) return new Response("champ inconnu", { status: 400 });
      return new Response(JSON.stringify({ meta: { total_pages: 1 }, objects: [{ uuid: "vieux-pays-0001", takesPlaceAt: TAKES_PLACE_AT }] }));
    }
    if (opts && opts.method === "PUT") { published = JSON.parse(Buffer.from(JSON.parse(opts.body).content, "base64").toString("utf8")); return new Response("{}"); }
    if (opts && opts.method === "GET") return new Response(JSON.stringify({ sha: "x" }));
    return new Response(JSON.stringify([{ id: "dt-vieux-pays-0001", city: "paris", title: "Marché", date: "2026-12-04", time: "", price: "Dès 4 €" }]));
  });
  const r = await W.runHeures({ DATATOURISME_API_KEY: "x", GITHUB_TOKEN: "x" });
  assert.strictEqual(r.heures.sansPrix, true);
  assert.strictEqual(published[0].time, "09:00"); assert.strictEqual(published[0].price, "Dès 4 €");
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

// ---- lot 2B : un seul envoi GitHub par nuit (brouillon dans l'espace KV de Cloudflare) ----
class FakeKV {
  constructor() { this.m = new Map(); }
  async put(k, v, o) { this.m.set(k, { value: v, metadata: (o && o.metadata) || null }); }
  async getWithMetadata(k) { return this.m.get(k) || { value: null, metadata: null }; }
  async delete(k) { this.m.delete(k); }
}
// GitHub et l'API simulés ; compte les envois (PUT) et les lectures du fichier publié
function simu(opts) {
  opts = opts || {};
  const sim = { puts: [], lecturesFichier: 0, fichier: opts.fichier || [] };
  sim.fetch = async (url, o) => {
    o = o || {};
    const json = (x, st) => ({ ok: (st || 200) < 400, status: st || 200, headers: { get: () => null }, json: async () => x, text: async () => JSON.stringify(x) });
    if (url.startsWith("https://api.datatourisme.fr/")) {
      if (opts.apiPanne) throw new Error("API DataTourisme injoignable");
      const city = /geo_distance=([\d.]+),([\d.]+)/.exec(url);
      const paris = city && Math.abs(+city[1] - 48.8566) < 0.01;
      return json({ meta: { total_pages: 1 }, objects: paris ? [{ uuid: "vieux-pays-0001", label: { "@fr": "Marché du Vieux Pays" }, takesPlaceAt: TAKES_PLACE_AT }] : [] });
    }
    if (url.includes("/contents/datatourisme-events.json")) {
      if ((o.method || "GET") === "PUT") { const c = JSON.parse(Buffer.from(JSON.parse(o.body).content, "base64").toString("utf8")); sim.puts.push(c); sim.fichier = c; return json({}); }
      if (o.headers && /raw/.test(o.headers.Accept || "")) { sim.lecturesFichier++; return json(sim.fichier); }
      return json({ sha: "abc" });
    }
    throw new Error("adresse inattendue : " + url);
  };
  return sim;
}
const IMPORT = () => ({ rowCount: 1, byCity: { paris: 1 }, matches: [{ id: "dt-vieux-pays-0001", city: "paris", title: "Marché du Vieux Pays", date: "2026-12-04", time: "", dateDebut: "2026-01-01", dateFin: "2026-12-31", dateEnd: "2026-12-31", lat: 48.86, lng: 2.34 }] });
const ENV = (kv) => Object.assign({ DATATOURISME_API_KEY: "test", GITHUB_TOKEN: "test" }, kv ? { DT_KV: kv } : {});

test("lot 2B — nuit normale avec l'espace KV : 02:30 n'envoie rien, 02:45 fait UN seul envoi, enrichi (jours, horaires)", async () => {
  const kv = new FakeKV(), sim = simu();
  const W1 = load("2026-12-04T02:30:00Z", sim.fetch, IMPORT);
  const r1 = plain(await W1.runSync(ENV(kv)));
  assert.strictEqual(r1.brouillon, true); assert.strictEqual(sim.puts.length, 0, "aucun envoi à 02:30");
  const W2 = load("2026-12-04T02:45:00Z", sim.fetch, IMPORT);
  const r2 = plain(await W2.runHeures(ENV(kv)));
  assert.strictEqual(sim.puts.length, 1, "un seul envoi dans la nuit");
  assert.strictEqual(sim.lecturesFichier, 1, "le fichier publié n'est lu qu'une fois (à 02:30, pour reprendre les heures de la veille)");
  assert.strictEqual(r2.heures.depuisBrouillon, true);
  const ev = sim.puts[0].find((e) => e.id === "dt-vieux-pays-0001");
  assert.deepStrictEqual(ev.jours, [3, 6]); assert.deepStrictEqual(ev.horaires, { debut: "09:00", fin: "13:30" });
  assert.strictEqual(ev.date, "2026-12-05"); assert.strictEqual(ev.dateFin, "2026-12-31");
  assert.strictEqual(kv.m.size, 0, "brouillon effacé après l'envoi");
  // 03:15 : plus rien à rattraper
  const W3 = load("2026-12-04T03:15:00Z", sim.fetch, IMPORT);
  assert.deepStrictEqual(plain(await W3.runRattrapage(ENV(kv))), { rattrapage: false });
  assert.strictEqual(sim.puts.length, 1);
});

test("lot 2B — l'API DataTourisme tombe pendant 02:45 : le brouillon est quand même publié (un seul envoi)", async () => {
  const kv = new FakeKV(), sim = simu({ apiPanne: true });
  await load("2026-12-04T02:30:00Z", sim.fetch, IMPORT).runSync(ENV(kv));
  const r = plain(await load("2026-12-04T02:45:00Z", sim.fetch, IMPORT).runHeures(ENV(kv)));
  assert.strictEqual(sim.puts.length, 1);
  assert.strictEqual(sim.puts[0].length, 1); assert.strictEqual(sim.puts[0][0].id, "dt-vieux-pays-0001");
  assert.strictEqual(kv.m.size, 0);
  assert.ok(r.heures, "résumé rendu");
});

test("lot 2B — le passage de 02:45 n'a pas lieu : le rattrapage de 03:15 publie le brouillon", async () => {
  const kv = new FakeKV(), sim = simu();
  await load("2026-12-04T02:30:00Z", sim.fetch, IMPORT).runSync(ENV(kv));
  assert.strictEqual(sim.puts.length, 0);
  assert.deepStrictEqual(plain(await load("2026-12-04T03:15:00Z", sim.fetch, IMPORT).runRattrapage(ENV(kv))), { rattrapage: true });
  assert.strictEqual(sim.puts.length, 1); assert.strictEqual(kv.m.size, 0);
});

test("lot 2B — brouillon de la veille ignoré : 02:45 repart du fichier publié (pas de vieille donnée)", async () => {
  const kv = new FakeKV(), sim = simu({ fichier: IMPORT().matches });
  await kv.put("brouillon-datatourisme", JSON.stringify([{ id: "dt-vieux", city: "paris", title: "Vieux", date: "2026-12-03" }]), { metadata: { jour: "2026-12-03" } });
  await load("2026-12-04T02:45:00Z", sim.fetch, IMPORT).runHeures(ENV(kv));
  assert.strictEqual(sim.lecturesFichier, 1);
  assert.ok(!sim.puts.some((p) => p.some((e) => e.id === "dt-vieux")), "le brouillon périmé n'est pas publié");
});

test("lot 2B — sans espace KV (liaison DT_KV absente) : comportement d'avant, deux envois", async () => {
  const sim = simu();
  const r1 = plain(await load("2026-12-04T02:30:00Z", sim.fetch, IMPORT).runSync(ENV(null)));
  assert.strictEqual(r1.brouillon, false); assert.strictEqual(sim.puts.length, 1);
  await load("2026-12-04T02:45:00Z", sim.fetch, IMPORT).runHeures(ENV(null));
  assert.strictEqual(sim.puts.length, 2);
});

test("lot 2B — déclencheurs : 02:30 import, 02:45 heures, 03:15 rattrapage ; ?run publie directement", async () => {
  const kv = new FakeKV(), sim = simu();
  const W = load("2026-12-04T02:30:00Z", sim.fetch, IMPORT);
  const jobs = []; const ctx = { waitUntil: (p) => jobs.push(p) };
  await W.__worker.scheduled({ cron: "30 2 * * *", scheduledTime: Date.parse("2026-12-04T02:30:00Z") }, ENV(kv), ctx); await Promise.all(jobs);
  assert.strictEqual(sim.puts.length, 0); assert.strictEqual(kv.m.size, 1);
  await W.__worker.scheduled({ cron: "15 3 * * *", scheduledTime: Date.parse("2026-12-04T03:15:00Z") }, ENV(kv), ctx); await Promise.all(jobs);
  assert.strictEqual(sim.puts.length, 1, "rattrapage");
  const res = await W.__worker.fetch({ url: "https://x.workers.dev/?run" }, ENV(kv));
  assert.strictEqual(res.status, 200); assert.strictEqual(sim.puts.length, 2, "?run à la main : envoi direct");
});

test("zone élargie — Bayeux (26 km de Caen) et Agde sont gardées, Cognac (37 km d'Angoulême) reste écartée", () => {
  const W = load(NOW);
  const b = W.nearestCity(49.2764, -0.7028); assert.strictEqual(b.key, "caen"); assert.ok(b.km > 20 && b.km < 30);
  assert.ok(["beziers", "sete"].includes(W.nearestCity(43.310983, 3.470847).key));
  assert.ok(W.nearestCity(47.2184, -1.5536).km < 1, "Nantes");
  assert.strictEqual(W.nearestCity(45.6958, -0.3287), null);
});

test("zone élargie — entre 20 et 30 km, seulement les sorties des 30 prochains jours ; à moins de 20 km, toutes", async () => {
  const ligne = (n, lat, lng, d) => [n, "", lat, lng, "1 rue X", "14400#Bayeux", d + "<->" + d, "", "", "", "", "", "", "", "https://x/" + n].join(",");
  const csv = ["Nom,b,c,d,e,f,g,h,i,j,k,l,m,n,o", ligne("proche", 49.2764, -0.7028, "2026-12-20"), ligne("lointaine", 49.2764, -0.7028, "2027-03-01"), ligne("caenLoin", 49.1829, -0.3707, "2027-03-01")].join("\n") + "\n";
  const W = load(NOW, async () => new Response(csv));
  const r = await W.streamAndFilter("2026-12-04");
  assert.deepStrictEqual(plain(r.matches.map((e) => e.title)), ["proche", "caenLoin"]);
});

test("panne DataTourisme — disparition massive : les sorties de la veille sont gardées 7 jours au plus", () => {
  const W = load(NOW);
  const veille = Array.from({ length: 1000 }, (_, i) => ({ id: "dt-" + i, date: "2026-12-10", dateFin: "2026-12-31", dateDebut: "2026-12-10" }));
  const s = plain(W.sortiesDeSecours(veille, veille.slice(0, 700), "2026-12-04"));
  assert.strictEqual(s.length, 300); assert.strictEqual(s[0].absentDepuis, "2026-12-04");
  const j5 = plain(W.sortiesDeSecours(veille.slice(0, 700).concat(s), veille.slice(0, 700), "2026-12-09"));
  assert.strictEqual(j5.length, 300, "toujours gardées 5 jours après, même sans nouvelle disparition");
  assert.strictEqual(plain(W.sortiesDeSecours(j5, [], "2026-12-11")).length, 0, "plus après 7 jours");
});

test("panne DataTourisme — quelques retraits normaux ou des sorties terminées : rien n'est gardé", () => {
  const W = load(NOW);
  const veille = Array.from({ length: 20000 }, (_, i) => ({ id: "dt-" + i, date: "2026-12-10" }));
  assert.strictEqual(W.sortiesDeSecours(veille, veille.slice(25), "2026-12-04").length, 0);
  assert.strictEqual(W.sortiesDeSecours(veille, [], "2026-12-11").length, 0, "toutes terminées");
});

// textes officiels (hasDescription) : l'export CSV en laisse environ 4 sur 10 vides
const VIDE = "Événement importé depuis DataTourisme (licence ouverte, ADN Tourisme).", TEXTE = "Une visite pour découvrir une cinquantaine de plantes sauvages et cultivées.";
const sortie = { id: "dt-vieux-pays-0001", city: "paris", title: "Marché du Vieux Pays", date: "2026-12-04", time: "", place: "Paris", price: "Voir sur place", description: VIDE };
test("texte officiel : français seulement, texte long d'abord, sans balises, coupé à la fin d'une phrase", () => {
  const t = (...d) => load(NOW).pickTexte({ hasDescription: d });
  assert.strictEqual(t({ shortDescription: { "@fr": ["Un texte court mais assez long pour présenter la sortie."] }, description: { "@fr": ["<p>" + TEXTE + "</p>"], "@en": ["English text, long enough to be kept by mistake."] } }), TEXTE);
  assert.strictEqual(t({ shortDescription: { fr: TEXTE } }), TEXTE);
  assert.strictEqual(t({ description: { "@en": ["English text, long enough to be kept by mistake."] } }), "", "jamais un texte anglais");
  assert.strictEqual(t({ description: { "@fr": ["Réservation."] } }), ""); assert.strictEqual(load(NOW).pickTexte({}), "");
  const long = t({ description: { "@fr": [Array(30).fill(TEXTE).join(" ")] } }); assert.ok(long.length <= 603 && / …$/.test(long) && /\. …$/.test(long), long.slice(-30));
});
test("texte officiel : remplit une fiche vide, ne remplace jamais un texte", async () => {
  const plus = { hasDescription: [{ description: { "@fr": [TEXTE] } }] };
  const x = await runHeuresWith([{ ...sortie }], plus); assert.ok(x.ev, JSON.stringify(x.res)); assert.strictEqual(x.ev.description, TEXTE); assert.strictEqual(x.res.heures.textes, 1);
  assert.strictEqual((await runHeuresWith([{ ...sortie, description: "Texte de l'organisateur." }], plus)).ev.description, "Texte de l'organisateur.");
  assert.strictEqual((await runHeuresWith([{ ...sortie }], {})).ev.description, VIDE);
});
test("deux sorties du même nom : chacune retrouve ses heures par « uri » ; une troisième, inconnue, ne donne rien à personne", async () => {
  const fiche = (n) => ({ id: "dt-" + n, city: "paris", title: "Marché hebdomadaire", date: "2026-12-04", time: "", lat: 48.86, lng: 2.34 });
  const seule = { ...fiche("cccc-3"), title: "Marché aux fleurs" };
  const objet = (uuid, uri, titre) => ({ uuid, uri: "https://data.datatourisme.fr/13/" + uri, label: { "@fr": titre }, takesPlaceAt: TAKES_PLACE_AT });
  const passer = async (refuseUri) => {
    let published = [fiche("aaaa-1"), fiche("bbbb-2"), seule]; const W = load("2026-12-04T02:45:00Z", async (url, opts) => {
      if (String(url).startsWith("https://api.datatourisme.fr/")) {
        if (refuseUri && url.includes("uri,")) return new Response("champ inconnu", { status: 400 });
        const l = [objet("interne-9", "aaaa-1", "Marché hebdomadaire"), objet("interne-8", "zzzz-7", "Marché aux fleurs")];
        return new Response(JSON.stringify({ meta: { total_pages: 1 }, objects: refuseUri ? l.map(({ uri, ...o }) => o) : l }));
      }
      if (opts && opts.method === "PUT") { published = JSON.parse(Buffer.from(JSON.parse(opts.body).content, "base64").toString("utf8")); return new Response("{}"); }
      if (opts && opts.method === "GET") return new Response(JSON.stringify({ sha: "x" }));
      return new Response(JSON.stringify([fiche("aaaa-1"), fiche("bbbb-2"), seule]));
    });
    const r = await W.runHeures({ DATATOURISME_API_KEY: "x", GITHUB_TOKEN: "x" });
    return { h: plain(r.heures), t: published.map((e) => e.time) };
  };
  const a = await passer(false);
  assert.deepStrictEqual(a.t, ["09:00", "", ""]); assert.deepStrictEqual(a.h.reconnues, { uri: 1, uuid: 0, titre: 0 });
  // « uri » refusé : comme avant, par le titre seulement quand il est unique
  const b = await passer(true);
  assert.strictEqual(b.h.sansUri, true); assert.ok(!b.h.sansTexte && !b.h.sansPrix);
  assert.deepStrictEqual(b.t, ["", "", "09:00"]); assert.deepStrictEqual(b.h.reconnues, { uri: 0, uuid: 0, titre: 1 });
});

test("texte officiel : si l'API refuse ce champ, tout le reste est quand même ajouté", async () => {
  let published = null, demandes = 0;
  const W = load(NOW, async (url, opts) => {
    if (String(url).startsWith("https://api.datatourisme.fr/")) {
      if (url.includes("hasDescription")) { demandes++; return new Response("champ inconnu", { status: 400 }); }
      return new Response(JSON.stringify({ meta: { total_pages: 1 }, objects: [{ uuid: "vieux-pays-0001", takesPlaceAt: TAKES_PLACE_AT, offers: [{ priceSpecification: [{ minPrice: 4, maxPrice: 8 }] }] }] }));
    }
    if (opts && opts.method === "PUT") { published = JSON.parse(Buffer.from(JSON.parse(opts.body).content, "base64").toString("utf8")); return new Response("{}"); }
    if (opts && opts.method === "GET") return new Response(JSON.stringify({ sha: "x" }));
    return new Response(JSON.stringify([sortie]));
  });
  const r = await W.runHeures({ DATATOURISME_API_KEY: "x", GITHUB_TOKEN: "x" });
  assert.strictEqual(r.heures.sansTexte, true); assert.ok(!r.heures.sansPrix); assert.ok(!r.heures.sansUri); assert.strictEqual(demandes, 2, "une demande normale, une sans « uri », puis plus aucune avec le texte");
  assert.strictEqual(published[0].time, "09:00"); assert.strictEqual(published[0].price, "Dès 4 €"); assert.strictEqual(published[0].description, VIDE);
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
