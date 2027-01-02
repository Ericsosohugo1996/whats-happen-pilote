// Les trois premières photos de la liste sont demandées avant le premier défilement, mais jamais avant la première photo ni avant les sorties. Lancer : node tests/premier-defilement.test.js
const assert = require("assert"), s = require("fs").readFileSync(require("path").join(__dirname, "..", "data-loader.js"), "utf8");
const a = s.indexOf("  var tot = 0;"), b = s.indexOf('  window.addEventListener("scroll", function () { defile = true;'); assert.ok(a > 0 && b > a);
function essai(economie) {
  const imgs = [1, 2, 3, 4, 5].map(() => ({ loading: "lazy" })), file = []; let apres;
  const w = { __wzApresPhoto: (f) => { apres = f; } }, doc = { querySelectorAll: () => imgs.map((i) => ({ querySelectorAll: () => i.loading === "lazy" ? [i] : [] })) };
  new Function("window", "document", "avance", "defile", "setTimeout", s.slice(a, b))(w, doc, economie ? null : {}, false, (f) => { file.push(f); return file.length; });
  const etat = () => imgs.map((i) => i.loading === "eager" ? 1 : 0).join("");
  assert.strictEqual(file.length, 0, "rien avant la première photo"); apres(); file.shift()(); assert.strictEqual(etat(), "00000", "rien avant les sorties");
  w.__wzSortiesLa = true; while (file.length) file.shift()(); return etat();
}
assert.strictEqual(essai(false), "11100"); assert.strictEqual(essai(true), "00000", "économie de données : rien d'avance");
console.log("premier-defilement : tout est bon");
