// Formulaire « Publie ton événement » : prix jamais inventé, petites communes, lien direct, deux boutons aux noms distincts (30/12/2026)
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), app = lire("app.js"), page = lire("index.html"), nv = lire("nouveau/nouveau.js");
const t = (n, f) => { try { f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
const w = { document: { readyState: "complete", getElementById: () => null, querySelector: () => null } }; w.window = w;
vm.runInNewContext(lire("publier-evenement.js"), w);
t("prix : vide = à vérifier, 0 = Gratuit, un nombre reçoit « € », le reste est gardé", () => {
  [["", "Voir sur place"], ["  ", "Voir sur place"], [null, "Voir sur place"], ["0", "Gratuit"], ["0 €", "Gratuit"], ["5", "5 €"], ["7.50", "7,50 €"], ["Gratuit", "Gratuit"], ["Prix libre", "Prix libre"], ["8 € / 5 €", "8 € / 5 €"]].forEach(([a, b]) => assert.strictEqual(w.__wzPublier.prix(a), b));
});
t("les catégories proposées existent toutes sur le site", () => {
  const f = /<select name="category"[\s\S]*?<\/select>/.exec(page)[0], v = [...f.matchAll(/value="([^"]+)"/g)].map((x) => x[1]);
  ["Spectacles", "Famille", "Divers"].forEach((c) => assert.ok(v.includes(c), c)); assert.ok(!v.includes("Théâtre"), "« Théâtre » est rangé avec les spectacles");
});
t("commune loin de nos villes : jamais dans la liste d'une ville", () => assert.ok(/tout\.filter\(ev => !\(ev\.commune && ev\.loin\) && \(/.test(app)));
t("commune visible autour d'elle, par son lien ou les favoris", () => {
  const f = /function communeVisible[^\n]+/.exec(app)[0], voir = (e, s, lien) => new Function("state", "LIEN_EV", f + "; return communeVisible;")({ userPos: null, favorites: new Set(), ...s }, lien || null)(e), e = { id: "a", loin: true };
  assert.deepStrictEqual([voir({ id: "b" }, {}), voir(e, {}), voir(e, { userPos: {} }), voir(e, {}, "a"), voir(e, { favorites: new Set(["a"]) })], [true, false, true, true, true]);
});
t("le fichier est chargé et le lien #evenement est reconnu", () => { assert.ok(lire("plus-tard.js").includes('"min/publier-evenement.js"')); assert.ok(lire("publier-evenement.js").includes('"#evenement"')); });
t("un seul nom par bouton, partout", () => {
  const tout = [nv, page, lire("home-v2.js"), lire("creer-evenement.js"), lire("soirees.js")].join("\n");
  assert.ok(!/Suggérer un événement|Publier un événement|Inviter mes amis|Crée ton événement<|>[＋ ]*Créer un événement</.test(tout));
  const cles = [...nv.matchAll(/qa\("(\w+)"/g)].map((x) => x[1]); assert.ok(cles.indexOf("suggest") - cles.indexOf("create") > 1, "les deux tuiles se touchent");
});
t("« Envoyer le formulaire » : pour tous, un seul texte, avec le vrai lien", () => {
  assert.ok(/class="btn-outline btn-block" id="btn-envoyer-formulaire"/.test(page) && /class="[^"]*\bhidden" id="btn-open-moderation"/.test(page) && page.includes('id="publish-envoyer"')); const c = lire("publier-evenement.js"); assert.ok(/\\n\\nhttps:\/\/whazup\.fr\/#evenement"/.test(c)); assert.ok(!/navigator\.share\(\{[^}]*url:/.test(c));
});
