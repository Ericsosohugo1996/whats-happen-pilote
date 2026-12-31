// Les Whazupeurs : contrôle du formulaire, fiche envoyée, textes du public neutralisés, objectif commun, décisions de modération. Sans réseau ni navigateur.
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
const PILOTE = { nom: "Épernay", dep: "51", lat: 49.04, lng: 3.96, pop: 22000, p: "epernay" };
const COMMUNE = { nom: "Bras-sur-Meuse", dep: "55", lat: 49.21, lng: 5.38, pop: 700, p: "bras sur meuse" };
const bon = (o) => Object.assign({ titre: "Fête de la soupe", genre: "Famille", commune: COMMUNE, lieu: "Salle des fêtes", date: "2027-01-09", heure: "14:30", prix: "gratuit", montant: "", texte: "", photo: null, droit: "", gens: false, pseudo: "Mirabelle", contact: "a@example.com", majeur: true, regles: true, email: "", type: "evenement", role: "habitant", citer: false }, o);
const champ = (o) => { const r = O.verifier(bon(Object.assign({ commune: PILOTE }, o)), "2026-12-27"); return r && r[0]; };
test("formulaire : ce qui passe, ce qui est refusé", () => {
  assert.strictEqual(champ({}), null); assert.strictEqual(champ({ heure: "", prix: "inconnu" }), null); assert.strictEqual(champ({ contact: "", email: "a@example.com" }), null);
  for (const [o, c] of [[{ titre: "a" }, "titre"], [{ commune: null }, "commune"], [{ commune: COMMUNE }, "commune"], [{ lieu: "" }, "lieu"], [{ date: "" }, "date"], [{ date: "2026-12-26" }, "date"], [{ date: "2028-01-09" }, "date"], [{ prix: "" }, "prix"], [{ prix: "payant", montant: "beaucoup" }, "montant"], [{ prix: "payant", montant: "0" }, "montant"], [{ contact: "" }, "contact"], [{ majeur: false }, "majeur"], [{ regles: false }, "regles"],
    [{ photo: {} }, "droit"], [{ photo: {}, droit: "moi" }, "gens"], [{ pseudo: "a" }, "pseudo"], [{ pseudo: "a@b.fr" }, "pseudo"], [{ pseudo: "06 12 34 56 78" }, "pseudo"], [{ pseudo: "monsite.fr" }, "pseudo"]]) assert.strictEqual(champ(o), c, JSON.stringify(o));
  assert.strictEqual(champ({ photo: {}, droit: "accord", gens: true }), null);
  assert.strictEqual(champ({ type: "lieu", date: "", heure: "" }), null);   // un lieu n'a pas de date
});
test("prix : jamais inventé", () => { assert.deepStrictEqual([bon(), bon({ prix: "payant", montant: "7.5" }), bon({ prix: "payant" }), bon({ prix: "inconnu" })].map(O.prixTexte), ["Gratuit", "7,5 €", "Payant", "Voir sur place"]); });
test("fiche envoyée : en attente, au nom de la personne, ville la plus proche, acceptée par les règles actuelles", () => {
  const f = O.fiche("community-whazupeur-1", bon(), { lat: 49.21, lng: 5.38, trouvee: false }, { uid: "u1" });
  assert.deepStrictEqual([f.status, f.authorId, f.city, f.isPlace, f.photo, f.price, f.place], ["pending", "u1", "verdun", false, null, "Gratuit", "Salle des fêtes, Bras-sur-Meuse"]);
  assert.deepStrictEqual(plain(f.whazupeur), { pseudo: "Mirabelle", commune: "Bras-sur-Meuse", dep: "55", role: "habitant", compte: false, citer: true, maPhoto: false, adresseTrouvee: false, sorte: "evenement", lien: false });
  assert.ok(!("photoAttente" in f));
  const l = O.fiche("community-whazupeur-2", bon({ type: "lieu", date: "", photo: { url: "data:image/jpeg;base64,AAAA" }, droit: "moi" }), { lat: 1, lng: 1, trouvee: true }, { uid: "u1" });
  assert.deepStrictEqual([l.isPlace, l.category, l.date, l.photo, l.photoAttente], [true, "À voir", null, null, "data:image/jpeg;base64,AAAA"]);   // la photo attend dans la fiche privée
});
const F = (o, w) => Object.assign({ id: "community-whazupeur-" + Math.random(), status: "approved", authorId: "u1", createdAt: +new Date(2027, 0, 5), title: "x", price: "Gratuit", time: "10:00", photo: "https://a/b.jpg", date: "2027-01-09" }, o, { whazupeur: Object.assign({ pseudo: "Mirabelle", commune: "Verdun", dep: "55", compte: true, maPhoto: true, adresseTrouvee: true }, w) });
test("objectif commun : validées seulement, une commune, pseudo cité seulement avec accord", () => {
  const l = [F({}, { citer: true }), F({ isPlace: true }, { citer: true }), F({ authorId: "u2" }, { pseudo: "B" }), F({ authorId: "u3", status: "pending" }, { citer: true }), F({ authorId: "u4" }, { commune: "Metz", citer: true }), { id: "community-1", status: "approved" }];
  assert.deepStrictEqual(plain(O.objectif(l, "Verdun")), { lieux: 1, evenements: 2, sortes: { lieu: 1, adresse: 0, activite: 0, evenement: 2 }, merci: ["Mirabelle"], autres: 1 });
});
test("états d'une proposition", () => {
  assert.deepStrictEqual([{ status: "pending" }, { status: "pending", suivi: { etat: "attente" } }, { status: "approved" }, { status: "rejected", suivi: { etat: "attente" } }].map(O.etat), ["recue", "attente", "validee", "refusee"]);
});
// modération, avec une fausse base
const EFF = { efface: true }, JPG = "data:image/jpeg;base64,AAAA";
function moderation(fiches, o) {
  const w = monde(), base = { communityEvents: {}, communityContacts: {} }, photos = {}; fiches.forEach((f) => { base.communityEvents[f.id] = f; if (f.photo) photos[f.id] = 1; });
  const doc = (c, id) => ({ c, id }), snap = (l) => ({ docs: l.map(([id, v]) => ({ id, data: () => v })) });
  w.db = { collection: (c) => ({ doc: (id) => doc(c, id), where: (k, s, v) => ({ get: async () => snap(Object.entries(base[c]).filter(([, f]) => f[k] === v)) }), get: async () => snap(Object.entries(base[c])) }),
    batch: () => { const l = []; return { update: (r, v) => l.push(() => { for (const k in v) if (v[k] === EFF) delete base[r.c][r.id][k]; else base[r.c][r.id][k] = v[k]; }), delete: (r) => l.push(() => { delete base[r.c][r.id]; }), commit: async () => l.forEach((f) => f()),
      set: (r, v, m) => l.push(() => { const x = base[r.c][r.id] = { ...(m && base[r.c][r.id]) }; for (const k in v) x[k] = v[k].plus ? [...(x[k] || []), v[k].plus] : v[k]; }) }; } };
  const FS = () => {}; FS.FieldValue = { delete: () => EFF, arrayUnion: (x) => ({ plus: x }) };
  w.firebase = { firestore: FS, auth: () => ({ currentUser: { uid: "admin" } }), storage: () => ({ ref: () => ({ child: (n) => { const id = n.replace(/^souvenirs\/admin\/whazupeur-|\.jpg$/g, ""); return { put: async () => { photos[id] = 1; }, getDownloadURL: async () => "https://photos/" + id, delete: async () => { if (o && o.photoResiste) throw { code: "storage/unauthorized" }; delete photos[id]; } }; } }) }) };
  w.Image = function () { setTimeout(() => this.onload(), 0); }; w.document.createElement = () => ({ getContext: () => ({ drawImage() {} }), toBlob: (f) => f({}) });
  vm.runInNewContext(lire("whazupeurs-moderation.js"), w); return { base, photos, M: w.__wzpModerationOutils };
}
const P = (id, o, w) => F({ id: "community-whazupeur-" + id, status: "pending", photo: null, authorEmail: "a@example.com", ...o }, w);
test("valider : fiche publique sans email, message ni photo en attente ; source et historique à part", async () => {
  const { base, photos, M } = moderation([P("1", { photoAttente: JPG, suivi: { etat: "attente" } })]); await M.recharger(); await M.valider("community-whazupeur-1", "affiche", { time: "18:00" }, true);
  const f = base.communityEvents["community-whazupeur-1"], c = base.communityContacts["community-whazupeur-1"];
  assert.deepStrictEqual([f.status, f.photo, f.time, "authorEmail" in f, "photoAttente" in f, "suivi" in f], ["approved", "https://photos/community-whazupeur-1", "18:00", false, false, false]);
  assert.deepStrictEqual([c.authorEmail, c.source, c.historique.length, c.historique[0].etat], ["a@example.com", "affiche", 1, "validee"]); assert.ok(photos["community-whazupeur-1"]);
});
test("valider sans avoir coché la photo : elle n'est pas publiée, elle est effacée", async () => {
  const { base, photos, M } = moderation([P("1", { photoAttente: JPG })]); await M.recharger(); await M.valider("community-whazupeur-1", "affiche", {}, false);
  assert.strictEqual(base.communityEvents["community-whazupeur-1"].photo, null); assert.ok(!("photoAttente" in base.communityEvents["community-whazupeur-1"])); assert.deepStrictEqual(photos, {});
});
test("attendre puis refuser : motif lu par l'auteur, historique complet, photo effacée", async () => {
  const { base, M } = moderation([P("1", { photoAttente: JPG })]), id = "community-whazupeur-1"; await M.recharger(); await M.attendre(id, "La date", "Quelle heure ?");
  assert.deepStrictEqual([base.communityEvents[id].status, base.communityEvents[id].suivi.message, "photoAttente" in base.communityEvents[id]], ["pending", "Quelle heure ?", true]);
  await M.recharger(); await M.refuser(id, "Publicité", "Non merci"); assert.deepStrictEqual([base.communityEvents[id].status, base.communityEvents[id].suivi.motif, "photoAttente" in base.communityEvents[id]], ["rejected", "Publicité", false]);
  assert.deepStrictEqual(base.communityContacts[id].historique.map((l) => l.etat), ["attente", "refusee"]);
});
test("compte supprimé : la personne choisit ; un bar inscrit ne part pas sans elle, rien de personnel ne reste", async () => {
  const id = "community-whazupeur-demande-9", hier = "2020-01-01", bar = (i, o) => ({ id: i, status: "approved", authorId: "u1", title: i, photo: null, date: hier, ...o });
  const jeu = (texte) => moderation([P("1", { status: "approved", isPlace: true }), P("2", {}), P("3", { status: "approved", authorId: "u2" }), P("4", { status: "approved", date: hier }), bar("community-lieu-bar-5", { authorEmail: "b@example.com" }), bar("community-bar-6", { repeatDay: 2 }), bar("community-bar-7", {}),
    { id, status: "pending", authorId: "u1", createdAt: 9, photo: null, demande: { quoi: "compte", pour: "", texte } }]);
  const g = jeu("garder"); g.photos["community-whazupeur-1"] = 1; g.base.communityContacts["community-whazupeur-1"] = { authorEmail: "a@example.com", source: "mairie", historique: [{ le: 1, etat: "validee", message: "Bonjour Mirabelle" }] };
  g.base.communityEvents["community-whazupeur-1"].photo = "https://photos/1"; await g.M.recharger(); await g.M.finirCompte(id); const e = g.base.communityEvents;
  assert.deepStrictEqual(Object.keys(e).sort(), ["community-bar-6", "community-lieu-bar-5", "community-whazupeur-1", "community-whazupeur-3"]);
  const reste = JSON.stringify([e["community-whazupeur-1"], e["community-lieu-bar-5"], e["community-bar-6"], g.base.communityContacts]); assert.ok(!/u1"|Mirabelle|@example|https:/.test(reste), reste); assert.ok(/mairie/.test(reste) && !("community-whazupeur-1" in g.photos));
  for (const t of ["effacer", ""]) { const x = jeu(t); await x.M.recharger(); await x.M.finirCompte(id); assert.deepStrictEqual(Object.keys(x.base.communityEvents), ["community-whazupeur-3"]); }
});
test("retirée n'est pas refusée : l'auteur et les chiffres font la différence", async () => {
  const { M, base } = moderation([P("1", { status: "approved" }), P("2", {})]), a = "community-whazupeur-1", b = "community-whazupeur-2";
  await M.recharger(); await M.refuser(a, "Demande de son auteur", "Retirée"); await M.refuser(b, "Publicité", "Non");
  assert.deepStrictEqual([base.communityEvents[a].suivi.etat, base.communityEvents[b].suivi.etat], ["retiree", "refusee"]);
  assert.deepStrictEqual([O.retiree(base.communityEvents[a]), O.retiree(base.communityEvents[b]), O.etat(base.communityEvents[a])], [true, false, "refusee"]);
  const o = M.bilan(Object.values(base.communityEvents), {}, Date.now()); assert.deepStrictEqual([o.refusees, o.retirees, o.motifs.length], [1, 1, 1]);
});
test("retirer du site : la photo publique est effacée ; si elle résiste, on le sait", async () => {
  const f = () => P("1", { status: "approved", photo: "https://photos/x" }), a = moderation([f()]); await a.M.recharger(); await a.M.refuser("community-whazupeur-1", "Annulée", "Annulée"); assert.deepStrictEqual(a.photos, {}); assert.strictEqual(a.base.communityContacts["community-whazupeur-1"].historique[0].etat, "retiree");
  const b = moderation([f()], { photoResiste: 1 }); await b.M.recharger(); await assert.rejects(b.M.refuser("community-whazupeur-1", "Annulée", "Annulée")); await assert.rejects(b.M.effacer(["community-whazupeur-1"]));
});
test("réponse et retrait : seulement de l'auteur ; compte supprimé : toutes ses fiches", async () => {
  const D = (n, u, quoi) => ({ id: "community-whazupeur-demande-" + n, status: "pending", authorId: u, demande: { quoi, pour: quoi === "compte" ? "" : "community-whazupeur-1", texte: "x" } }), { base, M } = moderation([P("1"), P("2", { authorId: "u2" }), D(1, "u1", "reponse"), D(2, "pirate", "retrait"), D(3, "u1", "compte")]);
  await M.recharger(); assert.deepStrictEqual(plain(M.reponses("community-whazupeur-1").map((f) => f.id)), ["community-whazupeur-demande-1"]);
  await M.effacer(M.duCompte("u1")); assert.deepStrictEqual(Object.keys(base.communityEvents), ["community-whazupeur-2", "community-whazupeur-demande-2"]);
});
test("photo en attente : seulement une vraie image jpeg", () => {
  const { M } = moderation([]); assert.deepStrictEqual([JPG, "https://a/b.jpg", "data:image/svg+xml,<svg>", 'data:image/jpeg;base64,AA" onerror="x', null].map(M.photoSure), [JPG, "", "", "", ""]);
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
test("invitation des communes peu fournies : seulement là où les Whazupeurs sont ouverts", () => {
  assert.strictEqual(O.invitation("Die", 0), ""); assert.strictEqual(O.invitation("", 0), "");
  assert.match(O.invitation("Épernay", 0), /Tu connais une sortie à Épernay/); assert.match(O.invitation("Épernay (51200)", 3), /autre chose à Épernay&nbsp;\?/);
  assert.match(O.invitation("Épernay", 0), /data-wzp="page" data-commune="Épernay"/);
  assert.match(monde("whazup-essai.ericbrunebarbe.workers.dev").__wzpOutils.invitation("Die", 0), /à Die/);   // en essai, toutes les communes
});
test("lien d'invitation : la bonne commune, même quand le nom existe plusieurs fois", () => {
  const l = [["Saint-Denis", "93", 48.93, 2.35, 100], ["Saint-Denis", "974", -20.9, 55.4, 150], ["Ajaccio", "2A", 41.9, 8.7, 70]].map(([nom, dep, lat, lng, pop]) => ({ nom, dep, lat, lng, pop, p: O.plat(nom) }));
  assert.strictEqual(O.trouver(l, "", "saint-denis-93").dep, "93"); assert.strictEqual(O.trouver(l, "", "ajaccio-2a").nom, "Ajaccio"); assert.strictEqual(O.trouver(l, "", "rien-12"), null);
  assert.strictEqual(O.trouver(l, "Saint-Denis", "", { lat: 48.8, lng: 2.3 }).dep, "93"); assert.strictEqual(O.trouver(l, "Saint-Denis", "", { lat: -21, lng: 55 }).dep, "974");
  const m = O.message("association", l[2]); assert.ok(m.endsWith("https://whazup.fr/#whazupeurs/ajaccio-2a/association")); assert.ok(O.message("habitant", l[0]).endsWith("/saint-denis-93"));
});
test("cinq sortes : chacune sa vérification et sa fiche", () => {
  const f = (o) => O.fiche("community-whazupeur-1", bon(o), { lat: 1, lng: 1, trouvee: true }, { uid: "u1" }), PH = { url: JPG };
  assert.strictEqual(champ({ type: "activite", date: "", quand: "" }), null); assert.strictEqual(champ({ type: "adresse", date: "", prix: "" }), "lien"); assert.strictEqual(champ({ type: "adresse", date: "", prix: "", lien: "oui" }), null);
  assert.strictEqual(champ({ type: "affiche", titre: "", lieu: "", date: "", prix: "" }), "photo"); assert.strictEqual(champ({ type: "affiche", titre: "", lieu: "", date: "", prix: "", photo: PH }), null);
  const x = f({ type: "activite", date: "", quand: "Le mardi à 14 h" }); assert.deepStrictEqual([x.isPlace, x.recurring, x.date, x.category], [true, "Le mardi à 14 h", null, "À voir"]);
  const y = f({ type: "adresse", lien: "oui" }); assert.deepStrictEqual([y.category, y.whazupeur.lien, y.price], ["Bons plans", true, "Voir sur place"]);
  const z = f({ type: "affiche", photo: PH, droit: "moi" }); assert.deepStrictEqual([z.title, z.date, z.isPlace, z.place, z.whazupeur.maPhoto], ["Affiche à lire", null, false, "Bras-sur-Meuse", false]);
});
test("une affiche n'est jamais publiée, même si la case est cochée", async () => {
  const { base, photos, M } = moderation([P("1", { photoAttente: JPG, title: "Affiche à lire" }, { sorte: "affiche" })]); await M.recharger(); await M.valider("community-whazupeur-1", "affiche", { title: "Loto" }, true);
  const f = base.communityEvents["community-whazupeur-1"]; assert.deepStrictEqual([f.title, f.photo, "photoAttente" in f], ["Loto", null, false]); assert.deepStrictEqual(photos, {});
});
test("invitation fermée : rien pendant 30 jours dans la commune, ni ailleurs après deux refus", () => {
  const w = monde("whazup-essai.ericbrunebarbe.workers.dev"), J = 864e5, t = 100 * J; let m = {}; w.localStorage = { getItem: () => JSON.stringify(m) }; const S = w.__wzpOutils.silence;
  m = { die: t - J }; assert.deepStrictEqual([S("Die", t), S("Gap", t), S("Die", t + 30 * J)], [true, false, false]); m = { die: t - J, gap: t - J }; assert.strictEqual(S("Verdun", t), true);
});
test("chiffres : contributeurs, actifs, délais, retards, communes", () => {
  const J = 864e5, t = +new Date(2027, 1, 1), { M } = moderation([]);
  const l = [F({ id: "community-whazupeur-1", createdAt: t - J }), F({ id: "community-whazupeur-2", createdAt: t - 40 * J, isPlace: true }), F({ id: "community-whazupeur-3", createdAt: t - 3 * J, status: "pending", authorId: "u2" }, { compte: false }), F({ id: "community-whazupeur-4", createdAt: t - J, status: "rejected", authorId: "u3", suivi: { motif: "Publicité" } }, { commune: "Metz", dep: "57" })];
  const o = plain(M.bilan(l, { "community-whazupeur-1": { historique: [{ le: t - J + 2 * 36e5 }] }, "community-whazupeur-2": { historique: [{ le: t - 40 * J + 10 * 36e5 }] }, "community-whazupeur-4": { historique: [{ le: t - J + 4 * 36e5 }] } }, t));
  assert.deepStrictEqual([o.recues, o.validees, o.refusees, o.ouvertes, o.retard, o.contributeurs, o.actifs, o.nouveaux, o.avecCompte, o.delai], [4, 2, 1, 1, 1, 3, 3, 2, 2, 4]);
  assert.deepStrictEqual(o.communes.map((c) => [c.commune, c.gens, c.lieux, c.evenements]), [["Verdun", 2, 1, 1], ["Metz", 1, 0, 0]]); assert.deepStrictEqual(o.motifs, [["Publicité", 1]]);
});
test("gestes : mêmes noms dans le site, le compteur et « Mes chiffres »", () => {
  const g = [...new Set(lire("whazupeurs.js").match(/mesure\("s-[a-z]+"\)/g))].map((x) => x.slice(8, -2)).sort(), noms = (t) => [...new Set(t.match(/s-wz[a-z]+/g))].sort();
  assert.strictEqual(g.length, 6); assert.ok(g.every((x) => /^s-[a-z]{4,10}$/.test(x))); assert.deepStrictEqual(noms(lire("mes-chiffres-worker.js")), g); assert.deepStrictEqual(noms(lire("mes-chiffres.js")), g);
});
test("objectif à la taille de la commune", () => { assert.deepStrictEqual([300, 4500, 22000, 0].map((n) => O.but(n).lieux), [3, 8, 15, 15]); });
test("les exemples ne se chargent que sur la version d'essai", () => {
  assert.deepStrictEqual([monde("whazup.fr").ajoutes, monde("www.whazup.fr").ajoutes, monde("whazup-essai.ericbrunebarbe.workers.dev").ajoutes], [[], [], ["whazupeurs-exemples.js"]]);
  const w = { location: { hostname: "whazup.fr" }, document: {} }; w.window = w; vm.runInNewContext(lire("whazupeurs-exemples.js"), w); assert.strictEqual(w.__wzpExemples, undefined);
});
test("branchements : tuile de l'accueil, chargement, modération", () => {
  assert.match(lire("nouveau/nouveau.js"), /whazupeurs: function \(\) \{ if \(window\.__wzWhazupeurs\)/);
  const p = lire("plus-tard.js"); assert.ok(p.includes('"min/whazupeurs.js"') && p.includes('"__wzWhazupeurs"') && p.indexOf("whazupeurs.js") < p.indexOf('FB + "app-compat.js"'));
  assert.match(lire("app.js"), /data-wzp="moderation"/); assert.strictEqual(lire("app.js").split('startsWith("community-whazupeur-")').length, 4);   // à vérifier, validées, refusées
  const s = lire("delete-account.js"); assert.match(s, /quoi: "compte"/); assert.ok(!/wz-del-choix[^\n]*checked[^\n]*<span>/.test(s));
});
test("page de la ville : huit événements ne cachent pas les lieux, adresses et activités", () => {
  const l = Array.from({ length: 10 }, (_, i) => ({ id: "e" + i })).concat([{ id: "p1", isPlace: true }, { id: "p2", isPlace: true }, { id: "p3", isPlace: true }]);
  assert.deepStrictEqual(plain(O.melanger(l)).slice(0, 8).map((e) => e.id), ["e0", "p1", "e1", "p2", "e2", "p3", "e3", "e4"]);
});
test("bonne nouvelle : seulement mes fiches décidées, une seule fois, jamais un événement passé", () => {
  const f = (id, o) => Object.assign({ id: "community-whazupeur-" + id, status: "approved", authorId: "moi", isPlace: true, title: id, whazupeur: { commune: "Épernay", sorte: "lieu" } }, o);
  const l = [f("a"), f("b", { authorId: "autre" }), f("c", { status: "pending" }), f("d", { isPlace: false, date: "2027-01-01" }), f("e")];
  const n = plain(O.aDire(l, "moi", { "community-whazupeur-e|validee": 1 }, "2027-01-10")).map((e) => e.title);
  assert.deepStrictEqual(n, ["a"]);
  assert.strictEqual(O.dire({ lieu: 2, adresse: 0, activite: 1, evenement: 1 }), "2 lieux, 1 activité et 1 événement");
});
test("pseudo jamais imposé, et retiré seul sur demande", async () => {
  assert.strictEqual(champ({ pseudo: "" }), null);
  const f = O.fiche("community-whazupeur-3", bon({ pseudo: "" }), { lat: 1, lng: 1, trouvee: true }, { uid: "u1" }).whazupeur; assert.deepStrictEqual([f.pseudo, f.citer], ["", false]);
  const id = "community-whazupeur-1", { M, base } = moderation([P("1", { status: "approved", authorId: "u1", photo: "https://photos/x" }), { id: "community-whazupeur-demande-1", status: "pending", authorId: "u1", createdAt: 2, demande: { quoi: "retrait", pour: id, texte: "Seulement mon pseudo" } }]);
  await M.recharger(); await M.sansPseudo(id);
  const e = base.communityEvents[id]; assert.deepStrictEqual([e.status, e.photo, e.whazupeur.pseudo, e.whazupeur.commune, "community-whazupeur-demande-1" in base.communityEvents], ["approved", "https://photos/x", "", "Verdun", false]);
});
test("« raconté par ses habitants » s'accorde avec la commune", () => { assert.deepStrictEqual(["Épernay", "La Rochelle", "Les Lilas"].map(O.raconte), ["Épernay raconté par ses habitants", "La Rochelle racontée par ses habitants", "Les Lilas racontés par ses habitants"]); });
test("refus d'un coup : une seule personne, seulement ce qui attend, jamais une fiche publiée", async () => {
  const id = (n) => "community-whazupeur-" + n, l = []; for (let i = 10; i < 35; i++) l.push(P(String(i), { photoAttente: JPG }));
  const { base, M, photos } = moderation([...l, P("1", { status: "approved", photo: "https://photos/x" }), P("2", { authorId: "u2" }), P("3", { suivi: { etat: "attente" } })]); await M.recharger();
  const lot = M.aDeciderDe("u1"); assert.strictEqual(lot.length, 26); assert.ok(!lot.includes(id(1)) && !lot.includes(id(2)));
  base.communityEvents[id(40)] = P("40"); assert.strictEqual(await M.refuserLot([...lot, id(1), "inconnue"], "Publicité", "Non merci"), 26);   // une fiche publiée glissée dans le lot est ignorée
  assert.deepStrictEqual([1, 2, 3, 10, 34, 40].map((n) => base.communityEvents[id(n)].status), ["approved", "pending", "rejected", "rejected", "rejected", "pending"]);
  assert.ok(photos[id(1)] && !("photoAttente" in base.communityEvents[id(20)])); assert.strictEqual(base.communityContacts[id(20)].historique[0].motif, "Publicité");
});
