// Enregistrer un souvenir avec un réseau trop faible : un message, rien de perdu, et jamais deux souvenirs pour un seul.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "souvenirs.js"), "utf8");
const debut = src.indexOf("  // réseau trop faible : on le dit"), fin = src.indexOf("  // ---- migration des anciennes photos locales");
assert(debut > 0 && fin > debut);
const base = new Map(), etat = { base: true, photo: "bien", envois: 0, annules: 0 };
const ctx = {
  console, Promise, Error, navigator: { onLine: true }, window: {}, alert() {}, nbARelire() {}, CITIES: {}, nearestCityForCoords: () => "paris",
  setTimeout: (f, ms) => setTimeout(f, ms / 200), clearTimeout,   // 60 s deviennent 0,3 s
  uid4: () => Math.random().toString(36).slice(2, 10), compressImage: async f => f, auth: { currentUser: { uid: "u" } },
  fetchWeatherSnapshot: () => new Promise(() => {}),   // la météo ne répond jamais : le souvenir est gardé quand même
  souvenirsCollection: () => ({ doc: id => ({ set: d => { base.set(id, d); return etat.base ? Promise.resolve() : new Promise(() => {}); } }) }),
  storage: { ref: () => ({ child: () => ({ getDownloadURL: async () => "https://photo", put: () => {
    etat.envois++; let suivre, finir; const p = new Promise(ok => { finir = ok; });
    if (etat.photo === "bien") finir();
    if (etat.photo === "lente") { let n = 0; const t = setInterval(() => { suivre({ bytesTransferred: ++n }); if (n === 5) { clearInterval(t); finir(); } }, 200); }   // 1 s en tout, mais ça avance
    p.on = (_, f) => { suivre = f; }; p.cancel = () => { etat.annules++; }; return p; } }) }) },
};
vm.createContext(ctx); vm.runInContext(src.slice(debut, fin) + "\nthis.saveSouvenir = saveSouvenir; this.messageErreur = messageErreur;", ctx);
const S = o => ctx.saveSouvenir({ id: "a1", placeName: "Expo", lat: 48, lng: 2, ...o });
(async () => {
  assert.strictEqual((await S({ file: {} })).photoUrl, "https://photo"); assert.strictEqual(base.size, 1);
  etat.base = false; let err; await S().catch(e => { err = e; });
  assert.strictEqual(err.code, "wz-reseau"); assert(/trop faible/.test(ctx.messageErreur(err))); assert(!/trop faible/.test(ctx.messageErreur(new Error("x"))));
  etat.base = true; await S(); assert.strictEqual(base.size, 1, "le second essai remplace le premier");
  etat.photo = "lente"; await S({ file: {} });   // plus long que la limite, mais la photo avance : pas abandonnée
  etat.photo = "muette"; err = null; await S({ file: {} }).catch(e => { err = e; }); assert.strictEqual(err.code, "wz-reseau"); assert.strictEqual(etat.annules, 1);
  await ctx.saveSouvenir({ placeName: "Autre" }); assert.strictEqual(base.size, 2, "sans « id », un nouveau souvenir");
  // carnet à peine ouvert : on attend le compte ; aucun compte au bout de 8 s : c'est le réseau, on ne demande pas de se connecter
  const u = ctx.auth.currentUser, dit = []; ctx.alert = m => dit.push(m); ctx.auth.currentUser = null;
  ctx.window.__authReady = new Promise(ok => setTimeout(() => { ctx.auth.currentUser = u; ok(); }, 10)); assert(await S({ id: "a3" })); assert.strictEqual(dit.length, 0);
  ctx.auth.currentUser = null; ctx.window.__authReady = new Promise(() => {}); assert.strictEqual(await S({ id: "a4" }), null); assert(/trop faible/.test(dit[0]));
  // la sortie d'hier est sur le téléphone : la question est posée avant d'attendre les souvenirs
  assert(src.indexOf("suivi.passees()[0]") < src.indexOf("await loadSouvenirs(), list"));
  // la photo d'origine (qui peut contenir l'endroit exact) n'est jamais envoyée quand la copie a réussi
  assert(!/blob\.size < file\.size/.test(src));
  console.log("Souvenirs et réseau faible : tests réussis");
})().catch(e => { console.error(e); process.exit(1); });
