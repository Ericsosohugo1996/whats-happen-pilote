// « Dernière date annoncée » et « Plus que 3 dates » ne s'écrivent que si c'est vrai jusqu'à la fin de la sortie.
// Lancer :  node tests/surprise-dernieres-dates.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const m = /\n  function left\(ev\) \{[\s\S]*?\n  \}\n/.exec(fs.readFileSync(path.join(__dirname, "..", "nouveau/surprise.js"), "utf8"));
assert.ok(m, "la fonction left() a changé de place");
const left = new Function(m[0] + "return left;")();
const seul = (d) => [d, d];
// une fois par mois : il reste trois dates, la première n'est pas la dernière
assert.deepStrictEqual(left({ date: "2027-01-07", dateFin: "2027-03-18", periodes: ["2027-01-07", "2027-02-25", "2027-03-18"].map(seul) }), ["2027-01-07", "2027-02-25", "2027-03-18"]);
// onze dates jusqu'en juin : plus de trois, aucune phrase « Plus que »
assert.ok(left({ date: "2027-01-12", dateFin: "2027-06-23", periodes: ["2027-01-12", "2027-02-03", "2027-02-10", "2027-03-03", "2027-06-23"].map(seul) }).length > 3);
// une vraie dernière date
assert.deepStrictEqual(left({ date: "2027-02-07", dateFin: "2027-02-07", periodes: [seul("2027-01-07"), seul("2027-02-07")] }), ["2027-02-07"]);
// sans période ni jour d'ouverture : on ne sait pas
assert.strictEqual(left({ date: "2027-01-07", dateFin: "2027-03-18" }), null);
console.log("Dernières dates : 4 cas réussis");
