// Fiche : « J'y étais » seulement quand la sortie a commencé (nouveau/fiche.js). Lancer : node tests/boutons-fiche.test.js
const assert = require("assert"), fs = require("fs");
const s = fs.readFileSync(__dirname + "/../nouveau/fiche.js", "utf8"), j = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const D = (n) => { const d = new Date(j + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const corps = /  function moment\(ev\) \{[\s\S]*?\r?\n  \}/.exec(s)[0], h = /  var heure = function[^\r\n]*/.exec(s)[0];
const moment = new Function("window", h + corps + "return moment;")({ __wzIsoDay: D });
assert.strictEqual(moment({ date: D(2), time: "20:00" }), "avenir");
assert.strictEqual(moment({ date: D(-2), time: "20:00" }), "finie");
assert.strictEqual(moment({ date: D(-5), dateFin: D(5) }), "", "expo en cours");
assert.strictEqual(moment({ date: D(1), dateDebut: D(-5), dateFin: D(5) }), "", "commencée avant la date montrée");
assert.strictEqual(moment({ date: D(0), time: "" }), "", "heure inconnue aujourd'hui : on laisse le choix");
assert.strictEqual(moment({ date: D(0), time: "00:01" }), "");
assert.strictEqual(moment({ isPlace: true, date: null }), "", "un lieu ne change pas");
console.log("boutons-fiche : tout est bon");
