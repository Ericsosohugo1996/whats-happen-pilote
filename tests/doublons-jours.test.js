// Fiche de plusieurs jours et fiche d'un seul de ces jours, à la même heure : node tests/doublons-jours.test.js
const assert = require("assert"), D = require("../doublons.js");
const f = (o) => Object.assign({ source: "openagenda", city: "toulouse", title: "Alice in Wonderland", time: "15:00", lat: 43.6167, lng: 1.2851 }, o);
const deux = () => f({ id: "a", place: "TMP, 40 rue principale 31820 Pibrac", date: "2027-01-23", periodes: [["2027-01-23", "2027-01-24"]] });
const un = (o) => f(Object.assign({ id: "b", title: "Alice in Wonderland - Théâtre Musical de Pibrac", place: "Theatre Musical, 40 rue Principale, 31820, Pibrac", date: "2027-01-24", lat: 43.6172 }, o));
const passe = (...l) => { const r = []; return [D.retirerDoublons(l, { rememberOldId: (k, p) => r.push(k.id + "<" + p.id) }).items.map((e) => e.id).join(), r.join()]; };
assert.deepStrictEqual(passe(deux(), un()), ["a", "a<b"], "réunies, l'ancien lien est gardé");
assert.strictEqual(passe(deux(), un({ date: "2027-01-25" }))[0], "a,b", "un jour que l'autre ne montre pas");
assert.strictEqual(passe(deux(), un({ time: "18:00" }))[0], "a,b", "autre heure");
assert.strictEqual(passe(deux(), un({ place: "Médiathèque, 12 rue du Bois", lat: 43.63 }))[0], "a,b", "autre lieu");
console.log("4 tests réussis");
