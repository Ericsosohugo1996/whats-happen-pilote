// Sorties officielles loin de nos villes (tourisme-loin.js) : choix, lien, panne, API simulée, et ce que l'appli en fait. Aucun accès réseau.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), T = require("../tourisme-loin.js");
const R = T.reglesDuRobot(), AUJ = "2026-12-27"; let ok = 0;
const t = async (n, f) => { await f(); ok++; console.log("ok —", n); };
const ligne = (o) => [o.titre || "Concert à Royan", "x", String(o.lat || 45.62), String(o.lng || -1.03), "1 rue du Port", o.cp || "17200#Royan", o.per || "2027-01-03<->2027-01-03", "", "", "", "2026-12-01", o.contact || "#", "", o.texte || "Un concert.", "https://data.datatourisme.fr/13/" + (o.id || "aaa-1")];
const csv = (l) => ["Nom_du_POI,b,c,d,e,f,g,h,i,j,k,l,m,n,o"].concat(l.map((x) => x.map((v) => '"' + v.replace(/"/g, '""') + '"').join(","))).join("\n") + "\n";
const flux = async function* (texte) { const b = Buffer.from(texte); for (let i = 0; i < b.length; i += 7) yield b.subarray(i, i + 7); };   // coupé n'importe où, même au milieu d'un accent
const f = (o, veille) => T.fiche(ligne(o), R, AUJ, veille || new Map());
(async () => {
  await t("Royan est gardée, avec sa commune ; La Rochelle, une date passée ou trop lointaine et une fiche sans commune ne le sont pas", () => {
    const e = f({}); assert.strictEqual(e.id, "dt-aaa-1"); assert.strictEqual(e.date, "2027-01-03"); assert.strictEqual(e.place, "1 rue du Port, Royan"); assert.strictEqual(e.loin, 1);
    assert.strictEqual(f({ lat: 46.16, lng: -1.15 }), null); assert.strictEqual(f({ per: "2026-12-01<->2026-12-02" }), null); assert.strictEqual(f({ per: "2027-06-01<->2027-06-02" }), null); assert.strictEqual(f({ cp: "17200" }), null); });
  await t("même limite que le robot Cloudflare : ni trou ni double", () => assert.strictEqual(T.MIN_KM, R.RAYON_LARGE_KM));
  await t("lien : billetterie, puis site, puis réseau social ; jamais une adresse email", () => {
    assert.strictEqual(T.lienDe("a#https://facebook.com/x<>http://site.fr/a|b#https://www.helloasso.com/b", R.TICKET_RE).lien, "https://www.helloasso.com/b");
    assert.strictEqual(T.lienDe("a#https://facebook.com/x<>http://site.fr/a", R.TICKET_RE).lien, "https://site.fr/a");
    assert.strictEqual(T.lienDe("#", R.TICKET_RE).lien, ""); assert.strictEqual(T.lienDe("moi@site.fr#", R.TICKET_RE).lien, ""); });
  await t("lecture au fil de l'eau : retours à la ligne et guillemets dans le texte, doublon ignoré", async () => {
    const r = await T.extraire(flux(csv([ligne({ texte: "Fête\nà \"Royan\", l'été" }), ligne({}), ligne({ id: "b", titre: "Été" })])), AUJ, new Map());
    assert.strictEqual(r.lignes, 3); assert.deepStrictEqual(r.fiches.map((e) => e.id), ["dt-aaa-1", "dt-b"]); assert.strictEqual(r.fiches[0].description, "Fête à \"Royan\", l'été"); assert.strictEqual(r.fiches[1].title, "Été"); });
  await t("fichier incomplet ou panne d'un fournisseur : on garde la veille", () => {
    assert.ok(T.refus({ lignes: 900, fiches: [] }, 0)); assert.ok(T.refus({ lignes: 150000, fiches: Array(500) }, 1000)); assert.strictEqual(T.refus({ lignes: 150000, fiches: Array(900) }, 1000), ""); });
  await t("API : heure, jours, photo créditée ajoutés ; sans clé, rien n'est demandé ; en panne, on s'arrête et rien n'est perdu", async () => {
    const e = f({ per: "2026-12-01<->2027-03-01" });
    const o = { uuid: "aaa-1", takesPlaceAt: [{ startDate: "2026-12-01", endDate: "2027-03-01", startTime: "10:00", endTime: "18:00", appliesOnDay: [{ key: "Saturday" }] }], hasMainRepresentation: [{ hasRelatedResource: [{ locator: ["https://x.fr/a.jpg"] }], hasAnnotation: [{ credits: ["Ville"] }] }] };
    const n = await T.parApi([e], R, AUJ, "cle", async () => ({ ok: true, json: async () => ({ objects: [o], meta: { total_pages: 1 } }) }), async () => {});
    assert.strictEqual(n.completees, 1); assert.strictEqual(e.date, "2027-01-02"); assert.strictEqual(e.time, "10:00"); assert.strictEqual(e.photo, "https://x.fr/a.jpg"); assert.strictEqual(e.photoCredit, "Ville"); assert.strictEqual(e.price, "Voir sur place");
    assert.strictEqual((await T.parApi([e], R, AUJ, "", () => { throw new Error("demande sans clé"); })).demandes, 0);
    const p = await T.parApi([e], R, AUJ, "cle", async () => ({ ok: false, status: 500 }), async () => {}); assert.strictEqual(p.echecs, 6); assert.strictEqual(e.time, "10:00");
    const neuf = f({ per: "2026-12-01<->2027-03-01" }); T.reprendre(neuf, e, R, AUJ); assert.strictEqual(neuf.time, "10:00"); assert.strictEqual(neuf.date, "2027-01-02"); assert.strictEqual(neuf.photo, e.photo); });
  await t("API : la fiche est reconnue par la fin de l'adresse « uri » ; une API qui répond sans rien reconnaître est signalée", async () => {
    const e = f({}), o = { uri: "https://data.datatourisme.fr/13/aaa-1", uuid: "autre", id: 42, takesPlaceAt: [{ startDate: "2027-01-03", endDate: "2027-01-03", startTime: "20:30" }] }; let url = "";
    const n = await T.parApi([e], R, AUJ, "cle", async (u) => { url = u; return { ok: true, json: async () => ({ objects: [o], meta: { total_pages: 1 } }) }; }, async () => {});
    assert.ok(/fields=uri,/.test(url)); assert.strictEqual(n.completees, 1); assert.strictEqual(e.time, "20:30"); assert.deepStrictEqual(n.exemple, { uri: o.uri, uuid: "autre", id: 42 });
    assert.ok(T.muette({ demandes: 414, echecs: 0, completees: 0 })); assert.ok(!T.muette({ demandes: 414, echecs: 0, completees: 5 })); assert.ok(!T.muette({ demandes: 6, echecs: 6, completees: 0 })); assert.ok(!T.muette({ demandes: 0, echecs: 0, completees: 0 })); });
  await t("appli : jamais dans la liste d'une ville, sauf celle d'un lien partagé ; relues en revenant autour d'une commune", () => {
    const src = fs.readFileSync(path.join(__dirname, "../data-loader.js"), "utf8"), a = src.indexOf('  var lienVille = ""'), bloc = src.slice(a, src.indexOf("  var recu = {}", a));
    const jouer = (search, userPos) => { const c = { location: { search }, URLSearchParams, console, loaded: { "loin/x": true, "events/x": true }, state: { userPos, dataTourismeEvents: [{ id: "v" }, { id: "l", loin: 1 }, { id: "m", loin: 1 }] } }; vm.createContext(c);
      return JSON.parse(vm.runInContext(bloc + ";oterLoin(); JSON.stringify([state.dataTourismeEvents.map(function (e) { return e.id; }).join(), loaded['loin/x'], loaded['events/x']])", c)); };
    assert.deepStrictEqual(jouer("", null), ["v", "lien", true]); assert.deepStrictEqual(jouer("", { lat: 1 }), ["v,l,m", true, true]); assert.deepStrictEqual(jouer("?ev=l&v=x", null), ["v,l", "lien", true]); });
  await t("fichiers demandés : seulement ceux de la zone du visiteur", () => {
    const src = fs.readFileSync(path.join(__dirname, "../data-loader.js"), "utf8"), a = src.indexOf('  var lienVille = ""'), bloc = src.slice(a, src.indexOf("  // elles appartiennent", a));
    const jouer = (search, state) => { const c = { location: { search }, URLSearchParams, state, index: { loin: { larochelle: [9, 45.5, -1.2, 45.8, -0.6], tarbes: [9, 42.7, -0.4, 43, 0.6] } }, haversineKm: R.haversineKm }; vm.createContext(c); return Array.from(vm.runInContext(bloc + ";loinKeys()", c)); };
    assert.deepStrictEqual(jouer("", { userPos: { lat: 45.62, lng: -1.03 }, radiusKm: 20 }), ["larochelle"]); assert.deepStrictEqual(jouer("", { userPos: { lat: 48.85, lng: 2.35 }, radiusKm: 20 }), []);
    assert.deepStrictEqual(jouer("", { city: "larochelle" }), []); assert.deepStrictEqual(jouer("?ev=x&v=larochelle", { city: "larochelle" }), ["larochelle"]); });
  console.log(ok + " tests réussis");
})().catch((e) => { console.error(e); process.exit(1); });
