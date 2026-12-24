// Tests des calculs gardés en mémoire (vitesse) — aucun accès réseau. Lancer :  node tests/vitesse-calculs.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), R = require("../recurrence.js");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };

test("ouvert ce jour-là : date simple, période, jours de la semaine", () => {
  const O = R.isOpenOn;   // le 24/12/2026 est un jeudi (4)
  assert(O({ date: "2026-12-24" }, "2026-12-24")); assert(!O({ date: "2026-12-24" }, "2026-12-25"));
  const p = { date: "2026-12-20", dateDebut: "2026-12-20", dateFin: "2026-12-30", jours: [4] };
  assert(O(p, "2026-12-24")); assert(!O(p, "2026-12-25")); assert(!O(p, "2026-12-31"));
  assert(O({ date: "2026-12-01", periodes: [["2026-12-01", "2026-12-05"], ["2026-12-23", "2026-12-26"]] }, "2026-12-25"));
});
test("liste de la ville : gardée tant que rien ne change, refaite sinon", () => {
  const src = lire("app.js"), a = src.indexOf("let __visGarde"), b = src.indexOf("function visibleEvents()", a); assert(a > 0 && b > a);
  const l = [{ id: 1, city: "lyon", category: "Expo", lat: 1, lng: 1 }, { id: 2, city: "lyon", category: "Musique", lat: 1, lng: 1 }, { id: 3, city: "paris", category: "Expo", lat: 1, lng: 1 }];
  const state = { city: "lyon", userPos: null, radiusKm: 5, selectedCategories: new Set(), selectedArrondissement: null }; let jour = "2026-12-24";
  const f = new Function("window", "state", "allEvents", "parisIsoDate", "referencePoint", "haversineKm", src.slice(a, b) + "; return baseVisibleEvents;")({}, state, () => l.slice(), () => jour, () => ({ lat: 1, lng: 1 }), () => 0);
  const ids = () => f().map((e) => e.id).join(), x = f(); assert.strictEqual(ids(), "1,2"); assert.strictEqual(f()[0], x[0]);
  x.length = 0; assert.strictEqual(ids(), "1,2");   // trier ou vider la copie ne touche pas à l'original
  l[0].photo = "p.jpg"; assert.strictEqual(f()[0].photo, "p.jpg"); l[1].description = "d"; assert.strictEqual(f()[1].description, "d");
  state.selectedCategories.add("Expo"); assert.strictEqual(ids(), "1"); state.selectedCategories.clear(); state.city = "paris"; assert.strictEqual(ids(), "3");
  state.city = "lyon"; l.push({ id: 4, city: "lyon", category: "Expo", lat: 1, lng: 1 }); assert.strictEqual(ids(), "1,2,4");
  const g = f()[0]; jour = "2026-12-25"; assert.notStrictEqual(f()[0], g);
});
console.log(n + " tests réussis");
