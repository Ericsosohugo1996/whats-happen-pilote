// Santé des fiches (sante-fiches.js). Lancer : node tests/sante-fiches.test.js
const assert = require("assert"), S = require("../sante-fiches.js");
const pleine = { id: "1", title: "Concert", date: "2027-01-05", time: "20:00", price: "12 €", photo: "x.jpg", description: "Un long texte qui raconte vraiment ce concert.", link: "https://a", city: "lyon", lat: 45.76, lng: 4.83, source: "a" };
assert.strictEqual(S.note(pleine), 5);
assert.strictEqual(S.note({ ...pleine, time: "00:00", price: "Voir sur place", photoGeneric: true, description: "Événement importé depuis DataTourisme (licence ouverte, ADN Tourisme).", link: "" }), 0);
assert.strictEqual(S.note({ ...pleine, description: "" }, new Set(["1"])), 5, "texte rangé à part");
const V = { nom: "Lyon", lat: 45.76, lng: 4.83 };
assert.strictEqual(S.suspecte(pleine, V), ""); assert.ok(/caractères/.test(S.suspecte({ ...pleine, title: "F&amp;te" }, V))); assert.ok(/annulée/.test(S.suspecte({ ...pleine, title: "Concert ANNULÉ" }, V)));
assert.ok(/80 km/.test(S.suspecte({ ...pleine, lat: 48.85, lng: 2.35 }, V))); assert.ok(/prix/.test(S.suspecte({ ...pleine, price: "25 000 €" }, V))); assert.ok(/finit/.test(S.suspecte({ ...pleine, dateFin: "2027-01-01" }, V)));
assert.strictEqual(S.doublons([pleine, { ...pleine, id: "2" }, { ...pleine, id: "3", lat: 45.9 }]).length, 1, "même titre ailleurs : pas un doublon");
// la version complète est lue avant « .soon », et une même sortie n'est comptée qu'une fois
const m = S.mesurer({ lyon: [pleine, { ...pleine, description: undefined }, { ...pleine, id: "9", date: "2027-03-01" }] }, { lyon: V, brest: V }, "2027-01-01");
assert.strictEqual(m.toutes.sorties, 1); assert.strictEqual(m.toutes.completes, 100); assert.deepStrictEqual(m.pauvres, ["brest", "lyon"]);
// alertes : il faut trois jours d'historique et une vraie chute
const j = (n, x) => ({ jour: "2027-01-0" + n, heure: 77, prix: 35, photo: 63, texte: 71, lien: 93, sorties: 1000, suspectes: 0, villes: { lyon: 100 }, ...x }), H = [j(1), j(2), j(3)];
const jour = (t, v) => ({ jour: "2027-01-04", toutes: { heure: 77, prix: 35, photo: 63, texte: 71, lien: 93, sorties: 1000, ...t }, villes: { lyon: v || 100 }, suspectes: {} });
assert.deepStrictEqual(S.alertes(jour(), H), []); assert.deepStrictEqual(S.alertes(jour({ prix: 30 }), H), []); assert.deepStrictEqual(S.alertes(jour({ prix: 5 }), H.slice(0, 2)), []);
assert.strictEqual(S.alertes(jour({ prix: 20 }), H).length, 1); assert.strictEqual(S.alertes(jour({}, 20), H).length, 1); assert.strictEqual(S.alertes(jour({ sorties: 500 }), H).length, 1);
// controle-site.js reprend les alertes du jour, jamais celles d'un autre jour ni un fichier absent
const { sante } = require("../controle-site.js"), f = require("path").join(require("os").tmpdir(), "wz-sante-" + process.pid + ".json");
require("fs").writeFileSync(f, JSON.stringify({ jour: "2027-01-04", alertes: ["a", "b"] }));
assert.strictEqual(sante(f, "2027-01-04"), "a ; b"); assert.strictEqual(sante(f, "2027-01-05"), ""); assert.strictEqual(sante(f + "x", "2027-01-04"), ""); require("fs").unlinkSync(f);
console.log("sante-fiches : tout est bon");
