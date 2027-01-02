// Tests de pages-stables.js — aucun accès réseau, dossier temporaire.
// Lancer :  node tests/pages-stables.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const S = require("../pages-stables.js");
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok —", nom); };
const V = { bayeux: ["Bayeux", "14"], "saint-cyprien": ["Saint-Cyprien", "66"], lyon: ["Lyon", "lyon"] };

test("minimum : 5 pour une page déjà en ligne, 12 pour une nouvelle", () => {
  assert.strictEqual(S.minimum(V, "bayeux", "14", 12), 5); assert.strictEqual(S.minimum(V, "billere", "64", 12), 12);
});
test("deux communes du même nom : l'adresse reste à la première", () => {
  assert.strictEqual(S.minimum(V, "saint-cyprien", "42", 12), 12); assert(S.prisePar(V, "saint-cyprien", "42")); assert(!S.prisePar(V, "saint-cyprien", "66"));
});

const d = fs.mkdtempSync(path.join(os.tmpdir(), "stables-")), lire = (f) => fs.readFileSync(path.join(d, f, "index.html"), "utf8");
const poser = (f) => { fs.mkdirSync(path.join(d, f), { recursive: true }); fs.writeFileSync(path.join(d, f, "index.html"), "PLEINE"); };
const outils = { shell: (o) => "<meta name=\"theme-color\">" + o.body, esc: String, nameKey: (s) => s.toLowerCase(), sortEv: (l) => l, today: "2026-12-24", SITE: "https://x", DAYS: 14,
  km: (a, b, c, e) => Math.hypot(a - c, b - e) * 100, itemsHtml: (l) => l.map((e) => "[" + e.id + "]").join("") };
const faire = (hub, propres, anciennes = []) => S.completer({ dossier: d, connus: { villes: V, sous: ["lyon/expos", "lyon/concerts", "bayeux/expos"] }, ents: [{ kind: "ville", slug: "lyon", name: "Lyon", key: "lyon" }],
  communes: [["Bayeux", "14", 49.27, -0.7], ["Saint-Cyprien", "42", 45.5, 4.2], ["Saint-Cyprien", "66", 42.6, 3]], cities: { lyon: "Lyon", caen: "Caen" }, coords: { lyon: [45.7, 4.8], caen: [49.18, -0.37] }, hubs: { caen: hub, lyon: [] }, propres: () => propres, outils, anciennes });

test("page légère : sorties de la commune, puis des environs, jamais présentées à Google", () => {
  poser("lyon"); poser("lyon/concerts"); fs.writeFileSync(path.join(d, "communes.json"), JSON.stringify(V));
  const r = faire([{ id: "a", lat: 49.27, lng: -0.7 }, { id: "b", lat: 49.25, lng: -0.6 }, { id: "loin", lat: 48.9, lng: -0.7 }], [{ id: "a" }]);
  const h = lire("bayeux"); assert(/noindex/.test(h)); assert(/1 sortie à Bayeux/.test(h)); assert(/\[a\].*20 km.*\[b\]/s.test(h)); assert(!/loin/.test(h));
  assert.deepStrictEqual(r, { legeres: 2, renvois: 2 });
});
test("page ciblée disparue : renvoi ; page encore là : intacte", () => {
  assert(/url=\/sorties\/lyon\//.test(lire("lyon/expos"))); assert.strictEqual(lire("lyon/concerts"), "PLEINE"); assert.strictEqual(lire("lyon"), "PLEINE");
});
test("page perdue avant cette règle : renvoi, sauf ville inconnue", () => {
  const r = faire([], [], ["lyon/marches", "lyon/concerts", "inconnue/expos"]);
  assert(/url=\/sorties\/lyon\//.test(lire("lyon/marches"))); assert(/noindex/.test(lire("lyon/marches"))); assert.strictEqual(lire("lyon/concerts"), "PLEINE"); assert(!fs.existsSync(path.join(d, "inconnue"))); assert(r.renvois >= 1);
  const l = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "adresses-perdues.json"), "utf8")); assert(l.length > 500 && new Set(l).size === l.length && l.every((x) => /^[a-z0-9-]+\/[a-z0-9-]+$/.test(x)));
});
test("la nuit suivante, les adresses sont relues", () => {
  S.ecrire(d, V, [{ kind: "commune", slug: "billere", name: "Billère", dept: "64" }]);
  const m = S.lire(d); assert.deepStrictEqual(m.villes.billere, ["Billère", "64"]); assert.deepStrictEqual(m.villes.bayeux, V.bayeux); assert(m.sous.includes("lyon/expos"));
  assert.deepStrictEqual(S.lire(path.join(d, "absent")), { villes: {}, sous: [] });
});
console.log(n + " tests réussis");
