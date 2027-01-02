// Formulaire de connexion remis à zéro une fois le compte ouvert (31/12/2026). Lancer :  node tests/mot-de-passe-vide.test.js
"use strict";
const assert = require("assert"), a = require("fs").readFileSync(require("path").join(__dirname, "..", "app.js"), "utf8");
const d = a.indexOf("const oublierMotDePasse"), oublier = (mdp) => new Function("document", a.slice(d, a.indexOf("  const surEtat", d)) + "oublierMotDePasse();")({ getElementById: () => mdp });
let touches = 0; const mdp = { value: "secret", type: "text", parentNode: { querySelector: () => ({ click() { touches++; mdp.type = "password"; } }) } };
oublier(mdp); assert.deepStrictEqual([mdp.value, mdp.type, touches], ["", "password", 1]);
Object.assign(mdp, { value: "secret" }); oublier(mdp); assert.deepStrictEqual([mdp.value, mdp.type, touches], ["", "password", 1], "déjà masqué : le bouton n'est pas touché"); oublier(null);
assert(/renderAccountState\(user\);\n\s*if \(user && !user\.isAnonymous\) oublierMotDePasse\(\);/.test(a), "seulement un vrai compte : la session de visiteur arrive pendant qu'on tape");
console.log("3 situations bonnes");
