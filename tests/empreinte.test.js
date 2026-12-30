// Code gardé dans le téléphone : jamais une vieille version, et rien de téléchargé pour rien
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), { webcrypto } = require("crypto");
const E = require("../empreinte.js"), RACINE = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(RACINE, "service-worker.js"), "utf8");

function telephone(site) {   // site : { "/app.js": "contenu" }
  const boites = {}, lus = [], ecoute = {}; let heure = 1e12, coupe = false;
  const cle = (r) => { const u = new URL(typeof r === "string" ? r : r.url, "https://whazup.fr"); return u.pathname + u.search; };
  const boite = (n) => { const m = boites[n] = boites[n] || new Map(); return { put: async (k, r) => { m.set(cle(k), r.clone()); }, match: async (k) => m.has(cle(k)) ? m.get(cle(k)).clone() : undefined, delete: async (k) => m.delete(cle(k)), keys: async () => [...m.keys()].map((k) => ({ url: "https://whazup.fr" + k })), addAll: async () => {} }; };
  const ctx = { console, URL, Response, Set, Map, Uint8Array, Array, String, Number, Promise, Object, crypto: webcrypto, setTimeout, clearTimeout, Date: { now: () => heure }, importScripts() {}, firebase: { initializeApp() {}, messaging: () => ({ onBackgroundMessage() {} }) },
    caches: { open: async (n) => boite(n), keys: async () => Object.keys(boites), delete: async (n) => delete boites[n], match: async (k, o) => { for (const n of o && o.cacheName ? [o.cacheName] : Object.keys(boites)) { const r = await boite(n).match(k); if (r) return r; } } },
    fetch: async (r) => { const k = cle(r).split("?")[0]; if (coupe) throw new TypeError("coupé"); lus.push(k); return k in site ? new Response(site[k], { headers: { "Content-Type": "text/plain" } }) : new Response("404", { status: 404 }); } };
  ctx.self = { addEventListener: (n, f) => { ecoute[n] = f; }, skipWaiting() {}, clients: { claim() {} }, location: { origin: "https://whazup.fr" } };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const demander = async (u, mode) => { const att = []; let rep; ecoute.fetch({ request: { url: "https://whazup.fr" + u, method: "GET", mode: mode || "no-cors" }, respondWith: (p) => { rep = p; }, waitUntil: (p) => att.push(p) }); const t = await (await rep).text(); await Promise.all(att); await new Promise((r) => setTimeout(r, 5)); return t; };
  return { demander, lus, boites, couper: (x) => { coupe = x; }, avancer: (ms) => { heure += ms; }, activer: async () => { let p; ecoute.activate({ waitUntil: (x) => { p = x; } }); await p; },
    visite: async () => { heure += 36e5; lus.length = 0; const r = [await demander("/?ville=lyon", "navigate"), await demander("/app.js?v=2")]; return r; } };
}
const liste = (s) => JSON.stringify({ fichiers: { "index.html": E.empreinte(s["/"]), "app.js": E.empreinte(s["/app.js"]) } });

(async () => {
  const t = async (n, f) => { try { await f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
  const site = { "/": "page 1", "/app.js": "code 1", "/data.json": "a" }; site["/empreinte.json"] = liste(site);
  const tel = telephone(site);
  await t("1re visite : tout vient du site", async () => { assert.deepStrictEqual(await tel.visite(), ["page 1", "code 1"]); assert.deepStrictEqual(tel.lus, ["/empreinte.json", "/", "/app.js"]); });
  await t("visite suivante, rien de changé : seule la petite liste est lue", async () => { assert.deepStrictEqual(await tel.visite(), ["page 1", "code 1"]); assert.deepStrictEqual(tel.lus, ["/empreinte.json"]); });
  await t("un fichier changé : visible dès la visite suivante, lui seul est téléchargé", async () => { site["/app.js"] = "code 2"; site["/empreinte.json"] = liste(site); assert.deepStrictEqual(await tel.visite(), ["page 1", "code 2"]); assert.deepStrictEqual(tel.lus, ["/empreinte.json", "/app.js"]); });
  await t("publication en cours (liste en avance sur le fichier) : le mauvais contenu n'est jamais gardé", async () => {
    const futur = Object.assign({}, site, { "/app.js": "code 3" }); site["/empreinte.json"] = liste(futur);
    assert.strictEqual((await tel.visite())[1], "code 2"); site["/app.js"] = "code 3"; assert.strictEqual((await tel.visite())[1], "code 3"); });
  await t("les données ne sont jamais prises dans la réserve", async () => { await tel.demander("/data.json"); site["/data.json"] = "b"; assert.strictEqual(await tel.demander("/data.json"), "b"); });
  await t("liste en panne depuis plus de 3 jours : le code est relu en ligne", async () => { site["/app.js"] = "code 4"; tel.avancer(4 * 864e5); assert.strictEqual((await tel.visite())[1], "code 4"); });
  await t("les fiches des villes (min/villes/) : pas téléchargées d'avance, gardées une fois demandées", async () => {
    const s2 = { "/": "p", "/app.js": "c", "/min/villes/paris.js": "v1", "/min/villes/lyon.js": "v2" }; s2["/empreinte.json"] = JSON.stringify({ fichiers: { "index.html": E.empreinte("p"), "app.js": E.empreinte("c"), "min/villes/paris.js": E.empreinte("v1"), "min/villes/lyon.js": E.empreinte("v2") } });
    const t2 = telephone(s2); await t2.activer(); assert.ok(t2.lus.includes("/app.js") && !t2.lus.some((x) => x.includes("villes")), t2.lus.join());
    assert.strictEqual(await t2.demander("/min/villes/paris.js"), "v1"); t2.lus.length = 0; assert.strictEqual(await t2.demander("/min/villes/paris.js"), "v1"); assert.deepStrictEqual(t2.lus, []); });
  await t("sans réseau : le site s'ouvre quand même", async () => { site["/empreinte.json"] = liste(site); await tel.visite(); tel.couper(true); assert.deepStrictEqual(await tel.visite(), ["page 1", "code 4"]); tel.couper(false); });
  await t("liste retirée du site : tout se recharge comme avant", async () => { const l = site["/empreinte.json"]; delete site["/empreinte.json"]; assert.deepStrictEqual(await tel.visite(), ["page 1", "code 4"]); assert.ok(tel.lus.includes("/app.js")); site["/empreinte.json"] = l; });
  await t("mise à jour : les anciennes versions gardées sont jetées", async () => { tel.avancer(36e5); await tel.activer(); assert.deepStrictEqual([...tel.boites["whazup-code-v1"].keys()].sort(), ["/app.js?empreinte=" + E.empreinte("code 4"), "/empreinte.json", "/index.html?empreinte=" + E.empreinte("page 1")]); });
  await t("chaque fichier de la liste est bien rendu par la réserve du téléphone (min/ en était oublié : tout se retéléchargeait)", async () => {
    const l = E.liste(RACINE).filter((f) => f !== "index.html"), s = { "/": "page" }; l.forEach((f) => { s["/" + f] = "contenu de " + f; });
    s["/empreinte.json"] = JSON.stringify({ fichiers: Object.fromEntries([["index.html", E.empreinte("page")]].concat(l.map((f) => [f, E.empreinte(s["/" + f])]))) });
    const t2 = telephone(s); for (const f of l) await t2.demander("/" + f); await new Promise((r) => setTimeout(r, 50)); t2.lus.length = 0;
    for (const f of l) assert.strictEqual(await t2.demander("/" + f), "contenu de " + f);
    const robot = fs.readFileSync(path.join(RACINE, ".github/workflows/empreinte.yml"), "utf8"); for (const d of new Set(l.filter((f) => f.includes("/")).map((f) => f.split("/")[0]))) assert(new RegExp("^ +" + d + "$", "m").test(robot), "dossier que le robot ne reçoit pas : " + d);
    assert.deepStrictEqual(t2.lus, []); assert(l.includes("polices/inter.woff2") && l.filter((f) => /^min\//.test(f)).length > 40);
  });
  await t("une photo hébergée chez nous déjà vue n'est pas retéléchargée ; relue après 3 jours ; retirée du site, elle n'est plus montrée ; 80 au plus", async () => {
    const s = { "/photos-local/aa.webp": "photo", "/photo-paris.jpg": "ville" }, p = telephone(s), u = "/photos-local/aa.webp";
    await p.demander(u); await p.demander("/photo-paris.jpg"); p.lus.length = 0;
    assert.strictEqual(await p.demander(u), "photo"); assert.strictEqual(await p.demander("/photo-paris.jpg"), "ville"); assert.deepStrictEqual(p.lus, []);
    p.avancer(4 * 864e5); p.couper(true); assert.strictEqual(await p.demander(u), "photo"); p.couper(false);
    delete s[u]; assert.strictEqual(await p.demander(u), "404");
    for (let i = 0; i < 100; i++) { s["/photos-local/p" + i + ".webp"] = "x"; await p.demander("/photos-local/p" + i + ".webp"); } assert.strictEqual(p.boites["whazup-photos-v1"].size, 80);
    await p.activer(); assert.ok(p.boites["whazup-photos-v1"]); });
  await t("la liste couvre le code de l'accueil, chargé tout de suite ou après", () => { const l = E.liste(RACINE); for (const f of ["index.html", "min/app.js", "min/home-v2.js", "min/idea.js", "city-picker.js", "min/lot-6.js", "nouveau/bonhomme/body.webp"]) assert.ok(l.includes(f), f); assert.ok(!l.includes("split-data.js") && !l.includes("service-worker.js")); });
})();
