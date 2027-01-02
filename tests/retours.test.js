// visiteurs qui reviennent : ce que le téléphone garde et envoie (retours.js), ce que le programme additionne (mes-chiffres-worker.js)
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), { DatabaseSync } = require("node:sqlite");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), code = lire("retours.js"), JOUR = 864e5;
const attendre = () => new Promise((r) => setImmediate(r));

// une visite : le jour voulu, la mémoire du téléphone, la réponse du programme
async function visite(mem, jour, o = {}) {
  const envois = [], T = Date.parse(jour + "T" + (o.heure || "12:00:00"));
  class D extends Date { constructor(...a) { super(...(a.length ? a : [T])); } }
  const window = { ...o.fen }, bloque = () => { throw new Error("stockage refusé"); };
  const localStorage = o.prive ? { getItem: bloque, setItem: bloque, removeItem: bloque } : { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
  vm.runInNewContext(code, { window, document: { addEventListener: (t, f) => { if (o.ecoute) o.ecoute(f); } }, localStorage, Date: D, navigator: { userAgent: "iPhone Safari", ...o.nav }, location: { hostname: o.hote || "whazup.fr", pathname: o.page || "/", href: "https://whazup.fr" + (o.page || "/") },
    fetch: (u, x) => { if (globalThis.__envois && /"g"/.test(x.body)) globalThis.__envois.push(x.body); envois.push({ u, ...x }); return o.panne ? Promise.reject(new Error("panne")) : Promise.resolve({ ok: (o.code || 204) < 300 }); } });
  await attendre(); return envois.map((x) => { x.corps = JSON.parse(x.body); return x; });
}
const plus = (j, n) => new Date(Date.parse(j + "T12:00:00Z") + n * JOUR).toISOString().slice(0, 10);

(async () => {
  const J = "2026-12-30";   // un mercredi
  // première visite : trois renseignements et rien d'autre, sans cookie ni page d'origine
  let m = {}, e = await visite(m, J, { page: "/sorties/montpellier/nouvel-an/" });
  assert.deepEqual(e.map((x) => x.corps), [{ e: "nouveau", p: "nouvel-an", s: "2026-12-28" }]);
  assert.equal(e[0].credentials, "omit"); assert.equal(e[0].referrerPolicy, "no-referrer"); assert(!e[0].headers);
  assert.deepEqual(m, { wz_retour: JSON.stringify({ d: J, p: "nouvel-an" }) });
  assert.equal((await visite(m, J)).length, 0, "même jour : rien");
  // retour à 1, 7, 8, 30 et 31 jours, compté une seule fois, avec la page de la PREMIÈRE visite
  for (const [n, s] of [[1, "7"], [7, "7"], [8, "30"], [30, "30"], [31, null], [200, null], [395, null]]) {
    const k = { ...m }; e = await visite(k, plus(J, n), { page: "/" });
    assert.deepEqual(e.map((x) => x.corps), s ? [{ e: s, p: "nouvel-an", s: "2026-12-28" }] : [], n + " jours");
    assert.equal((await visite(k, plus(J, n))).length, 0, "pas deux fois à " + n); if (s) assert.equal((await visite(k, plus(J, n + 1))).length, 0);
  }
  { const k = { ...m }; e = await visite(k, plus(J, 396)); assert.equal(e[0].corps.e, "nouveau", "effacé après 13 mois"); assert.equal(JSON.parse(k.wz_retour).d, plus(J, 396)); }
  // minuit : le jour du téléphone, pas 24 heures
  { const k = {}; await visite(k, J, { heure: "23:58:00" }); assert.equal((await visite(k, plus(J, 1), { heure: "00:03:00" }))[0].corps.e, "7"); }
  // sorte de page
  for (const [p, a] of [["/", "accueil"], ["/index.html", "accueil"], ["/sorties/nouvel-an/", "nouvel-an"], ["/sorties/lyon/", "ville"], ["/sorties/lyon/ce-week-end/", "ville"], ["/sorties/evenement/nouvel-an-x.html", "fiche"]]) assert.equal((await visite({}, J, { page: p }))[0].corps.p, a, p);
  // refus, réglage du navigateur, robots, version d'essai : rien ne part, rien n'est gardé
  for (const [mem, o] of [[{ wz_pas_compter: "1", wz_retour: m.wz_retour }, {}], [{ ...m }, { nav: { globalPrivacyControl: true } }], [{ ...m }, { nav: { doNotTrack: "1" } }]]) { assert.equal((await visite(mem, plus(J, 2), o)).length, 0); assert(!("wz_retour" in mem)); }
  for (const o of [{ nav: { webdriver: true } }, { nav: { userAgent: "Googlebot/2.1" } }, { hote: "whazup-essai.ericbrunebarbe.workers.dev" }, { prive: true }]) { const k = {}; assert.equal((await visite(k, J, o)).length, 0); assert.deepEqual(k, {}); }
  // programme absent ou en panne : aucune erreur, et le visiteur n'est pas perdu
  for (const o of [{ panne: true }, { code: 503 }]) {
    let k = {}; await visite(k, J, o); assert.deepEqual(k, {}); k = { ...m }; await visite(k, plus(J, 3), o); assert.deepEqual(k, m);
    assert.equal((await visite(k, plus(J, 4)))[0].corps.e, "7", "réessayé");
  }
  { const k = { wz_retour: "abîmé" }; assert.equal((await visite(k, J))[0].corps.e, "nouveau"); }

  // ---- le programme Cloudflare, avec une vraie base SQLite ----
  const base = new DatabaseSync(":memory:"), D1 = { prepare(q) { let a = []; const s = { bind(...x) { a = x; return s; }, async run() { base.prepare(q).run(...a); }, async all() { return { results: base.prepare(q).all(...a) }; } }; return s; } };
  const w = (await import("data:text/javascript;base64," + Buffer.from(lire("mes-chiffres-worker.js") + "\nexport { retours, gestes };").toString("base64")));
  const vrai = Date.now, env = { RETOURS: D1 }; let now = Date.parse(J + "T12:00:00Z"); Date.now = () => now;
  const poste = async (x, o = {}) => (await w.default.fetch(new Request("https://p/", { method: "POST", headers: { Origin: o.de || "https://whazup.fr", "CF-Connecting-IP": "203.0.113.9" }, body: typeof x === "string" ? x : JSON.stringify(x) }), o.env || env)).status;
  const bon = { e: "nouveau", p: "ville", s: "2026-12-28" };
  assert.equal((await w.retours({}, now)), null, "sans base : rien à afficher"); assert.equal(await poste(bon, { env: {} }), 503);
  assert.equal(await poste(bon), 204, "la table se crée toute seule"); assert.equal(await poste(bon), 204);
  assert.equal(await poste(bon, { de: "https://autre.fr" }), 403);
  for (const x of ["", "x", "null", "a".repeat(300), { ...bon, p: "autre" }, { ...bon, e: "31" }, { ...bon, s: "2026-12-29" }, { ...bon, s: "2026-12-14" }, { ...bon, s: "2027-01-04" }, { ...bon, s: "2026-99-99" }, { ...bon, e: "30", s: "2026-11-16" }]) assert.equal(await poste(x), 400, JSON.stringify(x));
  assert.deepEqual(base.prepare("SELECT * FROM retours").all().map((x) => ({ ...x })), [{ s: "2026-12-28", p: "ville", e: "nouveau", n: 2 }], "une seule ligne : un total, rien sur les visiteurs");
  // 143 nouveaux par Nouvel An dont 10 revenus sous 7 jours et 5 ensuite ; 98 + 2 ailleurs dont 20 sous 7 jours
  const met = (p, e2, n) => base.prepare("INSERT INTO retours VALUES ('2026-12-28', ?, ?, ?) ON CONFLICT (s, p, e) DO UPDATE SET n = n + excluded.n").run(p, e2, n);
  met("nouvel-an", "nouveau", 143); met("nouvel-an", "7", 10); met("nouvel-an", "30", 5); met("ville", "nouveau", 98); met("ville", "7", 20);
  const a = async (j) => w.retours(env, Date.parse(j + "T12:00:00Z")); let r = await a("2027-01-10");
  assert.equal(r.tous.sous7.part, null, "semaine pas finie : aucun chiffre"); assert.equal(r.debut, "2026-12-28");
  r = await a("2027-01-11"); assert.deepEqual([r.tous.sous7, r.nouvelAn.sous7, r.autres.sous7], [{ nouveaux: 240, part: 12 }, { nouveaux: 140, part: 7 }, { nouveaux: 100, part: 20 }]); assert.equal(r.tous.sous30.part, null);
  assert.equal((await a("2027-02-02")).tous.sous30.part, null); r = await a("2027-02-03"); assert.equal(r.nouvelAn.sous30.part, 10, "sous 30 jours comprend sous 7 jours");
  base.exec("DELETE FROM retours"); met("ville", "nouveau", 49); assert.equal((await a("2027-01-20")).tous.sous7.part, null, "trop peu de visiteurs");
  // les gestes : un total à part, mêmes contrôles, et rien qui se mélange avec les retours
  now = Date.parse(J + "T12:00:00Z"); const avantG = base.prepare("SELECT COUNT(*) c FROM retours").get().c, geste = { g: "partage", p: "ville", s: "2026-12-28" };
  assert.equal(await poste(geste), 204); assert.equal(await poste(geste), 204); assert.equal(await poste({ ...geste, g: "billet", p: "fiche" }), 204); assert.equal(await poste(geste, { env: {} }), 503); assert.equal(await poste(geste, { de: "https://autre.fr" }), 403);
  for (const x of [{ ...geste, g: "achat" }, { ...geste, p: "autre" }, { ...geste, s: "2026-12-14" }, { ...geste, s: "2026-12-29" }]) assert.equal(await poste(x), 400);
  assert.equal(base.prepare("SELECT COUNT(*) c FROM retours").get().c, avantG); assert.deepEqual(await w.gestes({ RETOURS: D1 }, now), { partage: { cette: 2, avant: 0, pages: [["ville", 2]] }, billet: { cette: 1, avant: 0, pages: [["fiche", 1]] }, billetteries: null, surprise: null });
  for (const g of ["b-shotgun", "b-shotgun", "b-fnac"]) assert.equal(await poste({ ...geste, g }), 204); assert.equal(await poste({ ...geste, g: "b-inconnue" }), 400);
  { const x = await w.gestes({ RETOURS: D1 }, now); assert.deepEqual(x.billetteries, [["b-shotgun", 2, 0, 2], ["b-ticketmaster", 0, 0, 0], ["b-fnac", 1, 0, 1], ["b-autre", 0, 0, 0]]); assert.equal(x.billet.cette, 1, "le total ne compte pas deux fois"); for (const [g] of x.billetteries) assert(lire("mes-chiffres.js").includes('"' + g + '":'), g); }
  assert.equal(await poste({ ...geste, g: "s-revelee", p: "accueil" }), 204); assert.equal(await poste({ ...geste, g: "s-inconnu" }), 400);
  assert.deepEqual((await w.gestes({ RETOURS: D1 }, now)).surprise.filter((x) => x[1]), [["s-revelee", 1, 0]]);
  assert.equal((await w.gestes({ RETOURS: D1 }, now + 7 * JOUR)).partage.avant, 2); assert.equal(await w.gestes({}, now), null);
  Date.now = vrai;
  // le clic : trois renseignements, une fois par page ; un lien ordinaire ou un refus : rien
  const cliquer = async (cible, mem = { ...m }, fois = 1, o = {}) => { let f; const e2 = await visite(mem, J, { page: "/sorties/lyon/", ecoute: (x) => { f = x; }, ...o }); for (let i = 0; f && i < fois; i++) f({ target: { closest: () => cible } }); return e2; };
  const lien = (t, h) => ({ tagName: "A", textContent: t, hostname: h, href: "https://" + h + "/x" }), corpsDe = async (...a) => { const env2 = []; globalThis.__envois = env2; await cliquer(...a); return env2.map((x) => JSON.parse(x)); };
  assert.deepEqual(await corpsDe({ tagName: "BUTTON" }, undefined, 3), [{ g: "partage", p: "ville", s: "2026-12-28" }]);
  for (const [h, g] of [["shotgun.live", "b-shotgun"], ["www.ticketmaster.fr", "b-ticketmaster"], ["www.fnacspectacles.com", "b-fnac"], ["x.fr", "b-autre"], ["passhotgun.live", "b-autre"]]) assert.deepEqual(await corpsDe(lien("Réserver", h), undefined, 3), [{ g: "billet", p: "ville", s: "2026-12-28" }, { g, p: "ville", s: "2026-12-28" }], h);
  // la mention « whazup » : ajoutée une fois, sans toucher au reste de l'adresse ; jamais ailleurs, ni pour qui refuse
  const S = "utm_source=whazup&utm_medium=site", signe = async (u, mem, fois = 1) => { const c = { tagName: "A", textContent: "Réserver", hostname: new URL(u).hostname, href: u }; const n = (await corpsDe(c, mem, fois)).length; return [c.href, n]; };
  for (const [u, v] of [["https://shotgun.live/events/a", "https://shotgun.live/events/a?" + S], ["https://my.weezevent.com/x/?affiliate=FZ2", "https://my.weezevent.com/x/?affiliate=FZ2&" + S], ["https://www.ticketmaster.fr/x", "https://www.ticketmaster.fr/x?" + S], ["https://www.fnacspectacles.com/event/x/?affiliate=FZ2", "https://www.fnacspectacles.com/event/x/?affiliate=FZ2&" + S], ["https://www.seetickets.com/x", null], ["https://www.billetreduc.com/x", null], ["https://www.helloasso.com/a?_gl=1*q%2Aw#p", "https://www.helloasso.com/a?_gl=1*q%2Aw&" + S + "#p"], ["https://www.billetweb.fr/x?", "https://www.billetweb.fr/x?" + S],
    ["https://www.helloasso.com/a?utm_source=mairie", null], ["https://billetterie.laval.fr/a?id=2", null], ["https://faux-shotgun.live.x.fr/a", null]]) assert.deepEqual(await signe(u, undefined, 3), [v || u, 2], u);
  assert.deepEqual(await signe("https://shotgun.live/events/a", { wz_pas_compter: "1" }), ["https://shotgun.live/events/a", 0]);
  for (const c of [lien("Page de l’événement", "x.fr"), lien("Billetterie", "whazup.fr"), null]) assert.equal((await corpsDe(c)).length, 0);
  // « Surprends-moi » : mêmes trois renseignements ; un refus, un mot inconnu ou la version d'essai : rien. Les gestes faits avant l'arrivée du fichier partent aussi
  { const surp = async (mem, o = {}) => { const env2 = []; globalThis.__envois = env2; await visite(mem, J, { fen: { __wzGestes: ["s-ouverte", "autre", { x: 1 }] }, ...o }); return env2.map((x) => JSON.parse(x)); };
    assert.deepEqual(await surp({ ...m }), [{ g: "s-ouverte", p: "accueil", s: "2026-12-28" }]);
    assert.equal((await surp({ wz_pas_compter: "1" })).length, 0); assert.equal((await surp({ ...m }, { nav: { doNotTrack: "1" } })).length, 0); assert.equal((await surp({ ...m }, { hote: "whazup-essai.ericbrunebarbe.workers.dev" })).length, 0); }
  // tout ce que l'écran envoie est accepté par le programme et nommé dans « Mes chiffres »
  { const dits = [...new Set(lire("nouveau/surprise.js").match(/mesure\("s-[a-z]+"\)/g))].map((x) => x.slice(8, -2)).sort(); assert.equal(dits.length, 8);
    for (const g of dits) { assert(lire("mes-chiffres-worker.js").includes('"' + g + '"'), g); assert(lire("mes-chiffres.js").includes('"' + g + '":'), g); } }
  assert.equal((await corpsDe({ tagName: "BUTTON" }, { wz_pas_compter: "1" })).length, 0); assert.equal((await corpsDe({ tagName: "BUTTON" }, { ...m }, 1, { nav: { globalPrivacyControl: true } })).length, 0);
  // les deux portes d'entrée chargent bien le fichier, et la page Confidentialité offre le refus
  for (const f of ["home-v2.js", "sorties-partage.js"]) assert(lire(f).includes('"/retours.js"'), f);
  assert(/id="refus"/.test(lire("confidentialite.html")) && lire("confidentialite.html").includes("wz_pas_compter")); assert(/\["wz_pas_compter", "wz_base"\]\.map/.test(lire("delete-account.js")));
  console.log("retours : OK");
})().catch((e) => { console.error(e); process.exit(1); });
