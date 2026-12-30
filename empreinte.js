// Écrit empreinte.json : la liste des fichiers dont l'accueil a besoin (code, habillage, images du bonhomme) et l'empreinte du contenu de chacun.
// Le téléphone s'en sert (service-worker.js) pour ne retélécharger que ce qui a VRAIMENT changé : avant, chaque publication
// d'un robot (environ 60 par jour) faisait tout retélécharger, 1,7 Mo, car GitHub change la date de tous les fichiers.
// Lancé par .github/workflows/empreinte.yml dès qu'un de ces fichiers change. À la main : node empreinte.js
// Pour tout annuler : vider la liste (« {"fichiers":{}} » dans empreinte.json) : le site se recharge alors comme avant.
const fs = require("fs"), path = require("path"), crypto = require("crypto");

function empreinte(contenu) { return crypto.createHash("sha256").update(contenu).digest("hex").slice(0, 16); }

// index.html, puis tout fichier .js ou .css du site cité par un fichier déjà retenu
function liste(racine) {
  const vus = new Set(["index.html"]), aLire = ["index.html"];
  while (aLire.length) {
    // les commentaires parlent parfois de fichiers des robots, que le téléphone ne charge pas
    // min/app.js : on lit son original, app.js (voir alleger.js)
    const lu = aLire.shift(), orig = lu.replace(/^min\//, "");
    const texte = fs.readFileSync(path.join(racine, fs.existsSync(path.join(racine, orig)) ? orig : lu), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$|\s\/\/ .*$/gm, "");
    for (const m of texte.matchAll(/["'(]\/?((?:min\/)?(?:nouveau\/)?[\w-]+\.(?:js|css))(?:\?[\w=.-]*)?["')]/g)) {
      const f = m[1];
      if (vus.has(f) || f === "service-worker.js" || !fs.existsSync(path.join(racine, f))) continue;
      vus.add(f); aLire.push(f);
    }
  }
  const bonhomme = path.join(racine, "nouveau/bonhomme");
  if (fs.existsSync(bonhomme)) fs.readdirSync(bonhomme).filter((f) => /\.webp$/.test(f)).forEach((f) => vus.add("nouveau/bonhomme/" + f));
  // les quatre polices de l'accueil (les « -ext », pour les lettres rares, restent demandées au besoin)
  ["inter", "inter-tight", "bonhomme-fraunces", "bonhomme-jakarta"].forEach((f) => { f = "polices/" + f + ".woff2"; if (fs.existsSync(path.join(racine, f))) vus.add(f); });
  const villes = path.join(racine, "min/villes");   // une petite fiche par ville, demandée par index.html (alleger.js, parVille)
  if (fs.existsSync(villes)) fs.readdirSync(villes).filter((f) => /\.js$/.test(f)).forEach((f) => vus.add("min/villes/" + f));
  if (fs.existsSync(path.join(racine, "min/app-villes.js"))) vus.add("min/app-villes.js");
  if (fs.existsSync(path.join(racine, "logo.svg"))) vus.add("logo.svg");
  return [...vus].sort();
}

function fabriquer(racine) {
  const fichiers = {};
  for (const f of liste(racine)) fichiers[f] = empreinte(fs.readFileSync(path.join(racine, f)));
  return JSON.stringify({ fichiers }, null, 0).replace(/,"/g, ',\n"') + "\n";
}

if (require.main === module) {
  const racine = path.resolve(process.argv[2] || __dirname), sortie = path.join(racine, "empreinte.json"), neuf = fabriquer(racine);
  const avant = fs.existsSync(sortie) ? fs.readFileSync(sortie, "utf8") : "";
  if (avant !== neuf) fs.writeFileSync(sortie, neuf);
  console.log(Object.keys(JSON.parse(neuf).fichiers).length + " fichiers, " + (avant === neuf ? "rien de changé" : "empreinte mise à jour"));
}
module.exports = { fabriquer, liste, empreinte };
