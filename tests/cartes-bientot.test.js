// « À ne pas manquer bientôt » : les cartes déjà vues restent devant quand d'autres sorties arrivent (Rennes et Rouen, 01/01/2027). Lancer : node tests/cartes-bientot.test.js
const assert = require("assert"), fs = require("fs"), path = require("path");
const s = fs.readFileSync(path.join(__dirname, "..", "nouveau", "nouveau.js"), "utf8"), a = s.indexOf("  var suivantes = "), b = s.indexOf("  function carteDe(c, i) {");
assert(a > 0 && b > a);
const J = "2027-01-01", E = (id, date, note) => ({ id, date: date || J, photo: "x.webp", note: note || 0 }), ids = (l) => l.map((e) => e.id).join("");
let tous = []; const montrees = { k: "", ids: [] }, w = { WzSelection: { passee: () => false, choisir: (t) => t.slice().sort((x, y) => y.note - x.note) }, __wzIsoDay: (n) => n ? "2027-01-31" : J };
const bientot = () => new Function("window", "WzSelection", "S", "query", "baseVisibleEvents", "bad", "digne", "matchesPeriod", "evOf", "montrees", "memeVue", s.slice(a, b) + "return bientot;")(w, w.WzSelection,
  () => ({ city: "rennes", selectedCategories: new Set() }), () => "", () => tous, {}, () => true, (e) => e.date === J, (id) => tous.find((e) => e.id === id), montrees, (p) => p);
const A = E("A", J, 1), B = E("B", "2027-01-06", 9), C = E("C", "2027-01-07", 5), D = E("D", J, 20);
let f = bientot(); tous = [A, B, C];
assert.strictEqual(ids(f("today", "rennes|today")), "ABC", "la sortie du jour d'abord, puis les plus belles à venir");
tous = [A, B, C, D]; assert.strictEqual(ids(f("today", "rennes|today")), "ABCD", "la nouvelle passe derrière celles déjà vues");
tous = [A, C, D]; assert.strictEqual(ids(f("today", "rennes|today")), "ACD", "une sortie retirée s'en va");
// cartes préparées par le robot, dont une sortie de plusieurs jours pas encore remise au jour par ongoing-events.js
f = bientot(); montrees.k = "today"; montrees.ids = ["A", "R"]; w.__wzTete = { ville: "rennes", jour: J, l: [A, E("R")] }; tous = [B, A, E("R", "2026-12-01")];
const l = f("today", "rennes|today"); assert.strictEqual(ids(l).slice(0, 2), "AR", "les cartes préparées restent devant"); assert.strictEqual(l[1].date, J, "avec la date du robot"); assert.strictEqual(ids(l).split("R").length, 2, "jamais deux fois la même");
tous = [B, A]; assert(!/R/.test(ids(bientot()("today", "rennes|today"))), "absente des sorties reçues : retirée");
montrees.k = "tomorrow"; assert.strictEqual(ids(bientot()("today", "rennes|today")), "AB", "autre moment : choix neuf");
assert(/vues\.slice\(0, 2\)/.test(s) && /strip\.lieu === lieu && suivantes\.k === lieu/.test(s));
console.log("cartes-bientot : tout est bon");
