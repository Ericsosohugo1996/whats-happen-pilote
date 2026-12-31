// photo-verifiee.js : la mémoire des noms rend l'ajout des lieux essentiels plus rapide, sans changer un seul lieu ajouté.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const racine = path.join(__dirname, ".."), src = fs.readFileSync(path.join(racine, "photo-verifiee.js"), "utf8"), R = require("../photo-regles.js");
const bout = (nom) => { const a = src.indexOf("  function " + nom + "("), b = src.indexOf("\n  }\n", a); assert.ok(a > 0, nom); return src.slice(a, b + 5); };
const a = src.indexOf("  var PLIS = "), b = src.indexOf("  function addEss(");
const rapide = vm.runInNewContext("(function (R, ESS) {" + src.slice(a, b) + bout("km") + bout("memeLieu") + bout("addEss") + bout("aAjouter") + "return addEss; })", { Map, Set, Math, Object, String, isFinite });
// la règle, écrite simplement
const km = (p, q) => { const r = Math.PI / 180, x = Math.sin((q.lat - p.lat) * r / 2), y = Math.sin((q.lng - p.lng) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(p.lat * r) * Math.cos(q.lat * r) * y * y)); };
const lent = (list, ess) => ess.filter((p) => !list.some((e) => e.id === p.id) && !list.some((e) => e.city === p.city && R.fold(e.title) === R.fold(p.title)) &&
  !(R.words(p.title, "").length >= 2 && list.some((e) => e.city === p.city && e.isPlace && isFinite(+e.lat) && km(p, e) <= 0.2 && R.words(p.title, "").filter((m) => R.words(e.title, "").includes(m)).length >= 2)));
let vus = 0, ecartes = 0;
for (const v of ["lyon", "rodez", "larochelle"]) {
  const lire = (f) => { try { return JSON.parse(fs.readFileSync(path.join(racine, "data", f, v + ".json"), "utf8")); } catch (e) { return []; } };
  const ess = lire("lieux-essentiels").filter((p) => p && p.id && p.title).map((p) => ({ ...p, city: v }));
  // chaque lieu essentiel a aussi un voisin tout proche au nom ressemblant, un autre un peu plus loin
  const list = lire("events").concat(lire("places").map((p) => ({ ...p, isPlace: true })), ess.filter((p, i) => i % 3 === 0).map((p, i) => ({ id: "x" + i, city: v, isPlace: true, title: "Le grand " + p.title + " (accès)", lat: +p.lat + (i % 2 ? 0.0012 : 0.0025), lng: p.lng })));
  const f = rapide(R, { [v]: ess }), ids = (l) => Array.from(l, (e) => e.id).join();
  const attendu = lent(list, ess);
  assert.strictEqual(ids(f(list)), ids(list.concat(attendu)), v); assert.strictEqual(ids(f(list)), ids(list.concat(attendu)), v + ", deuxième lecture");
  // une sortie remplacée sur place, une de plus, puis un lieu essentiel de plus : la liste gardée n'est pas resservie
  const manque = attendu[0];
  if (manque) {
    const autre = list.slice(); autre[0] = { ...manque };
    for (const l of [autre, list, list.concat({ ...manque })]) assert.strictEqual(ids(f(l)), ids(l.concat(lent(l, ess))), v + ", liste changée");
    const neuf = { ...manque, id: "neuf", title: "Zzyzx Qwerty", lat: 0, lng: 0 };
    ess.push(neuf); assert.strictEqual(ids(f(list)), ids(list.concat(lent(list, ess))), v + ", lieu ajouté"); ess.pop();
  }
  vus += ess.length; ecartes += ess.length - attendu.length;
}
assert.ok(vus > 50 && ecartes > 5, "de vrais cas : " + vus + " lieux, " + ecartes + " écartés");
console.log("lieux essentiels, plus vite et identiques : OK (" + vus + " lieux, " + ecartes + " écartés)");
