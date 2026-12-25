// alleger.js — fabrique min/ : les mêmes scripts que ceux de l'accueil, sans les commentaires ni les espaces (déc. 2026).
// Un quart de moins à télécharger avant de voir les sorties. Les fichiers d'origine restent les seuls à modifier : min/ n'est jamais écrit à la main.
//  - index.html demande « min/app.js » : on le fabrique à partir de « app.js » ;
//  - relancé par .github/workflows/empreinte.yml dès que le code change ; à la main : npm i --no-save esbuild@0.28.2, puis node alleger.js
//  - les noms visibles par les autres scripts ne changent pas (seuls les noms à l'intérieur des fonctions sont raccourcis).
// Pour tout annuler : remettre « app.js » au lieu de « min/app.js » (et pareil pour les autres) dans index.html et event-links.js.
"use strict";
const fs = require("fs"), path = require("path");
const VERSION = "0.28.2";

// les fichiers demandés sous min/ par l'accueil
function liste(racine) {
  const l = new Set();
  for (const page of ["index.html", "event-links.js"]) for (const m of fs.readFileSync(path.join(racine, page), "utf8").matchAll(/["']min\/((?:nouveau\/)?[\w-]+\.js)["']/g)) l.add(m[1]);
  return [...l].sort();
}
function alleger(code, esbuild) { return esbuild.transformSync(code, { minify: true, charset: "utf8", legalComments: "none", target: "es2020" }).code; }

function fabriquer(racine, esbuild) {
  const l = liste(racine), min = path.join(racine, "min"); let change = 0;
  const neufs = l.map((f) => [f, alleger(fs.readFileSync(path.join(racine, f), "utf8"), esbuild)]);   // tout d'abord : une erreur n'écrit rien
  for (const [f, code] of neufs) {
    const s = path.join(min, f); fs.mkdirSync(path.dirname(s), { recursive: true });
    if (!fs.existsSync(s) || fs.readFileSync(s, "utf8") !== code) { fs.writeFileSync(s, code); change++; }
  }
  for (const d of ["", "nouveau"]) if (fs.existsSync(path.join(min, d))) for (const f of fs.readdirSync(path.join(min, d))) if (/\.js$/.test(f) && !l.includes((d ? d + "/" : "") + f)) { fs.unlinkSync(path.join(min, d, f)); change++; }
  return { fichiers: l.length, change };
}
if (require.main === module) {
  const r = fabriquer(path.resolve(process.argv[2] || __dirname), require("esbuild"));
  console.log("min/ : " + r.fichiers + " fichiers, " + r.change + " mis à jour");
}
module.exports = { fabriquer, liste, VERSION };
