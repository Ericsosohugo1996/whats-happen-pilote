// Accueil plus léger : recherche, ancien panneau de surprise, itinéraire, visite guidée et fêtes chargés après l'affichage. Lancer : node tests/depart-leger.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), R = path.join(__dirname, ".."), lire = (f) => fs.readFileSync(path.join(R, f), "utf8");
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok -", nom); };
const tard = lire("plus-tard.js"), paquets = Object.values(require("../lots.js")).flat();
test("sortis du départ, demandés juste après", () => { for (const f of ["nouveau/recherche.js", "surprise-me.js", "itinerary-me.js", "welcome-tour.js"]) { assert(!paquets.includes(f), f); assert(tard.includes('"min/' + f + '"'), f); } assert(tard.indexOf("min/surprise-me.js") < tard.indexOf("min/itinerary-me.js")); });
test("avant le vrai fichier : rien n'est filtré, et il est demandé", () => {
  let d = 0; const w = { __wzPlusTard: () => { d++; }, __wzIsoDay: () => "2027-01-02" }; w.window = w; vm.createContext(w); vm.runInContext(lire("nouveau/recherche-attente.js"), w);
  const tenu = w.WzRecherche, r = tenu.lire("Concert demain"); assert.strictEqual(d, 1); assert(tenu.attente && tenu.garde({}, r) && r.types.length === 0 && r.p === null);
  let relue = 0; w.document = { querySelectorAll: () => [{ value: "concert demain", dispatchEvent: () => { relue++; } }, { value: " ", dispatchEvent: () => { relue += 10; } }] }; w.Event = class {}; w.CITIES = {}; w.state = { city: "lyon" };
  vm.runInContext(lire("nouveau/recherche.js"), w);
  assert.strictEqual(w.WzRecherche, tenu, "même objet pour ceux qui le tenaient déjà"); assert(!tenu.attente); assert.strictEqual(relue, 1); assert.strictEqual(tenu.lire("concert demain").p, "tomorrow");
  assert(/WzRecherche && !window\.WzRecherche\.attente \?/.test(lire("free-search.js")));
});
test("fêtes : aux mêmes dates que dans leurs fichiers", () => {
  const s = /<script id="wz-fetes">([\s\S]*?)<\/script>\n?<?/.exec(lire("index.html").replace(/<\\\/script>/g, "<FIN>"))[1];
  const le = (m, j) => { let e = ""; vm.runInNewContext(s, { Date: class { getMonth() { return m - 1; } getDate() { return j; } }, document: { write: (x) => { e += x; } } }); return /noel\.js/.test(e) && /nouvel-an\.js/.test(e); };
  for (const [m, j] of [[11, 27], [12, 18], [12, 25], [12, 31], [1, 1]]) assert(le(m, j), m + "/" + j); for (const [m, j] of [[1, 2], [7, 14], [11, 1]]) assert(!le(m, j), m + "/" + j);
  assert(/m === 11 && day >= 27/.test(lire("noel.js")) && /m === 12 && day >= 18\) \|\| \(m === 1 && day === 1\)/.test(lire("nouvel-an.js")));
});
test("visite guidée : un nouveau visiteur n'est pas pris pour un habitué", () => { assert(/__wzDejaVenu/.test(lire("welcome-tour.js"))); assert(paquets.indexOf("plus-tard.js") < paquets.indexOf("fast-open.js")); });
console.log(n + " tests réussis");
