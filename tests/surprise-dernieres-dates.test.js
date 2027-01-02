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
// une fiche par heure de début : d'autres dates sur l'autre fiche, on n'annonce pas de fin
const n = /\n  function autreHeure\(ev\) \{[\s\S]*?\n  \}\n/.exec(fs.readFileSync(path.join(__dirname, "..", "nouveau/surprise.js"), "utf8"));
assert.ok(n, "la fonction autreHeure() a changé de place");
const autre = (l, ev) => new Function("allEvents", "D", n[0] + "return autreHeure;")(() => l, () => "2027-01-02")(ev);
const claque = { id: "tms-1ysu03d-2000", date: "2027-01-03", dateFin: "2027-01-17" };
assert.strictEqual(autre([claque, { id: "tms-1ysu03d-1900", date: "2027-02-06" }], claque), true);
assert.strictEqual(autre([claque, { id: "tms-1ysu03d-1900", date: "2026-12-20" }, { id: "tms-autre-1900", date: "2027-02-06" }], claque), false, "fiche passée ou autre spectacle");
assert.strictEqual(autre([claque, { id: "oa-1", date: "2027-02-06" }], { id: "oa-2" }), false);
const f = (id) => ({ id, date: "2027-01-24" }), oa = ["oa-91388769-2026-12-10", "oa-91388769-2026-12-10-h2000", "oa-91388769-2026-12-10-h2100"].map(f), pq = [f("pq-116528"), f("pq-116528-h1500")];
oa.concat(pq).forEach((e) => assert.strictEqual(autre(oa.concat(pq), e), true, e.id));
assert.strictEqual(autre([f("pq-116528"), f("pq-116529-h1500"), f("oa-913887-2026-12-10")], f("pq-116528")), false, "une autre sortie ne compte pas");
console.log("Dernières dates : 9 cas réussis");
