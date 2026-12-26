// Les Whazupeurs : contrôle du formulaire, fiche envoyée, textes du public neutralisés, points et classement. Sans réseau ni navigateur.
// Lancer :  node tests/whazupeurs.test.js
"use strict";
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
function monde(hote) {
  const ajoutes = [], w = { state: { communityEvents: [], city: "verdun" }, CITIES: { verdun: { name: "Verdun", lat: 49.1593, lng: 5.3844 }, metz: { name: "Metz", lat: 49.1193, lng: 6.1757 } }, CATEGORY_SCENE: {}, console, setTimeout() {}, clearTimeout() {}, addEventListener() {}, location: { hash: "", hostname: hote || "whazup.fr" },
    haversineKm: (a, b, c, d) => Math.hypot(a - c, (b - d) * 0.66) * 111, document: { addEventListener() {}, createElement: () => ({}), head: { appendChild: (x) => ajoutes.push(x.src) }, querySelector: () => null, getElementById: () => null } };
  w.window = w; w.allEvents = () => [...w.state.communityEvents]; vm.runInNewContext(lire("whazupeurs.js"), w); w.ajoutes = ajoutes; return w;
}
const O = monde().__wzpOutils, plain = (x) => JSON.parse(JSON.stringify(x));
const COMMUNE = { nom: "Bras-sur-Meuse", dep: "55", lat: 49.21, lng: 5.38, pop: 700, p: "bras sur meuse" };
const bon = (o) => Object.assign({ titre: "Fête de la soupe", genre: "Famille", commune: COMMUNE, lieu: "Salle des fêtes", date: "2027-01-09", heure: "14:30", prix: "gratuit", montant: "", texte: "", photo: null, droit: "", gens: false, pseudo: "Mirabelle", contact: "a@example.com", majeur: true, email: "" }, o);
const champ = (o) => { const r = O.verifier(bon(o), "2026-12-27"); return r && r[0]; };
test("formulaire : ce qui passe, ce qui est refusé", () => {
  assert.strictEqual(champ({}), null); assert.strictEqual(champ({ heure: "", prix: "inconnu" }), null); assert.strictEqual(champ({ contact: "", email: "a@example.com" }), null);
  for (const [o, c] of [[{ titre: "a" }, "titre"], [{ commune: null }, "commune"], [{ lieu: "" }, "lieu"], [{ date: "" }, "date"], [{ date: "2026-12-26" }, "date"], [{ date: "2028-01-09" }, "date"], [{ prix: "" }, "prix"], [{ prix: "payant", montant: "beaucoup" }, "montant"], [{ prix: "payant", montant: "0" }, "montant"], [{ contact: "" }, "contact"], [{ majeur: false }, "majeur"],
    [{ photo: {} }, "droit"], [{ photo: {}, droit: "moi" }, "gens"], [{ pseudo: "" }, "pseudo"], [{ pseudo: "a@b.fr" }, "pseudo"], [{ pseudo: "06 12 34 56 78" }, "pseudo"], [{ pseudo: "monsite.fr" }, "pseudo"]]) assert.strictEqual(champ(o), c, JSON.stringify(o));
  assert.strictEqual(champ({ photo: {}, droit: "accord", gens: true }), null);
});
test("prix : jamais inventé", () => { assert.deepStrictEqual([bon(), bon({ prix: "payant", montant: "7.5" }), bon({ prix: "payant" }), bon({ prix: "inconnu" })].map(O.prixTexte), ["Gratuit", "7,5 €", "Payant", "Voir sur place"]); });
test("fiche envoyée : en attente, au nom de la personne, ville la plus proche, acceptée par les règles actuelles", () => {
  const f = O.fiche("community-whazupeur-1", bon(), { lat: 49.21, lng: 5.38, trouvee: false }, "", { uid: "u1" });
  assert.deepStrictEqual([f.status, f.authorId, f.city, f.isPlace, f.photo, f.price, f.place], ["pending", "u1", "verdun", false, null, "Gratuit", "Salle des fêtes, Bras-sur-Meuse"]);
  assert.deepStrictEqual(plain(f.whazupeur), { pseudo: "Mirabelle", commune: "Bras-sur-Meuse", dep: "55", compte: false, maPhoto: false, adresseTrouvee: false });
});
const F = (o, w) => Object.assign({ id: "community-whazupeur-" + Math.random(), status: "approved", authorId: "u1", createdAt: +new Date(2027, 0, 5), title: "x", price: "Gratuit", time: "10:00", photo: "https://a/b.jpg", date: "2027-01-09" }, o, { whazupeur: Object.assign({ pseudo: "Mirabelle", commune: "Verdun", dep: "55", compte: true, maPhoto: true, adresseTrouvee: true }, w) });
test("points : 10, + 5 si tout est complet, + 5 pour sa propre photo", () => {
  assert.deepStrictEqual([F(), F({ time: "" }), F({ price: "Payant" }), F({ price: "Voir sur place", photo: null }), F({}, { maPhoto: false })].map(O.points), [20, 15, 15, 10, 15]);
});
test("classement : validées, ce mois-ci, avec un compte, 10 au plus par personne ; égalité = même rang", () => {
  const l = [...Array(14)].map(() => F()).concat(F({ authorId: "u2" }, { pseudo: "B", commune: "Metz", dep: "57" }), F({ authorId: "u3" }, { pseudo: "C", commune: "Metz", dep: "57" }), F({ authorId: "u4", status: "pending" }), F({ authorId: "u5" }, { compte: false }), F({ authorId: "u6", createdAt: +new Date(2026, 11, 31) }), { id: "community-1", status: "approved" });
  const c = plain(O.classement(l, new Date(2027, 0, 20)));
  assert.deepStrictEqual(c.personnes.map((p) => [p.rang, p.nom, p.n, p.pts]), [[1, "Mirabelle", 10, 200], [2, "B", 1, 20], [2, "C", 1, 20]]);
  assert.deepStrictEqual(c.communes.map((x) => [x.rang, x.nom, x.gens, x.n, x.pts]), [[1, "Verdun", 1, 10, 200], [2, "Metz", 2, 2, 40]]);
});
test("aucun code dans les textes du public ; les autres fiches ne changent pas", () => {
  const w = monde(), e = F({ title: "<img src=x onerror=alert(1)>", photo: "javascript:alert(1)" }, { pseudo: "<b>x</b>" }), autre = { id: "community-1", title: "<3 la musique" }; w.state.communityEvents = [e, autre];
  const l = w.allEvents(); assert.ok(!/[<>]/.test(l[0].title + l[0].whazupeur.pseudo)); assert.strictEqual(l[0].photo, null); assert.strictEqual(l[1].title, "<3 la musique");
});
test("communes : article, tirets, Saint/St, la plus peuplée d'abord", () => {
  const l = [["Saint-Denis", 100], ["Saint-Denis-sur-Loire", 5], ["Le Mans", 90]].map(([nom, pop]) => ({ nom, pop, p: O.plat(nom) })), n = (q) => O.chercher(q, l).map((c) => c.nom);
  assert.deepStrictEqual([n("st denis").join(), n("mans").join(), n("zz").join(), n("s").join()], ["Saint-Denis,Saint-Denis-sur-Loire", "Le Mans", "", ""]);
  assert.deepStrictEqual(["Le Mans", "Les Rousses", "Épernay", "Verdun"].map(O.de), ["du Mans", "des Rousses", "d’Épernay", "de Verdun"]);
});
test("les exemples ne se chargent que sur la version d'essai", () => {
  assert.deepStrictEqual([monde("whazup.fr").ajoutes, monde("www.whazup.fr").ajoutes, monde("whazup-essai.ericbrunebarbe.workers.dev").ajoutes], [[], [], ["whazupeurs-exemples.js"]]);
  const w = { location: { hostname: "whazup.fr" }, document: {} }; w.window = w; vm.runInNewContext(lire("whazupeurs-exemples.js"), w); assert.strictEqual(w.__wzpExemples, undefined);
});
test("branchements : tuile de l'accueil, chargement, modération", () => {
  assert.match(lire("nouveau/nouveau.js"), /suggest: function \(\) \{ if \(window\.__wzWhazupeurs\)/);
  const p = lire("plus-tard.js"); assert.ok(p.includes('"min/whazupeurs.js"') && p.includes('"__wzWhazupeurs"') && p.indexOf("whazupeurs.js") < p.indexOf('FB + "app-compat.js"'));
  assert.match(lire("app.js"), /ev\.whazupeur \?/);
});
