// programme Cloudflare « Mes chiffres » : qui a le droit, et les bons nombres (faux serveurs, fausses clés)
const assert = require("assert"), fs = require("fs"), path = require("path"), { webcrypto: W } = require("crypto");
(async () => {
  const src = fs.readFileSync(path.join(__dirname, "../mes-chiffres-worker.js"), "utf8");
  const w = (await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"))).default;
  const RSA = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
  const k = await W.subtle.generateKey(RSA, true, ["sign", "verify"]), autre = await W.subtle.generateKey(RSA, true, ["sign", "verify"]);
  const pub = await W.subtle.exportKey("jwk", k.publicKey), pem = "-----BEGIN PRIVATE KEY-----\n" + Buffer.from(await W.subtle.exportKey("pkcs8", k.privateKey)).toString("base64") + "\n-----END PRIVATE KEY-----\n";
  const now = Date.parse("2026-12-23T19:30:00Z"), s = now / 1000, vrai = Date.now; Date.now = () => now;
  const env = { ADMIN_EMAIL: "admin@exemple.fr", CF_COMPTE: "abc", CF_JETON: "j", FIREBASE_CLE: JSON.stringify({ client_email: "x@y", private_key: pem }) };
  const u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const bon = { aud: "whazup-46bb4", iss: "https://securetoken.google.com/whazup-46bb4", sub: "u1", iat: s - 10, auth_time: s - 100, exp: s + 1000, email: "admin@exemple.fr", email_verified: true };
  const jeton = async (c, h, cle) => { const t = u({ alg: "RS256", kid: "k1", ...h }) + "." + u({ ...bon, ...c }); return t + "." + Buffer.from(await W.subtle.sign(RSA, cle || k.privateKey, Buffer.from(t))).toString("base64url"); };
  let cf = null, appels = [], lectures = [], vides = { jour: "", n: 0 };
  const D = (x) => Date.parse(x), ev = [["2026-12-23T18:00:00Z", "www.google.com", "/", 30], ["2026-12-22T23:00:00Z", "", "/sorties/x/", 7], ["2026-12-22T22:59:59Z", "google.fr", "/sorties/x/", 5], ["2026-12-21T10:00:00Z", "", "/", 20], ["2026-12-20T10:00:00Z", "", "/", 20], ["2026-12-19T10:00:00Z", "", "/", 20], ["2026-12-18T10:00:00Z", "", "/", 20], ["2026-12-17T10:00:00Z", "", "/sorties/x/", 20], ["2026-12-16T21:00:00Z", "", "/sorties/x/", 9], ["2026-12-16T19:00:00Z", "", "/", 21]].map((x) => [D(x[0]), ...x.slice(1)]);
  const J = (x, st) => new Response(JSON.stringify(x), { status: st || 200 });
  const users = [{ localId: "a" }, { localId: "b" }, { email: "secret1@exemple.fr", createdAt: String(now - 3600e3) }, { email: "secret2@exemple.fr", createdAt: String(Date.parse("2026-11-30T23:30:00Z")) }, { email: "secret3@exemple.fr", createdAt: String(Date.parse("2026-10-05T10:00:00Z")) }, { email: "t@whazup-test.fr", createdAt: "1" }, { email: "a+test@exemple.fr", createdAt: "1" }];
  global.fetch = async (url, o) => {
    appels.push(String(url));
    if (/jwk/.test(url)) return J({ keys: [{ ...pub, kid: "k1" }] });
    if (/oauth2/.test(url)) { const [a, b, c] = new URLSearchParams(o.body).get("assertion").split("."); assert(await W.subtle.verify(RSA, k.publicKey, Buffer.from(c, "base64url"), Buffer.from(a + "." + b))); return J({ access_token: "z" }); }
    if (/batchGet/.test(url)) return /nextPageToken=p2/.test(url) ? J({ users: users.slice(4) }) : J({ users: users.slice(0, 4), nextPageToken: "p2" });
    if (cf) return cf();
    const q = JSON.parse(o.body), f = q.variables.f, L = (l) => l.map(([x, v]) => ({ sum: { visits: v }, dimensions: { d: x } }));
    assert(/src: rum.*d: refererHost.*pages: rum.*d: requestPath/.test(q.query)); assert.equal((q.query.match(/{/g)).length, (q.query.match(/}/g)).length); assert(!/datetimeHour/.test(q.query));
    // vraies visites datées, filtrées comme le ferait Cloudflare ; « vides » imite ses réponses vides sans erreur
    assert.equal(f.requestHost, "whazup.fr"); lectures.push([f.datetime_geq, f.datetime_lt]); assert(D(f.datetime_lt) - D(f.datetime_geq) <= 25 * 36e5, "un jour au plus");
    const vu = !(f.datetime_geq === vides.jour && vides.n-- > 0) && ev.filter((x) => x[0] >= D(f.datetime_geq) && x[0] < D(f.datetime_lt)) || [];
    return J({ data: { viewer: { accounts: [{ src: L(vu.map((x) => [x[1], x[3]])), pages: L(vu.map((x) => [x[2], x[3]])) }] } } });
  };
  const va = async (t, o) => { const r = await w.fetch(new Request("https://p/", { headers: { Origin: "https://whazup.fr", ...(t ? { Authorization: "Bearer " + t } : {}) }, ...o }), env); return [r.status, r.status === 204 ? "" : await r.text(), r.headers]; };
  // refusés
  const faux = { "sans jeton": "", "n'importe quoi": "a.b.c", "autre compte": await jeton({ email: "voisin@exemple.fr" }), "adresse non vérifiée": await jeton({ email_verified: false }), "expiré": await jeton({ exp: s - 1 }), "autre projet": await jeton({ aud: "autre" }), "autre émetteur": await jeton({ iss: "https://x" }), "sans signature": (await jeton({}, { alg: "none" })), "signé par un autre": await jeton({}, {}, autre.privateKey), "clé inconnue": await jeton({}, { kid: "k9" }), "anonyme": await jeton({ email: undefined }) };
  for (const n in faux) { appels = []; const [st, t] = await va(faux[n]); assert.equal(st, 403, n); assert(!/vrais|semaine/.test(t), n); assert(!appels.some((x) => !/jwk/.test(x)), n + " : rien ne doit être lu"); }
  { const e = env.ADMIN_EMAIL; env.ADMIN_EMAIL = ""; assert.equal((await va(await jeton({ email: "" })))[0], 403, "réglage vide = personne"); env.ADMIN_EMAIL = e; }
  // accepté
  const [st, t, h] = await va(await jeton({})), d = JSON.parse(t);
  assert.equal(st, 200); assert.equal(h.get("Access-Control-Allow-Origin"), "https://whazup.fr"); assert.equal(h.get("Cache-Control"), "no-store");
  assert(!/secret|@/.test(t), "aucune adresse ne sort");
  assert.equal(d.visites.aujourdhui, 37, "minuit à l'heure de Paris"); assert.equal(d.visites.hier, 5); assert.equal(d.visites.semaine, 151, "avec la fin du 8e jour"); assert.equal(d.visites.semaineAvant, 21); assert.equal(d.visites.jours.length, 7);
  assert.deepEqual(d.visites.sources, [["Accès direct", 116], ["Google", 35]]); assert.deepEqual(d.visites.pages[0], ["/", 110]);
  assert.deepEqual([d.inscrits.vrais, d.inscrits.ceMois, d.inscrits.semaine, d.inscrits.anonymes, d.inscrits.essais, d.inscrits.comptes], [3, 2, 1, 2, 2, 7]);
  // les lectures se suivent sans trou ni double compte, sur exactement 7 jours
  { const l = lectures.slice().sort((a, b) => a[0] < b[0] ? -1 : 1); assert.equal(l.length, 15); for (let i = 1; i < 15; i++) assert.equal(l[i][0], l[i - 1][1]); assert.equal((D(l[14][1]) - D(l[0][0])) / 864e5, 14); }
  // réponse vide de Cloudflare : on relit ; si elle reste vide, on le dit au lieu d'afficher 0
  const relire = async (jour, n) => { vides = { jour, n }; appels = []; return JSON.parse((await va(await jeton({})))[1]); };
  assert.equal((await relire("2026-12-22T23:00:00.000Z", 1)).visites.aujourdhui, 37, "relu");
  for (const j of ["2026-12-22T23:00:00.000Z", "2026-12-18T23:00:00.000Z"]) { const z = await relire(j, 2); assert(appels.length <= 45, "50 demandes au plus"); assert(/incomplètement/.test(z.visites.erreur), "jamais de faux zéro " + j); assert.equal(z.inscrits.vrais, 3); }
  const fini = bon.exp; bon.exp = D("2027-04-01T00:00:00Z") / 1000;
  // petit matin : 0 visite aujourd'hui est normal ; passage à l'heure d'été : pas de trou
  Date.now = () => D("2026-12-23T23:03:00Z"); assert.equal((await relire("", 0)).visites.aujourdhui, 0);
  Date.now = () => D("2027-03-30T10:00:00Z"); lectures = []; await relire("", 0);
  { const l = lectures.slice().sort((a, b) => a[0] < b[0] ? -1 : 1); for (let i = 1; i < l.length; i++) assert.equal(l[i][0], l[i - 1][1]); assert(l.some((x) => x[0] === "2027-03-28T22:00:00.000Z") && l.some((x) => x[0] === "2027-03-27T23:00:00.000Z"), "minuit d'été et d'hiver"); }
  Date.now = () => now; bon.exp = fini;
  // une panne d'un côté n'empêche pas l'autre
  cf = () => J({ errors: [{ message: "champ inconnu" }] }); const p = JSON.parse((await va(await jeton({})))[1]);
  assert(/champ inconnu/.test(p.visites.erreur)); assert.equal(p.inscrits.vrais, 3);
  // autre site : pas d'autorisation ; autre méthode : refus
  assert.equal((await va("", { headers: { Origin: "https://pirate.fr" }, method: "OPTIONS" }))[2].get("Access-Control-Allow-Origin"), null);
  assert.equal((await va("", { method: "PUT" }))[0], 405); assert.equal((await va("", { method: "POST", body: "{}" }))[0], 503, "sans base branchée");
  Date.now = vrai; console.log("mes-chiffres : OK (" + Object.keys(faux).length + " refus vérifiés)");
})().catch((e) => { console.error(e); process.exit(1); });
