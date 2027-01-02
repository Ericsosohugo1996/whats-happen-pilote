// Pages Saint-Valentin : deux listes séparées, pas de sorties pour enfants ni de doublons (saint-valentin.js). Lancer : node tests/saint-valentin.test.js
"use strict";
const assert = require("assert"), { trier } = require("../saint-valentin.js"), S = require("../pages-saison.js");
const e = (title, date = "2027-02-13", time = "20:00", category = "Musique") => ({ title, date, time, category }), o = { an: "2027", estDe: (x) => S.estDe("saint-valentin", x), doute: (x) => x.doute };
const base = Array.from({ length: 15 }, (_, i) => e("Artiste" + "abcdefghijklmno"[i])), t = (l) => trier(l, o);
assert.strictEqual(t(base).n, 15); assert.strictEqual(t(base.slice(1)), null, "aucune sortie spéciale : 15 idées au moins");
const r = t(base.slice(0, 7).concat(e("Dîner spectacle Saint-Valentin", "2027-02-14", "12:00", "Spectacles")));
assert.deepStrictEqual([r.special.length, r.idees.length, r.n], [1, 7, 8]); assert.strictEqual(t(base.slice(0, 6).concat(e("Saint-Valentin"))), null);
const non = [e("Guignol et la Reine"), e("Contes", "2027-02-13", "20:00", "Spectacles"), e("Concert du midi", "2027-02-13", "12:30"), e("Veille", "2027-02-11"), e("Lendemain", "2027-02-15"), e("Bal ANNULÉ"), e("Soirée célibataires"), e("Marché", "2027-02-13", "18:00", "Marché"), Object.assign(e("Douteux"), { doute: true }), e("Sans heure", "2027-02-13", "")];
non[1].title = "Spectacle jeune public"; assert.strictEqual(t(base.concat(non)).n, 15, t(base.concat(non)).idees.map((x) => x.title).join());
assert.strictEqual(t(base.concat(e("Folia"), e("Folia - Tournée"), e("Folia", "2027-02-12"))).n, 16, "la même tournée une seule fois");
assert.strictEqual(t(base.concat(e("BEN plg + Rob"), e("Ben Plg - Caen"), e("Nuit techno"))).n, 16);
console.log("saint-valentin : OK");
