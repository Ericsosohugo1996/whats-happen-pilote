// Pages de villes : dates du week-end lisibles, même le dimanche. Lancer : node tests/dates-pages.test.js
const assert = require("assert"), { duAu } = require("../city-pages.js");
assert.strictEqual(duAu("2026-12-27", "2026-12-27"), "dimanche 27 décembre");
assert.strictEqual(duAu("2026-12-25", "2026-12-27"), "du 25 au 27 décembre");
assert.strictEqual(duAu("2027-01-01", "2027-01-03"), "du 1er au 3 janvier");
assert.strictEqual(duAu("2026-12-31", "2027-01-01"), "du 31 décembre au 1er janvier");
console.log("dates-pages : tout est bon");
