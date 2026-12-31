// La version d'essai n'écrit jamais dans le Firebase du vrai site ; avec ?base=essai, elle utilise le Firebase d'essai et y enregistre.
const test = require("node:test"), assert = require("node:assert"), vm = require("vm");
const { NAVIGATEUR, sansEmail } = require("../outils/version-essai.js");
function page(search, garde, projetForce) {
  const w = { location: { search }, console: { warn() {} }, setInterval: () => 0, clearInterval() {}, document: { body: { appendChild(b) { w.bandeau = b.textContent; } }, createElement: () => ({ style: {} }) },
    localStorage: { getItem: (k) => garde[k] || null, setItem: (k, v) => { garde[k] = v; } } };
  w.fetch = async (u) => "parti vers " + u; w.window = w; vm.createContext(w); vm.runInContext(NAVIGATEUR, w);
  let config; w.__wzFirebase = (c) => { config = c; }; w.__wzFirebase({ projectId: "whazup-46bb4" });
  const R = () => { const f = function () {}; ["set", "update", "delete", "add", "commit", "runTransaction"].forEach((k) => { f.prototype[k] = () => "écrit"; }); return f; };
  const f = { DocumentReference: R(), CollectionReference: R(), WriteBatch: R(), Firestore: R() };
  w.firebase = { firestore: f, app: () => ({ options: { projectId: projetForce || config.projectId } }) }; w.__wzAvantFirebase();
  return { w, config, ecrit: () => new f.DocumentReference().set({}), lot: () => new f.WriteBatch().commit() };
}
test("sans rien demander : base du vrai site, aucune écriture", async () => {
  const p = page("?ville=paris", {}); assert.equal(p.config.projectId, "whazup-46bb4");
  await assert.rejects(p.ecrit(), { code: "essai/lecture-seule" }); await assert.rejects(p.lot(), { code: "essai/lecture-seule" }); assert.match(p.w.bandeau, /rien n'est enregistré/);
});
test("?base=essai : Firebase d'essai, écritures permises, choix gardé, retour possible", async () => {
  const g = {}, p = page("?ville=epernay&base=essai", g); assert.equal(p.config.projectId, "whazup-essai"); assert.equal(p.ecrit(), "écrit"); assert.match(p.w.bandeau, /base de test/);
  assert.equal(page("", g).config.projectId, "whazup-essai");
  const n = page("?base=normale", g); assert.equal(n.config.projectId, "whazup-46bb4"); await assert.rejects(n.ecrit(), { code: "essai/lecture-seule" });
});
test("si le vrai Firebase était quand même ouvert, les écritures resteraient refusées", async () => {
  await assert.rejects(page("?base=essai", {}, "whazup-46bb4").ecrit(), { code: "essai/lecture-seule" });
});
test("email du jeudi et notifications : jamais envoyés, avec ou sans la base de test", async () => {
  for (const q of ["", "?base=essai"]) {
    const w = page(q, {}).w;
    await assert.rejects(w.fetch("https://ffb7b4de.sibforms.com/serve/x?isAjax=1", { method: "POST" })); await assert.rejects(w.fetch("https://whazup-push-reminder.exemple.workers.dev/"));
    assert.equal(await w.fetch("data/index.json"), "parti vers data/index.json");
  }
  const html = require("fs").readFileSync(require("path").join(__dirname, "../index.html"), "utf8");
  assert.match(html, /<iframe[^>]*sibforms/); assert.doesNotMatch(sansEmail(html), /sibforms\.com\/v2\/serve/);
});
