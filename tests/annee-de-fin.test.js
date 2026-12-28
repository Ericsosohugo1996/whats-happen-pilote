// Date de fin lointaine : l'année est écrite. node tests/annee-de-fin.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), R = require("../recurrence.js"), j = "2026-12-28";
assert.strictEqual(R.label({ dateDebut: "2026-12-18", dateFin: "2028-10-22", jours: [2, 3] }, j), "Mar. et mer., jusqu'au 22/10/2028");
assert.strictEqual(R.label({ dateDebut: "2026-12-18", dateFin: "2027-01-31", jours: [2, 3] }, j), "Mar. et mer., jusqu'au 31/01", "date proche : rien ne change");
assert.strictEqual(R.label({ dateDebut: "2027-12-01", dateFin: "2028-02-01" }, j), "Du 01/12/2027 au 01/02/2028");
assert.ok(/longDate = .*addDays\(today, 300\)/.test(fs.readFileSync(path.join(__dirname, "../sortie-pages.js"), "utf8")), "pages Google aussi");
console.log("4 tests réussis");
