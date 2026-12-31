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
// deux billetteries, dates différentes en partie : une seule fiche, tous les jours des deux, aucun de plus
const lieu = { city: "paris", lat: 48.88, lng: 2.33, place: "Théâtre La Boussole, 29 rue de Dunkerque, 75010 Paris", time: "14:00" }, REP = require("../representations.js");
const tm = (o) => Object.assign({ ...lieu, id: "tms-1", source: "ticketmaster", title: "Max et la Pyramide Magique", date: "2027-01-09", dateDebut: "2027-01-09", dateFin: "2027-02-28", periodes: [["2027-01-09", "2027-01-10"], ["2027-02-28", "2027-02-28"]] }, o);
const fnac = (o) => Object.assign({ ...lieu, id: "oa-1", source: "openagenda", link: "https://openagenda.com/fnac-spectacles/events/max", title: "Max et la Pyramide Magique - Théâtre la Boussole, Paris", date: "2027-01-09", dateDebut: "2027-01-09", dateFin: "2027-06-27", periodes: [["2027-01-09", "2027-01-10"], ["2027-06-27", "2027-06-27"]] }, o);
const r = D.retirerDoublons([tm(), fnac()], { rememberOldId() {} }).items;
assert.strictEqual(r.length, 1); assert.deepStrictEqual(REP.joursDe(r[0]), ["2027-01-09", "2027-01-10", "2027-02-28", "2027-06-27"]);
assert.strictEqual(passe(tm(), fnac({ title: "Max et la Pyramide Magique - Tournée" }))[0], "tms-1,oa-1", "une tournée : peut-être d'autres villes");
assert.strictEqual(passe(tm(), fnac({ link: "https://openagenda.com/paris/events/max" }))[0], "tms-1,oa-1", "un agenda, pas une billetterie");
assert.strictEqual(passe(tm({ description: "Séances à 14 h et 16 h. " }), fnac())[0], "tms-1,oa-1", "deux séances le même jour");
console.log("9 tests réussis");
