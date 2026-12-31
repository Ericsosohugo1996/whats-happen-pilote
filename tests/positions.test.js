const assert = require("assert"), P = require("../positions.js"), D = require("../doublons.js");
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const communes = [["Menton", "06", 43.791, 7.493, 1], ["Morlaix", "29", 48.6, -3.82], ["Vence", "06", 43.73, 7.11]], centres = { nice: [43.7102, 7.262], ram: [43.2167, 6.6119], brest: [48.3904, -4.4861], paris: [48.8566, 2.3522] };
const l = [
  { city: "ram", lat: 43, lng: 7, place: "CASINO BARRIERE MENTON, 2 Avenue Felix Faure 06500 MENTON" },
  { city: "sens", lat: 48, lng: 3, place: "Le SEW, 41 Quai du Leon 29600 MORLAIX" },
  { city: "ram", lat: 43, lng: 7, place: "Salle des fêtes, 1 rue X 06140 VENCE" },
  { city: "ram", lat: 43.21, lng: 6.61, place: "Une salle, 06500 MENTON" },
  { city: "ram", lat: 43, lng: 7, place: "Quelque part" },
];
const n = P.corriger(l, communes, centres, km);
assert.deepStrictEqual([l[0].city, l[0].lat, !!l[0].loin], ["nice", 43.773356, false], "Menton va à Nice");
assert.deepStrictEqual([l[1].city, l[1].loin], ["brest", true], "Morlaix : loin de nos villes");
assert.deepStrictEqual([l[2].city, l[2].lat], ["nice", 43.73], "adresse inconnue : centre de la commune");
assert.strictEqual(l[3].city, "ram", "position précise : rien ne change");
assert.deepStrictEqual([l[4].city, l[4].lat], ["ram", 43], "commune introuvable : rien ne change");
assert.deepStrictEqual(n, { arrondies: 4, corrigees: 3, loin: 1 });
// une heure lue dans le texte après le premier tri : la fiche est alors reconnue comme doublon
const a = { id: "dt-1", title: "K-Pop Forever", date: "2026-12-30", time: "", city: "montpellier", place: "2733 Avenue Albert Einstein, Montpellier", lat: 43.61216, lng: 3.93028, source: "datatourisme" };
const b = { id: "oa-1", title: "K-Pop Forever ! - Tournée", date: "2026-12-30", time: "19:30", city: "montpellier", place: "Le Zénith Sud, 2733, avenue Albert Einstein, 34000, Montpellier", lat: 43.615385, lng: 3.929491, source: "openagenda" };
const tri = (x) => D.retirerDoublons([x, b], { rememberOldId() {} }).items.length;
assert.deepStrictEqual([tri(a), tri({ ...a, time: "19:30" })], [2, 1]);
assert.ok(/horaires-texte\.js[\s\S]*retirerDoublons/.test(require("fs").readFileSync(require("path").join(__dirname, "../split-data.js"), "utf8")), "second passage après la lecture des heures");
console.log("8 tests réussis");
