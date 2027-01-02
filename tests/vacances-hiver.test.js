// Pages « Vacances d'hiver » : bonnes dates par zone, sorties pour les enfants seulement (vacances-hiver.js). Lancer : node tests/vacances-hiver.test.js
"use strict";
const assert = require("assert"), V = require("../vacances-hiver.js"), S = require("../pages-saison.js");
const cas = { lyon: ["Lyon", "69", 45.76, 4.84, "A"], lille: ["Lille", "59", 50.63, 3.06, "B"], paris: ["Paris", "75", 48.86, 2.35, "C"], ajaccio: ["Ajaccio", "2A", 41.92, 8.74, "Corse"], cayenne: ["Cayenne", "973", 4.94, -52.33, ""] };
const cities = {}, coords = {}, communes = []; for (const k of Object.keys(cas)) { const [n, d, a, b] = cas[k]; cities[k] = n; coords[k] = [a, b]; communes.push([n, d, a, b], ["Voisine", "01", a + 0.001, b]); }
V.preparer({ cities, coords, communes, km: (a, b, c, d) => Math.hypot(a - c, b - d) * 111, nameKey: (x) => x.toLowerCase() });
for (const k of Object.keys(cas)) assert.strictEqual((V.de(k, "2027-01-10") || { zone: "" }).zone, cas[k][4], k);
assert.deepStrictEqual(V.de("lyon", "2027-01-10"), { zone: "A", du: "2027-02-13", au: "2027-02-28", reprise: "2027-03-01" });
assert.strictEqual(V.de("lyon", "2028-01-10"), null, "année sans dates officielles : rien");
const jour = (d) => new Date(d + "T12:00:00Z").getUTCDay();
for (const a of Object.values(V.DATES)) for (const [du, au, r] of Object.values(a)) { assert.deepStrictEqual([jour(du), jour(au), jour(r)], [6, 0, 1]); assert.strictEqual(new Date(r) - new Date(au), 864e5); }
// les 96 départements de métropole, une seule zone chacun
const tous = Array.from({ length: 95 }, (_, i) => String(i + 1).padStart(2, "0")).filter((d) => d !== "20").concat("2A", "2B");
assert.strictEqual(tous.length, 96); for (const d of tous) assert.ok(V.zoneDe(d), d);
const e = (date, title) => ({ date, title, category: "Spectacles" }), ok = (x, k) => S.estDe("vacances-d-hiver", x, k, "2027-01-10");
assert.ok(ok(e("2027-02-13", "Heure du conte"), "lyon") && ok(e("2027-02-28", "Heure du conte"), "lyon"));
assert.ok(!ok(e("2027-02-12", "Heure du conte"), "lyon") && !ok(e("2027-03-01", "Heure du conte"), "lyon") && !ok(e("2027-02-08", "Heure du conte"), "lyon"));
assert.ok(!ok(e("2027-02-14", "Concert de rock"), "lyon") && !ok(e("2027-02-14", "Heure du conte"), "cayenne"));
// la saison finit avec la zone : Paris le 22 février, Lille le 8 mars
assert.deepStrictEqual([["paris", "2027-02-21"], ["paris", "2027-02-22"], ["lille", "2027-03-07"], ["lille", "2027-03-08"], ["cayenne", "2027-02-10"]].map(([k, d]) => S.phase("vacances-d-hiver", d, k)), ["saison", "attente", "saison", "attente", "attente"]);
console.log("vacances-hiver : OK");
