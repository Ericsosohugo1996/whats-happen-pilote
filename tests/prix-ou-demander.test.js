// Fiche sans prix : on dit où le demander, sans jamais écrire un prix
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "nouveau/nouveau.js"), "utf8");
const a = src.indexOf("    function prixOu("), b = src.indexOf("    var base = openDetail;", a);
assert.ok(a > 0 && b > a, "prixOu introuvable");
const ctx = { URL, String, document: { createElement: () => ({}) } }; vm.createContext(ctx); vm.runInContext(src.slice(a, b) + "\nthis.prixOu = prixOu;", ctx);
const fiche = (texte, ev) => { const pr = { textContent: texte, lien: null, appendChild(x) { this.lien = x; } }; ctx.prixOu(pr, ev); return [pr.textContent.trim().replace(/\u00a0/g, " "), pr.lien && pr.lien.textContent, pr.lien && pr.lien.href]; };
const t = (n, f) => { try { f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
const INCONNU = "Prix à vérifier avec l’organisateur";
t("lien de la sortie", () => assert.deepStrictEqual(fiche(INCONNU, { link: "https://a.fr/x" }), ["Prix à vérifier avec l’organisateur :", "voir le site", "https://a.fr/x"]));
t("billetterie d'abord", () => assert.deepStrictEqual(fiche(INCONNU, { link: "https://a.fr/", billetterie: "https://b.fr/" }), ["Prix à vérifier avec l’organisateur :", "voir la billetterie", "https://b.fr/"]));
t("pas de lien : téléphone", () => assert.deepStrictEqual(fiche(INCONNU, { phone: "+33 4 72 00 00 00 / 06 00 00 00 00" }), ["Prix à vérifier avec l’organisateur :", "appeler", "tel:+33472000000"]));
t("rien pour demander : texte inchangé", () => assert.deepStrictEqual(fiche(INCONNU, { phone: "115" }), [INCONNU, null, null]));
t("adresse douteuse refusée", () => assert.deepStrictEqual(fiche(INCONNU, { link: "javascript:alert(1)" }), [INCONNU, null, null]));
t("un prix connu n'est jamais touché", () => assert.deepStrictEqual(fiche("Dès 10 €", { link: "https://a.fr/" }), ["Dès 10 €", null, null]));
t("Ticketmaster, qui ne donne pas ses prix : même phrase", () => assert.deepStrictEqual(fiche("Billetterie en ligne", { link: "https://www.ticketmaster.fr/x" }), ["Prix à vérifier avec l’organisateur :", "voir la billetterie", "https://www.ticketmaster.fr/x"]));
