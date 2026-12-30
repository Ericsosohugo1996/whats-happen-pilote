// alleger.js — fabrique min/ : les mêmes scripts que ceux de l'accueil, sans les commentaires ni les espaces (déc. 2026).
// Un quart de moins à télécharger avant de voir les sorties. Les fichiers d'origine restent les seuls à modifier : min/ n'est jamais écrit à la main.
//  - index.html demande « min/app.js » : on le fabrique à partir de « app.js » ;
//  - relancé par .github/workflows/empreinte.yml dès que le code change ; à la main : npm i --no-save esbuild@0.28.2, puis node alleger.js
//  - les noms visibles par les autres scripts ne changent pas (seuls les noms à l'intérieur des fonctions sont raccourcis).
//  - paquets (lots.js, 26/12/2026) : les scripts de l'accueil sont mis bout à bout, dans le même ordre, en quelques fichiers « min/lot-N.js ».
//    Un nouveau script de l'accueil s'ajoute dans lots.js, à sa place. Un fichier dont les noms sont utilisés par un voisin d'avant ouvre un nouveau paquet (vérifié par tests/lots.test.js).
//    Pour annuler les paquets : remettre une ligne par script dans index.html et supprimer lots.js.
//  - feuilles de style (27/12/2026) : « min/styles.css » vient de « styles.css », sans commentaires et avec des règles plus faciles à trier (alleger-css.js).
// Pour tout annuler : remettre « app.js » au lieu de « min/app.js » (et pareil pour les autres) dans index.html et event-links.js.
"use strict";
const fs = require("fs"), path = require("path");
const { allegerCss } = require("./alleger-css.js");
const VERSION = "0.28.2";

// Sorties saisies à la main (SEED_EVENTS de app.js) déjà passées : 280 sur 311 le 26/12/2026, un quart du plus gros fichier de l'accueil.
// Rien n'est perdu ni modifié dans app.js : elles partent dans min/app-passe.js, chargé après l'affichage (plus-tard.js), pour les favoris et les anciens liens.
// Tri fait chaque lundi seulement : sinon le téléphone retéléchargerait app.js après chaque sortie passée.
const PASSE = "app-passe.js", DEBUT = "const SEED_EVENTS = [";
function lundi(t) { const d = new Date(t); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); }
function trier(code, jour) {
  const a = code.indexOf(DEBUT), b = code.indexOf("\n];", a); if (a < 0 || b < 0) return { code, passe: [] };
  const passe = [], garde = code.slice(a + DEBUT.length, b).split(/\n(?=  \{\n)/).filter((x) => {
    const d = /^ {4}date: "(\d{4}-\d\d-\d\d)",?$/m.exec(x); if (!/^  \{\n/.test(x) || !d || d[1] >= jour || /^ {4}date(Fin|End|Debut):/m.test(x)) return true;
    const fin = x.lastIndexOf("\n  }"); if (fin < 0) return true;
    passe.push(x.slice(0, fin + 4)); return false;
  });
  const villes = [...new Set(passe.map((x) => (/^ {4}city: "([\w-]+)"/m.exec(x) || [])[1]).filter(Boolean))].sort();   // la liste des villes, elle, reste entière dès le départ (curatedCityKeys)
  return { code: code.slice(0, a + DEBUT.length) + garde.join("\n") + "\n];\nwindow.__wzVillesPasse = " + JSON.stringify(villes.join(" ")) + ".split(\" \");" + code.slice(b + 3), passe };
}

// Le site est en français seulement (lang-fr.js) : les traductions restent dans app.js, mais ne partent plus chez chaque visiteur (15 Ko compressés).
// Traductions de nouveau voulues : retirer lang-fr.js de index.html suffit, elles reviennent dans min/app.js.
const LANGUES = ["TRANSLATIONS", "CITY_INFO_EN"];
function sansTraductions(code, html) {
  if (!/src="min\/lang-fr\.js"/.test(html)) return code;
  for (const n of LANGUES) { const a = code.indexOf("\nconst " + n + " = {\n"), b = code.indexOf("\n};", a); if (a >= 0 && b >= 0) code = code.slice(0, a) + "\nconst " + n + " = {" + code.slice(b + 1); }
  return code;
}

const lots = (racine) => { const f = path.resolve(racine, "lots.js"); return fs.existsSync(f) ? require(f) : {}; };
// les fichiers demandés sous min/ par l'accueil, et ceux des paquets
function liste(racine) {
  const l = new Set();
  for (const page of ["index.html", "event-links.js", "plus-tard.js", "home-v2.js", "bar-tri.js"]) for (const m of fs.readFileSync(path.join(racine, page), "utf8").matchAll(/["']min\/((?:nouveau\/)?[\w-]+\.js)["']/g)) l.add(m[1]);
  for (const [lot, membres] of Object.entries(lots(racine))) { l.delete(lot); membres.forEach((f) => l.add(f)); }
  l.delete(PASSE); return [...l].sort();   // app-passe.js n'a pas d'original : il est tiré de app.js
}
// les feuilles de style demandées sous min/
function listeCss(racine) {
  const l = new Set();
  for (const page of ["index.html", "home-v2.js", "warm-theme.js", "event-links.js"]) if (fs.existsSync(path.join(racine, page))) for (const m of fs.readFileSync(path.join(racine, page), "utf8").matchAll(/["']min\/((?:nouveau\/)?[\w-]+\.css)["']/g)) l.add(m[1]);
  return [...l].sort();
}
function alleger(code, esbuild) { return esbuild.transformSync(code, { minify: true, charset: "utf8", legalComments: "none", target: "es2020" }).code; }

function fabriquer(racine, esbuild, maintenant) {
  const l = liste(racine), min = path.join(racine, "min"); let change = 0;
  const t = trier(fs.readFileSync(path.join(racine, "app.js"), "utf8"), lundi(maintenant || Date.now()));
  const neufs = l.map((f) => [f, alleger(f === "app.js" ? sansTraductions(t.code, fs.readFileSync(path.join(racine, "index.html"), "utf8")) : fs.readFileSync(path.join(racine, f), "utf8"), esbuild)]);   // tout d'abord : une erreur n'écrit rien
  l.push(PASSE); neufs.push([PASSE, alleger("SEED_EVENTS.push(\n" + t.passe.join(",\n") + "\n);", esbuild)]);
  const parNom = new Map(neufs);
  for (const [lot, membres] of Object.entries(lots(racine))) { l.push(lot); neufs.push([lot, membres.map((f) => parNom.get(f)).join(";\n")]); }
  for (const f of listeCss(racine)) { l.push(f); neufs.push([f, allegerCss(fs.readFileSync(path.join(racine, f), "utf8"), esbuild)]); }
  for (const [f, code] of neufs) {
    const s = path.join(min, f); fs.mkdirSync(path.dirname(s), { recursive: true });
    if (!fs.existsSync(s) || fs.readFileSync(s, "utf8") !== code) { fs.writeFileSync(s, code); change++; }
  }
  for (const d of ["", "nouveau"]) if (fs.existsSync(path.join(min, d))) for (const f of fs.readdirSync(path.join(min, d))) if (/\.(js|css)$/.test(f) && !l.includes((d ? d + "/" : "") + f)) { fs.unlinkSync(path.join(min, d, f)); change++; }
  return { fichiers: l.length, change };
}
if (require.main === module) {
  const r = fabriquer(path.resolve(process.argv[2] || __dirname), require("esbuild"));
  console.log("min/ : " + r.fichiers + " fichiers, " + r.change + " mis à jour");
}
module.exports = { fabriquer, liste, listeCss, lots, trier, lundi, sansTraductions, VERSION };
