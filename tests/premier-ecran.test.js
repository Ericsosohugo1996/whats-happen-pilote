// premier écran écrit dans index.html : à jour avec ses fichiers, et chaque bouton mène à un vrai bouton. Lancer : node tests/premier-ecran.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), lire = (f) => fs.readFileSync(path.join(R, f), "utf8");
const html = lire("index.html"), { ecrire, bloc } = require("../premier-ecran.js"), b = bloc();
assert.strictEqual(ecrire(html), html, "index.html n'est plus à jour : lancer « node premier-ecran.js »");
assert(html.indexOf("premier-ecran:debut") < html.indexOf('rel="stylesheet" href="min/styles.css"'), "le premier écran passe avant les feuilles de style");
const nv = lire("nouveau/nouveau.js"); for (const m of b.matchAll(/data-q='[^']*\[data-(nv|when)="([\w-]*)"\]'/g)) assert(m[1] === "nv" ? nv.includes('data-nv="' + m[2] + '"') : nv.includes('["' + m[2] + '"'), m[0]);
assert(/ data-q="#nav-idea"/.test(b) && / data-q="#nav-carnet-btn"/.test(b) && / data-q="#wz-nav \.wz-cam"/.test(b) && /data-q="#nv-q"/.test(b));
const t = /<template id="wz-prem-t">([\s\S]*?)<\/template>/.exec(b)[1]; assert(!/<button(?![^>]*data-q)/.test(t.replace(/<button[^>]*hidden[^>]*>|<button[^>]*data-view[^>]*>/g, "")), "un bouton sans correspondance");
// aucune sortie, aucun compteur ni aucune ville figés dans la page
assert(!/data-ev|nv-when">|\d+ sorties|photos-local\//.test(t) && /nv-city"><\/span>/.test(t)); const noms = JSON.parse(lire("premier-ecran.json")).noms; assert(Object.keys(noms).length > 130);
// première visite sans ville : tous les boutons mènent à un vrai bouton, la question de chaque moment de la journée est là, aucune sortie figée
const r = /<template id="wz-prem-r">([\s\S]*?)<\/template>/.exec(b)[1]; assert(!/<button(?![^>]*data-q)/.test(r.replace(/<button[^>]*hidden[^>]*>|<button[^>]*data-view[^>]*>/g, "")), "première visite : un bouton sans correspondance");
assert(/ data-q="#wz-locate-top"/.test(r) && / data-q="#wz-regions-btn"/.test(r) && /wz-nocity/.test(r) && !/data-ev|\d+ sorties|photos-local\//.test(r));
for (const m of ["matin", "aprem", "nuit"]) assert(new RegExp('\\[data-wz-moment="?' + m + '"?\\]').test(r), "question du moment « " + m + " » absente : relire avec premier-ecran-lire.js");
assert(/"ti"|\.ti = /.test(lire("premieres-villes.js")) && /\.ti = /.test(lire("premieres-cartes.js")));
// le bonhomme parti avant l'arrivée d'app.js : le vrai accueil se prépare tout de suite, sans l'attente de 3,4 s
assert(/getElementById\("wz-veil-mascot"\) \|\| window\.__wzPrem\) \{/.test(lire("app.js")) && /window\.__wzPrem=1600/.test(b), "l'accueil rapide ne doit pas attendre l'ancienne minuterie");
// sans cette échelle minimale, Chrome sur Android élargissait la page (879 px au lieu de 360) un instant pendant que le vrai accueil se préparait : l'écran écrit changeait de taille et un toucher tombait à côté
assert(/<meta name="viewport" content="width=device-width, initial-scale=1\.0, minimum-scale=1">/.test(html), "échelle minimale absente");
console.log("premier-ecran : tout est bon");
