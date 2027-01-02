// « /?ville=lyon&page=surprise » (liens des pages sorties/) : l'accueil de la ville, puis l'enveloppe, une seule fois (deeplink.js). 2 janvier 2027.
// Lancer :  node tests/surprise-adresse.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), m = /\n  function surprise\(key\) \{[\s\S]*?\n  \}\n/.exec(lire("deeplink.js"));
assert.ok(m, "la fonction surprise() a changé de place");
function joue(o) {
  const vu = { ouverte: 0, adresse: "", attente: 0 }, marques = ["wz-nocity"], w = { __wzSurpriseOpen: o.pret ? () => { vu.ouverte++; assert.deepStrictEqual(marques, [], "la ville du lien compte comme choisie avant l'ouverture"); } : null, __wzEnveloppe: o.pret };
  new Function("window", "history", "state", "document", "setTimeout", m[0] + "surprise('lyon');")(w, { state: null, replaceState: (a, b, u) => { vu.adresse = u; } }, { city: o.ville || "lyon" },
    { body: { classList: { remove: (c) => { marques.splice(marques.indexOf(c), 1); } } }, getElementById: (id) => id === "view-discover" ? { classList: { contains: () => !!o.ailleurs } } : null }, () => { vu.attente++; });
  return vu;
}
assert.deepStrictEqual(joue({ pret: 1 }), { ouverte: 1, adresse: "/?ville=lyon&page=accueil", attente: 0 }, "ouverte, et l'adresse redevient celle de l'accueil");
assert.deepStrictEqual(joue({}), { ouverte: 0, adresse: "", attente: 1 }, "fichiers pas encore là : on attend");
assert.strictEqual(joue({ pret: 1, ailleurs: 1 }).ouverte, 0, "un autre écran est ouvert"); assert.strictEqual(joue({ pret: 1, ville: "paris" }).ouverte, 0, "la ville a changé");
const re = /!(\/\[\?&\]\(surprise=1\|page=surprise\)\\b\/)\.test/.exec(lire("home-v2.js")); assert.ok(re, "idea.js part tout de suite pour ces liens");
console.log("Adresse de Surprends-moi : tests réussis");
