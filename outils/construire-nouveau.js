// construire-nouveau.js — fabrique l'aperçu caché de la refonte : nouveau/index.html
// La page est une copie de index.html (mêmes scripts, mêmes données, mêmes mesures), avec en plus :
//   - noindex, et pas d'adresse canonique ni de données pour Google ;
//   - <base href="/"> pour que tous les fichiers du site soient trouvés depuis /nouveau/ ;
//   - la feuille nouveau/nouveau.css et le script nouveau/nouveau.js (le nouveau design).
// index.html n'est jamais modifié. À relancer si index.html change :  node outils/construire-nouveau.js
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
let h = fs.readFileSync(path.join(root, "index.html"), "utf8");

function swap(re, by, what) {
  if (!re.test(h)) throw new Error("Repère introuvable dans index.html : " + what);
  h = h.replace(re, () => by);
}
swap(/<meta charset="UTF-8">/i, '<meta charset="UTF-8">\n<base href="/">\n<meta name="robots" content="noindex, nofollow">\n<!-- Page fabriquée par outils/construire-nouveau.js : ne pas modifier à la main. -->', "charset");
swap(/<link rel="canonical"[^>]*>\s*/i, "", "canonical");
swap(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/i, "", "données structurées");
swap(/<meta name="theme-color"[^>]*>/i, '<meta name="theme-color" content="#FFFFFF">', "theme-color");
// deux polices de plus dans la même demande à Google Fonts (déjà utilisé par le site) ; les fichiers ne sont téléchargés que s'ils servent
swap(/&family=Caveat:wght@600;700&display=swap/, "&family=Caveat:wght@600;700&family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@700;800&display=swap", "polices");
swap(/<link rel="stylesheet" href="styles\.css">/i, '<link rel="stylesheet" href="styles.css">\n<link rel="stylesheet" href="nouveau/nouveau.css">', "styles.css");
swap(/<body>/i, '<body class="nv">', "body");
swap(/<\/body>/i, '<script defer src="nouveau/nouveau.js"></script>\n</body>', "fin de page");
fs.mkdirSync(path.join(root, "nouveau"), { recursive: true });
fs.writeFileSync(path.join(root, "nouveau", "index.html"), h);
console.log("nouveau/index.html : " + h.length + " caractères");
