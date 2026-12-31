// Deux fichiers ne doivent pas donner une valeur au même nom « window.__… » : le second efface le premier, sans aucune erreur visible.
// Le 28/12/2026, nav-back.js a ainsi remplacé une fonction de retours.js : « Surprends-moi » est resté bloqué deux jours.
const fs = require("fs"), path = require("path"), assert = require("assert"), racine = path.join(__dirname, "..");
// partages voulus et relus : même sens dans chaque fichier. Avant d'ajouter un nom ici, vérifier que les fichiers y rangent bien la MÊME chose.
// __wzGestes : la même file d’attente dans surprise.js et whazupeurs.js (« … || [] », jamais remplacée), vidée par retours.js
const VOULUS = ["__wzGestes", "__pendingFriendInviteEmail", "__pendingFriendInviteUid", "__wzIsTonight", "__wzIsoDay", "__wzListes", "__wzQuerySig", "__wzSortiesAvant", "__wzWeekend"];
function partages(fichiers) {
  const qui = {};
  for (const [nom, code] of Object.entries(fichiers)) for (const m of new Set([...code.matchAll(/window\.(__\w+)\s*=(?![=>])/g)].map((x) => x[1]))) (qui[m] = qui[m] || []).push(nom);
  return Object.entries(qui).filter(([n, l]) => l.length > 1 && !VOULUS.includes(n)).map(([n, l]) => n + " (" + l.join(", ") + ")");
}
// la panne du 28/12, en petit
assert.deepStrictEqual(partages({ "nav-back.js": "window.__wzGeste = Date.now();", "retours.js": "window.__wzGeste = function (g) {};" }), ["__wzGeste (nav-back.js, retours.js)"]);
assert.deepStrictEqual(partages({ "a.js": "if (window.__x === 1) f();", "b.js": "window.__x = 2;" }), [], "lire n'est pas donner");
const lire = (d) => fs.readdirSync(path.join(racine, d)).filter((f) => f.endsWith(".js")).map((f) => [d + f, fs.readFileSync(path.join(racine, d, f), "utf8")]);
assert.deepStrictEqual(partages(Object.fromEntries([...lire(""), ...lire("nouveau/")])), [], "ce nom est déjà pris : en choisir un autre");
// l'essai des gestes garde Surprends-moi, et le contrôle du site l'utilise
assert.ok(require("../controle-gestes.js").GESTES["Surprends-moi"]);
console.log("Noms partagés : tests réussis");
