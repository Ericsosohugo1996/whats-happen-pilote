// Le compteur anonyme (retours.js) ne doit jamais empêcher l'enveloppe de s'ouvrir.
// Le 28/12/2026, nav-back.js rangeait une heure dans « window.__wzGeste », le nom de la fonction du compteur : l'enveloppe restait vide et muette.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const racine = path.join(__dirname, ".."), lire = f => fs.readFileSync(path.join(racine, f), "utf8");
const ligne = /  function mesure\(g\).*\n/.exec(lire("nouveau/surprise.js")); assert(ligne);
const essai = w => { vm.runInNewContext(ligne[0] + 'mesure("s-ouverte");', { window: w }); return w; };
assert.deepStrictEqual([...essai({}).__wzGestes], ["s-ouverte"], "gardé en attendant retours.js");
let recu = ""; essai({ __wzGeste: g => { recu = g; } }); assert.strictEqual(recu, "s-ouverte");
essai({ __wzGeste: 1798550000000 }); essai({ __wzGeste: () => { throw new Error("panne"); } });   // ne doit pas lever d'erreur
// un seul fichier donne une valeur à ce nom
const qui = [...fs.readdirSync(racine).filter(f => f.endsWith(".js")), ...fs.readdirSync(path.join(racine, "nouveau")).filter(f => f.endsWith(".js")).map(f => "nouveau/" + f)].filter(f => /window\.__wzGeste\s*=[^=]/.test(lire(f)));
assert.deepStrictEqual(qui, ["retours.js"]);
console.log("Surprends-moi et le compteur : tests réussis");
