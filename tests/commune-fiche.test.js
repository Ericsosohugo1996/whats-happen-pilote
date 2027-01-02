// La vraie commune dans le titre d'une page de sortie. Lancer : node tests/commune-fiche.test.js
"use strict";
const assert = require("assert"), { creer } = require("../commune-fiche.js");
const nameKey = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// une même ligne : 0,01 degré = 1 km environ
const C = { Strasbourg: ["67", 48, 290000], Molsheim: ["67", 48.19, 9000], Ostwald: ["67", 48.05, 13000], Bischheim: ["67", 48.04, 200000], "Saint-Pons-la-Calm": ["30", 50, 500], Foix: ["09", 52, 9900], Montgaillard: ["09", 52.03, 1500] };
const byName = new Map(Object.entries(C).map(([n, [d, lat]]) => [nameKey(n), [[n, d, lat, 7]]]));
const ou = creer({ byName, nameKey, km: (a, b, c, d) => Math.hypot(a - c, b - d) * 100, coords: { st: [48, 7], fx: [52, 7] }, cities: { st: "Strasbourg", fx: "Foix" }, habitants: (n) => (C[n] || [0, 0, 0])[2] });
const e = (place, lat, key) => ({ place, lat, lng: 7, city: key || "st" });
let r = ou(e("Salle, Molsheim", 48.19), "st", "Jeu de piste"); assert.ok(r.nom === "Molsheim" && !r.grande && !r.dit && r.sure, "à 19 km : la vraie commune seule");
r = ou(e("Le Point d'Eau, 67540 Ostwald", 48.05), "st", "Concert"); assert.ok(r.nom === "Ostwald" && r.grande === "Strasbourg", "banlieue : la grande ville est rappelée");
assert.ok(!ou(e("Salle, Bischheim", 48.04), "st", "X").grande, "commune presque aussi grande : seule");
assert.ok(!ou(e("Salle, Montgaillard", 52.03, "fx"), "fx", "X").grande, "petite ville voisine : pas rappelée");
r = ou(e("Zénith, Strasbourg", 48.01), "st", "X"); assert.ok(r.nom === "Strasbourg" && !r.grande);
// la commune de l'adresse est à 200 km de la position : pas crue
r = ou(e("Salle, Molsheim", 48.3), "st", "X"); assert.ok(r.nom === "près de Strasbourg" && !r.sure, "commune inconnue et loin : près de");
assert.strictEqual(ou(e("Salle des fêtes", 48.09), "st", "X").nom, "Strasbourg");
assert.ok(ou(e("Place, Saint-Pons-la-Calm", 50), "st", "Marché de St Pons la Calm").dit, "« St » et « Saint » : déjà dans le titre");
assert.ok(!ou(e("Salle, Molsheim", 48.19), "st", "Concert à Strasbourg").dit);
console.log("commune-fiche : OK");
