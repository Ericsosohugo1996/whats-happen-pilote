// Ce que le site demande à Firebase avant son arrivée doit être rejoué tel quel, une seule fois, dans l'ordre.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const code = fs.readFileSync(path.join(__dirname, "..", "firebase-apres.js"), "utf8");
function page() {
  const J = [], w = { console, Promise, setTimeout, Proxy, document: { addEventListener() {} } }; w.window = w;
  const ref = (c) => new Proxy({ __c: c }, { get: (o, k) => k === "__c" ? c : k === "then" || typeof k !== "string" ? undefined : k === "onSnapshot" ? (f) => { J.push(c + ".onSnapshot"); f("instantané"); return () => J.push("arrêt " + c); }
    : /^(get|set|add|update|delete)$/.test(k) ? (...a) => { J.push(c + "." + k + "(" + a.map((x) => x && x.__c || JSON.stringify(x)).join() + ")"); return Promise.resolve("ok " + k); } : (...a) => ref(c + "." + k + "(" + a.join() + ")") });
  const lot = () => { const b = { set: (r, d) => { J.push("lot.set " + r.__c + JSON.stringify(d)); return b; }, commit: () => { J.push("lot.commit"); return Promise.resolve("lot"); } }; return b; };
  const auth = { currentUser: { uid: "u1" }, onAuthStateChanged(f) { J.push("écoute"); f(this.currentUser); return () => J.push("stop"); }, signInAnonymously() { J.push("anonyme"); return Promise.reject(Object.assign(new Error("non"), { code: "auth/x" })); } };
  const db = { collection: (c) => ref("db." + c), batch: lot };
  vm.runInNewContext(code, w); const R = w.__wzFirebase({ projectId: "p" });
  return { J, R, w, arrive() { w.firebase = { initializeApp: (c) => J.push("init " + c.projectId), auth: () => auth, firestore: () => db }; w.__wzFirebaseLa(); } };
}
(async () => {
  let n = 0; const t = async (nom, f) => { await f(); n++; };
  await t("lecture demandée trop tôt : rejouée", async () => { const p = page(), r = p.R.db.collection("a").where("x", "==", 1).limit(3).get(); assert.deepStrictEqual(p.J, []); p.arrive(); assert.strictEqual(await r, "ok get"); assert.deepStrictEqual(p.J, ["init p", "db.a.where(x,==,1).limit(3).get()"]); });
  await t("connexion : utilisateur absent, puis présent ; écoute rejouée", async () => { const p = page(); let u; p.R.auth.onAuthStateChanged((x) => { u = x; }); assert.strictEqual(p.R.auth.currentUser, null); p.arrive(); await 0; await 0; assert.strictEqual(u.uid, "u1"); assert.strictEqual(p.R.auth.currentUser.uid, "u1"); });
  await t("écoute arrêtée avant l'arrivée : jamais appelée", async () => { const p = page(); let u = 0; const off = p.R.auth.onAuthStateChanged(() => { u++; }); off(); p.arrive(); await new Promise((r) => setTimeout(r, 5)); assert.strictEqual(u, 0); });
  await t("onSnapshot : arrêt transmis", async () => { const p = page(); const off = p.R.db.collection("a").onSnapshot(() => {}); p.arrive(); await new Promise((r) => setTimeout(r, 5)); off(); assert.deepStrictEqual(p.J.slice(1), ["db.a.onSnapshot", "arrêt db.a"]); });
  await t("erreur de connexion : transmise avec son code", async () => { const p = page(), r = p.R.auth.signInAnonymously(); p.arrive(); await assert.rejects(r, (e) => e.code === "auth/x"); });
  await t("plusieurs écritures ensemble : même ordre", async () => { const p = page(), b = p.R.db.batch(); b.set(p.R.db.collection("a").doc("1"), { v: 1 }).set(p.R.db.collection("a").doc("2"), { v: 2 }); const r = b.commit(); p.arrive(); assert.strictEqual(await r, "lot"); assert.deepStrictEqual(p.J.slice(1), ['lot.set db.a.doc(1){"v":1}', 'lot.set db.a.doc(2){"v":2}', "lot.commit"]); });
  await t("une fois Firebase là : appels directs, une seule mise en route", async () => { const p = page(); p.arrive(); p.w.__wzFirebaseLa(); assert.strictEqual(await p.R.db.collection("b").doc("1").set({ a: 1 }), "ok set"); assert.deepStrictEqual(p.J, ["init p", 'db.b.doc(1).set({"a":1})']); });
  await t("version d'essai : le blocage est posé avant la première demande", async () => { const p = page(); p.w.__wzAvantFirebase = () => p.J.push("blocage"); const r = p.R.db.collection("a").add({}); p.arrive(); await r; assert.deepStrictEqual(p.J, ["init p", "blocage", "db.a.add({})"]); });
  console.log("firebase-apres : OK (" + n + " cas)");
})().catch((e) => { console.error(e); process.exit(1); });
