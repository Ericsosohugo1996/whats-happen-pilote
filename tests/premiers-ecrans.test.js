// plus-tard.js : Surprends-moi, puis le carnet et les amis d'abord, le reste ensuite ; comptes injoignables = le reste arrive quand même. Lancer : node tests/premiers-ecrans.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const code = fs.readFileSync(path.join(__dirname, "..", "plus-tard.js"), "utf8");
function depart(muet) {
  let t = 0; const file = [], mis = [], faits = []; let la = 0;
  const attente = (f, ms) => { file.push([t + (ms || 0), f]); return file.length; };
  const avance = (ms) => { const fin = t + ms; for (;;) { file.sort((a, b) => a[0] - b[0]); if (!file.length || file[0][0] > fin) break; const [q, f] = file.shift(); t = q; f(); } t = fin; };
  let bloquee = false;   // une file « dans l'ordre » s'arrête derrière un fichier qui ne répond pas
  const document = { createElement: () => ({}), addEventListener() {}, getElementById: () => null, documentElement: { classList: { contains: () => false } },
    body: { classList: { contains: () => false }, appendChild(s) { mis.push(s.src); if (!s.async && muet.test(s.src)) bloquee = true; if (!s.async && bloquee) return; attente(() => { faits.push(s.src); s.onload({ type: "load" }); }, 10); } } };
  const window = { __wzFeuille() {}, __wzFirebaseLa() { la++; } };
  vm.runInNewContext(code, { window, document, location: { hash: "", search: "" }, localStorage: { getItem: () => null }, URLSearchParams, setTimeout: attente, Date, Promise });
  window.__wzPlusTard(); window.__wzPlusTard();
  return { mis, faits, avance, la: () => la };
}
const rang = (l, x) => l.findIndex((f) => f.endsWith(x));
let d = depart(/^$/); assert.strictEqual(d.mis.length, 9, "les premiers seuls au départ"); assert(d.mis[0].endsWith("nouveau/surprise.js"));
d.avance(5000); assert(rang(d.faits, "firestore-compat.js") < rang(d.faits, "storage-compat.js") && rang(d.faits, "storage-compat.js") < rang(d.faits, "souvenirs.js") && rang(d.faits, "souvenirs.js") < rang(d.faits, "friends.js"), "la base avant le carnet et les amis");
assert(rang(d.faits, "friends.js") < rang(d.faits, "bars-publish.js") && rang(d.faits, "bars-publish.js") < rang(d.faits, "soirees.js")); assert.strictEqual(d.la(), 1);
d.avance(20000); assert.strictEqual(new Set(d.mis).size, d.mis.length, "aucun fichier deux fois"); assert.strictEqual(d.faits.length, d.mis.length);
const n = d.mis.length; (code.match(/"(min\/[^"]+\.js)"/g) || []).forEach((f) => assert(d.mis.includes(f.slice(1, -1)), f));
d = depart(/firebase-/); d.avance(5000); assert.strictEqual(rang(d.faits, "bars-publish.js"), -1); d.avance(5000);
assert(rang(d.faits, "bars-publish.js") > 0 && rang(d.faits, "delete-account.js") > 0, "comptes injoignables : le reste arrive"); assert(n > 35);
console.log("premiers-ecrans : tout est bon");
