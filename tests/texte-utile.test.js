// La fiche n'affiche pas un texte qui n'apprend rien (un point seul, le titre recopié), et ne touche jamais aux vrais textes, même courts.
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "fiche-texte.js"), "utf8");
const a = src.indexOf("  var nu = "), b = src.indexOf("  function terminer(");
assert.ok(a > 0 && b > a, "propre() introuvable dans fiche-texte.js");
const propre = new Function(src.slice(a, b) + "; return propre;")();
for (const vide of [".", "...", " - ", "Billetterie : La Cigale", "Événement importé depuis DataTourisme (licence ouverte, ADN Tourisme)."]) assert.strictEqual(propre(vide, "Un titre"), "", vide);
assert.strictEqual(propre("Beaugency fête Noël !", "Beaugency fete Noël"), "");
for (const vrai of ["Marché alimentaire.", "🎉🎶", "Repas et ambiance garantie !", "5 €"]) assert.strictEqual(propre(vrai, "Autre titre"), vrai);
assert.strictEqual(propre("Le Voyage en Hiver", "Le Voyage en Hiver 2026 – La Chorale du Voyage"), "Le Voyage en Hiver");   // proche, mais pas identique : gardé
assert.strictEqual(propre("Thé dansant"), "Thé dansant");   // lieu sans titre connu
console.log("texte-utile : OK");
