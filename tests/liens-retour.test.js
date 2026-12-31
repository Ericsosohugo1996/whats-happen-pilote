// Liens reçus d'un ami, puis retour (31/12/2026) : on ne quitte pas le site, on garde sa ville, la surprise reste fermée. Lancer : node tests/liens-retour.test.js
const assert = require("assert"), fs = require("fs"), lire = (f) => fs.readFileSync(__dirname + "/../" + f, "utf8"), nav = lire("nav-back.js");
const O = "https://whazup.fr", liste = new Function("document", "location", "window", /  function listeAvant\(\) \{[\s\S]*?\n  \}/.exec(nav)[0] + "\nreturn listeAvant();");
const essai = (referrer, avant) => liste({ referrer }, { origin: O }, avant === undefined ? {} : { navigation: { currentEntry: { index: avant ? 1 : 0 }, entries: () => avant ? [{ url: avant }, {}] : [{}] } });
assert.strictEqual(essai(O + "/sorties/gap/"), true, "fiche touchée dans une liste");
assert.strictEqual(essai(O + "/sorties/e/oa-1", O + "/sorties/montpellier/nouvel-an/"), true, "liste, page de partage, fiche");
assert.strictEqual(essai(O + "/sorties/e/oa-1", null), false, "lien partagé, ouvert depuis une messagerie");
assert.strictEqual(essai(O + "/sorties/e/oa-1", O + "/?ville=gap"), false, "page d'avant : pas une liste");
assert.strictEqual(essai(O + "/sorties/e/oa-1"), false, "navigateur qui ne dit rien : on reste sur le site");
assert.ok(/PANNEAUX = \[[^\]]*"wz-so"/.test(nav), "« Invite tes amis »");
for (const f of ["friends.js", "souvenirs.js"]) assert.ok(/overlay\.setAttribute\("role", "dialog"\)/.test(lire(f)), f + " : fenêtre suivie par nav-back.js");
const ferme = /\(\^\|\[\\s-_\]\)\(close\|back[^/]*\/i/.exec(nav); assert.ok(ferme);
assert.ok(/id="friend-invite-dismiss" class="wz-close"/.test(lire("friends.js")) && /id="shared-souvenir-close"/.test(lire("souvenirs.js")), "bouton de fermeture reconnu");
const f = lire("fast-open.js"); assert.ok(f.includes("!(lien && cityOk(lien))") && f.includes("state.city === lien"), "la ville du visiteur ne remplace pas celle du lien, et n'est pas oubliée");
assert.ok(/if \(!api\(\)\) \{/.test(lire("nouveau/surprise.js")), "la surprise attend idea.js");
assert.ok(nav.includes("[?&](ami|souvenir)="), "l'invitation ne revient pas après sa fermeture");
console.log("liens reçus et retour : bon");
