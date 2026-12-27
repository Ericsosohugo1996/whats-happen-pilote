"use strict";
// Calendrier de Paris : petit paquet + suite = exactement le fichier complet, et le fichier complet est repris au moindre doute.
const assert = require("node:assert/strict"), test = require("node:test"), fs = require("fs"), path = require("path");
const { ecrire, suite } = require("../colonnes.js");
const src = fs.readFileSync(path.join(__dirname, "..", "nouveau", "vitesse.js"), "utf8");
const bloc = src.slice(src.indexOf("  // petit paquet de Paris rangé"), src.indexOf("  var CLES = "));
const sansDescription = (e) => { const c = { ...e }; delete c.description; return c; };
const fichiers = (liste, limite, s) => { const proche = (e) => !e.date || e.date <= limite; return { soon: { s, ...ecrire(liste.filter(proche).map(sansDescription)) }, suite: suite(liste, proche, s) }; };
// un faux navigateur : seulement les fichiers donnés ; « demandes » garde les adresses appelées
function site(F) {
  const demandes = [], w = { fetch(u) { demandes.push(u); const d = F[u]; return Promise.resolve(new Response(JSON.stringify(d === undefined ? null : d), { status: d === undefined ? 404 : 200 })); } };
  new Function("window", "var version = 0;" + bloc)(w);
  return { demandes, lire: (u) => w.fetch(u).then((r) => r.json()) };
}
const S = "/data/events/paris.soon.json", C = "/data/events/paris.json", X = "/data/events-suite/paris.json";
const petite = [{ id: "a", date: "2026-12-25", description: "A" }, { id: "b", date: "2027-02-01", description: "B" }, { id: "c", date: null }, { id: "d", date: "2026-12-26", description: "", periodes: [["2026-12-26", "2026-12-27"]] }, { id: "e", date: "2027-03-01" }];

test("la liste refaite est exactement la liste complète, dans le même ordre", async () => {
  const vraie = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "events", "paris.json"), "utf8")), dates = vraie.map((e) => e.date || "").sort();
  for (const [l, lim] of [[petite, "2026-12-31"], [petite.slice(0, 1), "2026-12-31"], [petite, "2030-01-01"], [vraie, dates[Math.floor(dates.length * 0.4)]]]) {
    const f = fichiers(l, lim, "abc"), t = site({ [S]: f.soon, [X]: f.suite, [C]: "le fichier complet ne doit pas être demandé" });
    const soon = await t.lire(S); soon.forEach((e) => { e.photo = "changée par le site"; });
    assert.deepEqual(await t.lire(C), l); assert.deepEqual(t.demandes, [S, X]);
  }
});
test("au moindre doute, le fichier complet", async () => {
  const f = fichiers(petite, "2026-12-31", "abc");
  for (const x of [undefined, null, { ...f.suite, s: "autre" }, { ...f.suite, o: "11" }, { ...f.suite, r: ecrire(petite.slice(0, 1)) }]) {
    const t = site({ [S]: f.soon, [X]: x, [C]: petite }); await t.lire(S);
    assert.deepEqual(await t.lire(C), petite); assert.deepEqual(t.demandes, [S, X, C]);
  }
  const ancien = site({ [S]: ecrire(petite.map(sansDescription)), [C]: petite }); await ancien.lire(S);   // données d'avant, sans empreinte
  assert.deepEqual(await ancien.lire(C), petite); assert.deepEqual(ancien.demandes, [S, C]);
  const direct = site({ [C]: petite }); assert.deepEqual(await direct.lire(C), petite); assert.deepEqual(direct.demandes, [C]);   // lien vers une sortie lointaine
});
