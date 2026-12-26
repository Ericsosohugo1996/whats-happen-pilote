// Paquets de l'accueil (lots.js, alleger.js) : même ordre, aucun script oublié, aucun nom utilisé avant d'exister, stockage refusé.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const racine = path.join(__dirname, ".."), lire = (f) => fs.readFileSync(path.join(racine, f), "utf8"), LOTS = require("../lots.js"), html = lire("index.html");
test("index.html demande chaque paquet une fois, dans l'ordre, app.js entre le premier et le deuxième", () => {
  const l = [...html.matchAll(/<script defer src="min\/([^"]+)"><\/script>/g)].map((m) => m[1]);
  const noms = Object.keys(LOTS); assert.deepStrictEqual(l, [noms[0], "app.js", ...noms.slice(1)]);
});
test("chaque script existe et n'est que dans un seul paquet", () => {
  const tous = Object.values(LOTS).flat(); assert.strictEqual(new Set(tous).size, tous.length);
  for (const f of tous) assert.ok(fs.existsSync(path.join(racine, f)), f);
});
// (lu dans min/, où les noms internes aux fonctions sont raccourcis : pas de fausse alerte)
// mis bout à bout, un « let » ou une fonction existe dès le début du paquet : un voisin d'avant qui teste son nom ne verrait plus la même chose
test("aucun nom d'un script utilisé par un voisin placé avant lui dans le même paquet", () => {
  for (const [lot, membres] of Object.entries(LOTS)) membres.forEach((f, i) => {
    const code = lire("min/" + f), global = (nom) => { try { new vm.Script(code + ";\nlet " + nom); return false; } catch (e) { return /already been declared/.test(e.message); } };   // vrai nom du premier niveau, pas une variable d'une fonction
    for (const m of lire(f).matchAll(/^(?:async )?(?:function|let|const|class|var) ([\w$]{2,})/gm)) if (global(m[1])) for (const avant of membres.slice(0, i))
      assert.ok(!new RegExp("(?<![\\w$.\"'-])" + m[1].replace(/\$/g, "\\$") + "(?![\\w$-])").test(lire("min/" + avant)), lot + " : " + m[1] + " (" + f + ") est utilisé avant, dans " + avant);
  });
});
test("paquets fabriqués : le code des scripts, bout à bout", () => {
  for (const [lot, membres] of Object.entries(LOTS)) { const p = path.join(racine, "min", lot); if (fs.existsSync(p)) assert.ok(membres.every((f) => fs.existsSync(path.join(racine, "min", f))), lot); }
});
test("stockage refusé : une mémoire provisoire ; stockage normal : rien ne change", () => {
  const code = /<script>(\["localStorage","sessionStorage"\][\s\S]*?)<\/script>/.exec(html)[1];
  const refus = {}; for (const n of ["localStorage", "sessionStorage"]) Object.defineProperty(refus, n, { configurable: true, get() { throw new Error("refusé"); } });
  vm.runInNewContext(code, { window: refus });
  refus.localStorage.setItem("a", 1); assert.strictEqual(refus.localStorage.getItem("a"), "1"); assert.strictEqual(refus.localStorage.getItem("toString"), null); assert.strictEqual(refus.localStorage.length, 1);
  refus.localStorage.removeItem("a"); assert.strictEqual(refus.localStorage.getItem("a"), null);
  const vrai = { setItem() {}, removeItem() {}, length: 0 }, w = { localStorage: vrai, sessionStorage: vrai }; vm.runInNewContext(code, { window: w }); assert.strictEqual(w.localStorage, vrai);
});
test("version d'essai : le blocage des enregistrements passe avant le paquet de firebase-apres.js", () => {
  const lot = Object.entries(LOTS).find(([, l]) => l.includes("firebase-apres.js")); assert.ok(lot && html.includes('src="min/' + lot[0] + '"'));
  assert.match(lire("outils/version-essai.js"), /require\("\.\.\/lots\.js"\)/);
});
