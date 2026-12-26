// Les goûts dans « Surprends-moi » (idea.js) : lus dans ce que la personne garde déjà, jamais devinés. Lancer : node tests/surprise-gouts.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "idea.js"), "utf8");
const morceau = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, "repère introuvable dans idea.js : " + a); return src.slice(i, j); };
const c = vm.createContext({});
vm.runInContext(morceau("  function normT(s)", "\n") + "\n" + morceau("  var GENRES = ", "  function gouts() {") + morceau("  function goutBonus(n)", "\n") + "\nthis.g = goutsDe; this.b = goutBonus;", c);
const g = (...x) => JSON.parse(JSON.stringify(c.g(...x))), t = (n, f) => { f(); console.log("ok", n); };
const e = (title, category, o) => Object.assign({ title, category }, o);
t("rien de gardé, ou une seule sortie : aucun goût", () => { assert.deepStrictEqual(g([], [], undefined), {}); assert.deepStrictEqual(g([e("A", "Musique")], [], []), {}); });
t("deux sorties du même genre : un goût, favoris et « J'y vais » ensemble", () => assert.deepStrictEqual(g([e("A", "Musique"), e("X", "Expo")], [{ titre: "B", genre: "Musique" }], []), { Musique: 2 }));
t("la même sortie à plusieurs dates, ou gardée deux fois, ne compte qu'une fois", () => assert.deepStrictEqual(g([e("Hamlet", "Spectacles"), e("HAMLET", "Spectacles")], [{ titre: "Hamlet", genre: "Spectacles" }], [{ placeName: "Hamlet", category: "Culture" }]), {}));
t("un lieu, un bar ou une rubrique « Divers » ne disent rien d'un goût", () => assert.deepStrictEqual(g([e("Louvre", "Expo", { isPlace: true }), e("Orsay", "Expo", { isPlace: true }), e("a", "Divers"), e("b", "Divers"), e("c", "Bar"), e("d", "Bar")], [], []), {}));
t("un souvenir, moins précis, compte pour moitié", () => { const s = (n, k) => Array.from({ length: n }, (_, i) => ({ placeName: "Lieu " + i, category: k })); assert.deepStrictEqual(g([], [], s(3, "Soirée")), {}); assert.deepStrictEqual(g([], [], s(4, "Soirée")), { Musique: 2, "Soirée": 2, Festival: 2 }); assert.deepStrictEqual(g([], [], s(9, "Autre")), {}); });
t("le coup de pouce reste plus faible que la règle des 2 km", () => { assert.strictEqual(c.b(undefined), 0); assert.strictEqual(c.b(2), 120); assert.strictEqual(c.b(50), 180); assert.ok(c.b(50) < 400); });
