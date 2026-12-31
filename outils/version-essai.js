// Fabrique une version d'essai du site, à regarder avant une mise en ligne.
// Lancer : node outils/version-essai.js [dossier]   (par défaut : version-essai/)
// - même site, sans les pages Google (sorties/, 50 000 fichiers) : leurs adresses renvoient vers whazup.fr ;
// - invisible pour Google (robots.txt et en-tête noindex), bandeau « Version d'essai » en haut ;
// - aucune inscription à l'email du jeudi, aucune notification envoyée ;
// - aucune écriture dans la base : favoris de compte, demandes, photos, votes sont refusés. La lecture reste normale ;
// - avec ?base=essai dans l'adresse, le site utilise le Firebase d'essai (projet whazup-essai, séparé) et tout y est enregistré pour de vrai.
//   Le téléphone s'en souvient ; ?base=normale revient au réglage habituel. Le vrai Firebase reste toujours sans écriture ici.
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const RACINE = path.join(__dirname, ".."), SORTIE = path.resolve(process.argv[2] || path.join(RACINE, "version-essai"));
const EXCLUS = /^(sorties|partage|\.github|tests|outils|data\/photos-verifiees\/_|CNAME$|robots\.txt$|sitemap.*\.xml$|google[0-9a-f]+\.html$|CLAUDE\.md$)/;
const MAX_FICHIERS = 20000;   // limite gratuite de Cloudflare

const NAVIGATEUR = `// Version d'essai : rien n'est enregistré dans la base du vrai site.
(function () {
  function non() { console.warn("Version d'essai : enregistrement ignoré"); return Promise.reject(Object.assign(new Error("Version d'essai : rien n'est enregistré."), { code: "essai/lecture-seule" })); }
  var ESSAI = { apiKey: "AIzaSyDRMh_CbcfE_Il_yEOXXsNWkv9yII6nrdY", authDomain: "whazup-essai.firebaseapp.com", projectId: "whazup-essai", storageBucket: "whazup-essai.firebasestorage.app", messagingSenderId: "886391058263", appId: "1:886391058263:web:2fd190ed2f258b26701812" };
  var base = false;
  try { var q = /[?&]base=(essai|normale)\\b/.exec(location.search); if (q) localStorage.setItem("wz_base", q[1]); base = localStorage.getItem("wz_base") === "essai"; } catch (e) {}
  if (base) {   // app.js donne la configuration du vrai site : elle est remplacée avant de servir
    window.__wzBaseEssai = true; var vraie;
    Object.defineProperty(window, "__wzFirebase", { configurable: true, get: function () { return vraie && function () { return vraie(ESSAI); }; }, set: function (f) { vraie = f; } });
  }
  // firebase-apres.js appelle ceci dès que Firebase est chargé, avant la moindre écriture
  window.__wzAvantFirebase = function () {
    if (firebase.app().options.projectId === "whazup-essai") return;   // seul le Firebase d'essai accepte d'enregistrer
    var f = firebase.firestore;
    ["set", "update", "delete"].forEach(function (k) { f.DocumentReference.prototype[k] = non; });
    f.CollectionReference.prototype.add = non; f.WriteBatch.prototype.commit = non; f.Firestore.prototype.runTransaction = non;
    var n = 0, t = setInterval(function () {   // les photos arrivent un peu après (plus-tard.js)
      var s = firebase.storage; if (s && s.Reference) ["put", "putString", "delete"].forEach(function (k) { s.Reference.prototype[k] = non; });
      if (s || ++n > 2000) clearInterval(t);
    }, 30);
  };
  // jamais d'inscription dans la vraie liste d'emails, ni de notification envoyée aux vrais téléphones
  var aller = window.fetch;
  if (aller) window.fetch = function (u) {
    return /^https:\\/\\/([a-z0-9-]+\\.sibforms\\.com|whazup-push-reminder\\.)/i.test(String(u && u.url || u)) ? non() : aller.apply(window, arguments);
  };
  function bandeau() {
    var b = document.createElement("div"); b.textContent = base ? "Version d'essai · base de test" : "Version d'essai · rien n'est enregistré"; b.id = "wz-essai";
    b.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:env(safe-area-inset-top,0);z-index:2147483647;background:#FFD23F;color:#14213D;font:700 11px/1.6 system-ui,sans-serif;padding:1px 12px;border-radius:0 0 10px 10px;pointer-events:none;white-space:nowrap";
    document.body.appendChild(b);
  }
  if (document.body) bandeau(); else document.addEventListener("DOMContentLoaded", bandeau);
})();
`;

// le cadre d'inscription de Brevo écrit dans la vraie liste : il est remplacé par une phrase
const sansEmail = (html) => html.replace(/<iframe[^>]*sibforms\.com[^>]*>[\s\S]*?<\/iframe>/g, "<p>Version d'essai : l'inscription à l'email est coupée ici.</p>");

function fabriquer() {
  if (fs.existsSync(SORTIE) && fs.readdirSync(SORTIE).length) throw new Error(SORTIE + " n'est pas vide : choisir un dossier neuf");
  const fichiers = execSync("git ls-files -z", { cwd: RACINE, maxBuffer: 1 << 28 }).toString().split("\0").filter((f) => f && !EXCLUS.test(f));
  if (fichiers.length + 4 > MAX_FICHIERS) throw new Error(fichiers.length + " fichiers : plus que la limite de " + MAX_FICHIERS);
  for (const f of fichiers) { const d = path.join(SORTIE, f); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(path.join(RACINE, f), d); }
  // le blocage est posé avant les scripts du site ; firebase-apres.js l'applique dès que Firebase arrive
  const page = path.join(SORTIE, "index.html"), html = fs.readFileSync(page, "utf8"), lot = Object.entries(require("../lots.js")).find(([, l]) => l.includes("firebase-apres.js"));   // le paquet qui contient firebase-apres.js
  const repere = lot && new RegExp('<script defer src="min/' + lot[0].replace(".", "\\.") + '"></script>');
  if (!repere || !repere.test(html)) throw new Error("paquet de firebase-apres.js introuvable dans index.html : version d'essai non fabriquée");
  fs.writeFileSync(page, sansEmail(html).replace(repere, (m) => '<script defer src="/essai.js"></script>\n' + m));
  fs.writeFileSync(path.join(SORTIE, "essai.js"), NAVIGATEUR);
  fs.writeFileSync(path.join(SORTIE, "empreinte.json"), require("../empreinte.js").fabriquer(SORTIE));   // index.html vient de changer
  fs.writeFileSync(path.join(SORTIE, "robots.txt"), "User-agent: *\nDisallow: /\n");
  fs.writeFileSync(path.join(SORTIE, "_headers"), "/*\n  X-Robots-Tag: noindex, nofollow\n");
  fs.writeFileSync(path.join(SORTIE, "_redirects"), "/sorties/* https://whazup.fr/sorties/:splat 302\n/partage/* https://whazup.fr/partage/:splat 302\n");
  console.log("Version d'essai : " + (fichiers.length + 4) + " fichiers dans " + SORTIE);
}
if (require.main === module) fabriquer();
module.exports = { NAVIGATEUR, EXCLUS, sansEmail };
