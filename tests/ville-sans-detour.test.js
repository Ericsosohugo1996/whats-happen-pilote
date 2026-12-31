// Lien vers une ville (/?ville=lyon) : l'écran « Que fais-tu aujourd'hui ? » n'est jamais entrevu avant l'accueil de la ville ; et l'accueil ne saute plus.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const html = lire("index.html"), a = html.indexOf("function ready(){"), code = html.slice(a, html.indexOf("window.__wzHomeReady=ready;", a));
function pret(search, classes, vue) {
  const present = new Set(["wz-home-v2-css", "wz-locate-top", "wz-pop-cities", "wz-chips", "nv-hero"]);
  const ctx = { location: { search }, window: { __wzVilleVue: vue }, document: { body: { classList: { contains: (c) => classes.includes(c) } }, getElementById: (id) => (present.has(id) ? { sheet: {} } : null) } };
  return vm.runInNewContext(code + ";ready()", ctx);
}
assert.strictEqual(pret("?ville=lyon&page=accueil", ["wz-v2", "wz-nocity"]), false, "ville demandée, pas encore là : on attend");
assert.strictEqual(pret("?ville=lyon&page=accueil", ["wz-v2"]), true, "la ville est là : on ouvre");
assert.strictEqual(pret("?ville=inconnue", ["wz-v2", "wz-nocity"], 1), true, "ville inconnue : l'écran de choix s'ouvre");
assert.strictEqual(pret("", ["wz-v2", "wz-nocity"]), true, "sans ville : l'écran de choix, comme avant");
assert.ok(/\[\?&\]ville=.*__wzVilleVue\) return false/.test(lire("warm-theme.js")), "même règle dans warm-theme.js");
assert.ok(/function unhide\(\) \{ window\.__wzVilleVue = 1;/.test(lire("deeplink.js")));
const css = lire("nouveau/nouveau.css");
assert.ok(css.includes(".nv-count{white-space:nowrap}") && /\.nv-mqh b\{font-size:clamp\([^}]*white-space:nowrap\}/.test(css), "le compte et le titre restent sur une ligne");
console.log("ouverture d'une ville : OK");
