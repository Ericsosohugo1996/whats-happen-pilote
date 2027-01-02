// iPhone : un champ de moins de 16 px agrandit la page, qui reste agrandie et coupée à droite (vu par Eric le 31/12/2026)
const assert = require("assert"), fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const css = fs.readFileSync(path.join(R, "styles.css"), "utf8");
assert.ok(/@media \(pointer:coarse\)\{ input:not\(\[type=checkbox\]\)[^{]*, textarea, select\{ font-size:16px !important; \} \}/.test(css), "règle des 16 px présente dans styles.css");
// aucune autre feuille ne la contredit : une taille imposée (!important) sur un champ de texte vaut au moins 16 px
const fichiers = fs.readdirSync(R).filter((f) => /\.(js|css)$/.test(f)).concat(fs.readdirSync(path.join(R, "nouveau")).filter((f) => /\.(js|css)$/.test(f)).map((f) => "nouveau/" + f));
const petits = [];
for (const f of fichiers) for (const m of fs.readFileSync(path.join(R, f), "utf8").matchAll(/([^{}"'`]*)\{([^{}]*)\}/g)) {
  if (!/\b(input|textarea|select)(?![\w-])/.test(m[1]) || /type=["']?(file|checkbox|radio)["']?\]\s*(,|$|::)|::/.test(m[1].replace(/:not\([^)]*\)/g, ""))) continue;
  const t = /font(?:-size)?:[^;]*?(\d+(?:\.\d+)?)px[^;]*!important/.exec(m[2]); if (t && +t[1] < 16) petits.push(f + " : " + m[1].trim().slice(-80) + " " + t[1] + "px");
}
assert.deepStrictEqual(petits, []);
// à l'arrivée, rien ne dépasse du bord droit (marge de 16 px) : sinon toute la page s'élargit
assert.ok(/#view-discover \.locate-bar::before\{[^}]*right:-16px;/.test(css));
console.log("champs de 16 px : bon");
