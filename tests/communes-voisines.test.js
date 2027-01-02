// Bas des pages de communes : sorties proches et pages voisines (communes-voisines.js). Lancer : node tests/communes-voisines.test.js
"use strict";
const assert = require("assert"), { creer } = require("../communes-voisines.js");
const nk = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// 0,09 degré = 10 km environ ; tout est sur une même ligne
const C = { Thann: 48, Cernay: 48.09, Belfort: 48.18, Loin: 49.8 };
const byName = new Map(Object.entries(C).map(([n, lat]) => [nk(n), [[n, "68", lat, 7]]]));
const ents = [{ kind: "ville", key: "b", name: "Belfort", slug: "belfort", ev: [] }, { kind: "ville", key: "l", name: "Loin", slug: "loin", ev: [] }, { kind: "commune", name: "Cernay", dept: "68", slug: "cernay", ev: [] }, { kind: "commune", name: "Thann", dept: "68", slug: "thann", ev: [] }];
const ev = (title, ville, plus) => ({ e: Object.assign({ title, place: "Salle, " + ville, ville, lat: C[ville], lng: 7, date: "2027-01-05", time: "20:00", category: "Musique" }, plus) });
const faire = (sorties) => creer({ ents, coords: { b: [C.Belfort, 7], l: [C.Loin, 7] }, byName, sorties, outils: { km: (a, b, c, d) => Math.hypot(a - c, b - d) * 111, nameKey: nk, titleKey: nk, venueOf: (e) => e.place.split(",")[0], isUrl: () => false, esc: String, skipReason: () => "", incertaine: (e) => e.doute, today: "2027-01-02", last: "2027-01-16", OUT: "sorties",
  locate: (m, e) => { const c = m.get(nk(e.ville)); return c ? { c: c[0] } : null; }, pickSpread: (l, max) => l.slice(0, max), itemsHtml: (l) => l.map((e) => e.title + " [" + e.__ou + "]").join("\n") } });
const base = [ev("Concert", "Cernay"), ev("Théâtre", "Cernay"), ev("Bal", "Belfort"), ev("Expo", "Belfort")], thann = Object.assign({}, ents[3], { ev: [{ title: "Déjà là" }] });
let h = faire(base.concat(ev("Ici même", "Thann"), ev("Déjà là", "Cernay"), ev("Position fausse", "Cernay", { lat: C.Belfort + 0.05 }), ev("Passée", "Cernay", { date: "2026-12-30" }), ev("Trop tard", "Cernay", { date: "2027-02-20" }), ev("Sans position", "Cernay", { lat: 0 }), ev("Très loin", "Loin"), ev("Jour à vérifier", "Cernay", { doute: true }))).autour(thann);
assert.ok(/<h2>Autour de Thann/.test(h) && /moins de 20 km à vol/.test(h));
assert.ok(/Concert \[Salle, Cernay, 10 km\]/.test(h) && /Bal \[Salle, Belfort, 20 km\]/.test(h), "commune et distance écrites");
for (const t of ["Ici même", "Déjà là", "Position fausse", "Passée", "Trop tard", "Sans position", "Très loin", "Jour à vérifier"]) assert.ok(!h.includes(t), t);
assert.strictEqual(faire(base.slice(0, 2)).autour(thann), "", "moins de 3 sorties : rien");
// page « ce week-end » : seulement ces jours-là, à 20 km au plus
const wk = ["A", "B", "C"].map((t) => ev(t, "Cernay", { date: "2027-01-09" })), jours = { du: "2027-01-08", au: "2027-01-10", max: 12 }, r = faire(base.concat(wk)).autour(thann, jours);
assert.ok(r.n === 3 && /Autour de Thann ce week-end/.test(r.html) && /A \[Salle, Cernay, 10 km\]/.test(r.html) && !/Concert/.test(r.html));
assert.deepStrictEqual(faire(base.concat(wk.slice(1))).autour(thann, jours), { n: 0, html: "" });
h = faire(base).liens(thann);
assert.ok(/cernay\/">Cernay · 10 km<\/a>[\s\S]*belfort\/">Belfort · 20 km<\/a>/.test(h) && !/thann\/"|loin\//.test(h), "les plus proches d'abord, jamais soi-même");
assert.ok(/cernay\//.test(faire(base).communesAutour(ents[0])) && !/loin\//.test(faire(base).communesAutour(ents[0])), "la ville renvoie vers ses communes");
console.log("communes-voisines : OK");
