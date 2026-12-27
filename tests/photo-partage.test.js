// Image de partage des pages de villes : la bonne commune, un auteur et une licence, sinon l'image Whazup. Lancer : node tests/photo-partage.test.js
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), { lecteur, credit } = require("../photo-partage.js");
const d = fs.mkdtempSync(path.join(os.tmpdir(), "pp-")), f = (n, o) => Object.assign({ n, u: "https://thumb.wikimedia.org/a b.jpg", a: "Léa <b>", l: "CC BY 4.0", p: "https://commons.wikimedia.org/wiki/File:X.jpg" }, o);
fs.mkdirSync(path.join(d, "photos-communes"));
fs.writeFileSync(path.join(d, "photos-villes.json"), JSON.stringify({ lyon: f("Lyon"), sans: f("Sans", { a: "" }), evry: f("Évry", { p: "https://commons.wikimedia.org/wiki/File:1986_EVRY_II.jpg" }) }));
fs.writeFileSync(path.join(d, "photos-communes", "lyon.json"), JSON.stringify({ "saint martin": f("Saint-Martin", { lat: 45.7, lng: 4.9 }) }));
const P = lecteur(d);
assert.ok(P.ville("lyon").image.startsWith("https://wsrv.nl/?url=https%3A%2F%2Fthumb.wikimedia.org%2Fa%20b.jpg&w=1200&h=630"));
assert.strictEqual(P.ville("sans"), null, "sans auteur : pas de photo"); assert.strictEqual(P.ville("evry"), null, "photo refusée"); assert.strictEqual(P.ville("inconnue"), null);
assert.strictEqual(P.commune("lyon", "saint martin", 45.71, 4.9).nom, "Saint-Martin"); assert.strictEqual(P.commune("lyon", "saint martin", 46.7, 4.9), null, "une autre commune du même nom");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"), c = credit(P.ville("lyon"), esc);
assert.ok(c.includes("Léa &lt;b&gt;") && c.includes("CC BY 4.0") && c.includes("File:X.jpg")); assert.strictEqual(credit(null, esc), "");
// le vrai fichier : chaque photo a une adresse, un auteur, une licence et sa page
const V = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "photos-villes.json"), "utf8"));
for (const k of Object.keys(V)) assert.ok(/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(V[k].u) && V[k].a && /^(CC|Public domain|Domaine public|PD)/i.test(V[k].l) && V[k].p, k + " " + V[k].l);
console.log("photo-partage : tout est bon");
