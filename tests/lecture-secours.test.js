// Une liaison muette avec la base : la lecture repart par un second chemin, en lecture seule, et rend la même chose.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "firebase-apres.js"), "utf8");
let appels = [], reponse = null;
const doc = { name: "projects/p/databases/(default)/documents/users/u/souvenirs/a1", fields: { text: { stringValue: "Expo" }, createdAt: { integerValue: "1767000000000" }, lat: { doubleValue: 48.5 }, lng: { nullValue: null }, amis: { arrayValue: { values: [{ stringValue: "Léa" }] } }, lieu: { mapValue: { fields: { ok: { booleanValue: true } } } }, vide: { arrayValue: {} }, le: { timestampValue: "2026-12-30T17:00:00Z" } } };
const firebase = { initializeApp() {}, auth: () => ({ currentUser: { getIdToken: async () => "jeton" } }), firestore: () => ({}) };
firebase.firestore.Timestamp = { fromDate: d => ({ toDate: () => d }) };
const ctx = { console, Promise, Proxy, JSON, Object, Error, Number, Date, clearTimeout, setTimeout: (f, ms) => setTimeout(f, ms / 100), document: { addEventListener() {} }, firebase,
  fetch: async (u, o) => { appels.push([u, o]); if (!reponse) throw new Error("réseau"); return { ok: reponse.status === 200, status: reponse.status, json: async () => reponse.j }; } };
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const muet = { get: () => new Promise(() => {}) }, liste = { from: [{ collectionId: "souvenirs" }] }, vrai = { size: 2, empty: false, metadata: { fromCache: false } };
(async () => {
  await assert.rejects(ctx.__wzLire({ get: async () => { throw new Error("x"); } }, "users/u", liste), /x|Firebase/);   // Firebase pas encore chargé : un échec, pas une attente sans fin
  ctx.__wzFirebase({ projectId: "p" }); ctx.__wzFirebaseLa();
  assert.strictEqual(await ctx.__wzLire({ get: async () => vrai }, "users/u", liste), vrai);
  await new Promise(r => setTimeout(r, 60)); assert.strictEqual(appels.length, 0, "réponse normale : aucun second appel");

  reponse = { status: 200, j: [{ document: doc }, { readTime: "x" }] };
  let s = await ctx.__wzLire(muet, "users/u", liste); assert.strictEqual(s.size, 1); assert.strictEqual(s.docs[0].id, "a1");
  const d = s.docs[0].data(); assert.strictEqual(d.createdAt, 1767000000000); assert.strictEqual(d.lng, null); assert.strictEqual(d.amis[0], "Léa"); assert.strictEqual(d.lieu.ok, true); assert.strictEqual(d.vide.length, 0); assert.strictEqual(d.le.toDate().getUTCHours(), 17);
  assert.strictEqual(appels.length, 1); assert(/documents\/users\/u:runQuery$/.test(appels[0][0])); assert.strictEqual(appels[0][1].credentials, "omit"); assert.strictEqual(appels[0][1].headers.Authorization, "Bearer jeton");

  // « vide de mémoire » n'est pas un carnet vide ; un carnet vraiment vide le reste
  s = await ctx.__wzLire({ get: async () => ({ size: 0, empty: true, metadata: { fromCache: true } }) }, "users/u", liste); assert.strictEqual(s.size, 1);
  reponse = { status: 200, j: [{ readTime: "x" }] }; s = await ctx.__wzLire(muet, "users/u", liste); assert(s.empty && !s.metadata.fromCache);
  // « de mémoire » mais pas vide (un enregistrement en attente) : un carnet d'un seul souvenir, ou une fiche sans la photo choisie, seraient faux
  const partiel = { size: 1, empty: false, exists: true, data: () => ({ pushCity: "paris" }), metadata: { fromCache: true } };
  reponse = { status: 200, j: [{ document: doc }, { document: doc }] }; assert.strictEqual((await ctx.__wzLire({ get: async () => partiel }, "users/u", liste)).size, 2);
  reponse = { status: 200, j: doc }; assert.strictEqual((await ctx.__wzLire({ get: async () => partiel }, "users/u")).data().text, "Expo");
  // une seule fiche
  reponse = { status: 200, j: doc }; assert.strictEqual((await ctx.__wzLire(muet, "users/u")).data().text, "Expo"); assert.strictEqual(appels[appels.length - 1][1].method, "GET");
  reponse = { status: 404 }; assert.strictEqual((await ctx.__wzLire(muet, "users/u")).exists, false);
  // refus ou panne du second chemin : la lecture habituelle garde sa chance ; les deux en panne : une erreur
  reponse = { status: 403 }; assert.strictEqual(await ctx.__wzLire({ get: () => new Promise(r => setTimeout(() => r(vrai), 80)) }, "users/u", liste), vrai);
  reponse = null; await assert.rejects(ctx.__wzLire({ get: async () => { throw new Error("coupé"); } }, "users/u", liste));
  console.log("Lecture par un second chemin : tests réussis");
})().catch(e => { console.error(e); process.exit(1); });
