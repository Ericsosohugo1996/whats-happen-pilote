const assert = require("assert"), fs = require("fs"), vm = require("vm"), path = require("path");
const eg = { lat: 49.1612, lng: 5.3841, city: "verdun", date: "2027-01-14", time: "20:30" };
const saisie = { id: "verdun-ghetto", title: "Ghetto : compagnie Dissociée", place: "Église Jeanne d'Arc, Verdun", description: "Pièce.", ...eg };
const robot = { id: "dt-1", source: "datatourisme", title: "Spectacle Ghetto", place: "Eglise Jeanne d'Arc 6 Place georges, Verdun", link: "https://x", description: "Une longue présentation de la pièce.", ...eg };
const visiteur = { id: "c-1", title: "Ghetto", place: "Verdun", ...eg };
const voir = (seeds, autres) => { const ctx = { console, liste: [...seeds, ...autres] }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext("const SEED_EVENTS = liste.slice(0, " + seeds.length + "); function allEvents() { return liste; }", ctx);
  // comme sur le site : vitesse-doublons.js choisit d'abord les sorties à comparer, dedupe.js décide
  let pret; ctx.document = { addEventListener: (n, f) => { pret = f; } };
  for (const f of ["nouveau/vitesse-doublons.js", "dedupe.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx);
  pret(); return vm.runInContext("allEvents().map((e) => e.id).join()", ctx); };
assert.strictEqual(voir([saisie], [robot]), "dt-1", "la même sortie, trouvée aussi par un robot : une seule fiche");
assert.strictEqual(voir([saisie], [{ ...robot, time: "18:00" }]), "verdun-ghetto,dt-1", "autre heure : deux fiches");
assert.strictEqual(voir([saisie], []), "verdun-ghetto", "saisie seule : elle reste");
assert.strictEqual(voir([], [visiteur, robot]), "c-1,dt-1", "sortie proposée par un visiteur : jamais cachée");
const { memeSortie } = require("../doublons.js"), ici = { date: "2027-01-16", time: "20:30", city: "boulognesurmer", lat: 50.5198, lng: 1.5935 };
const tm = { ...ici, source: "ticketmaster", title: "Le Bourgeois Gentilhomme de Moliere", place: "Palais des Congres - Salle Maurice Ravel, Place de l'Hermitage, 62520 Le Touquet Paris Plage" };
const oa = { ...ici, source: "openagenda", title: "Le Bourgeois Gentilhomme (Avec Jean-Paul Rouve) - Tournée", place: "Palais des Congrès - Salle Ravel, Place de l'Hermitage, 62520, Paris" };
assert.ok(memeSortie(tm, oa), "l'auteur en fin de titre ne distingue pas deux sorties");
assert.ok(!memeSortie({ ...tm, title: "L'Avare de Molière" }, oa), "deux pièces de Molière : deux sorties");
// le prix connu d'une seule des deux fiches n'est pas perdu (Yves Duteil à Béziers, Luz Casal à Cannes)
const prix = (a, b) => { const r = { ...robot, price: a }; voir([{ ...saisie, price: b }], [r]); return r.price; };
assert.strictEqual(prix("Voir sur place", "27 à 55 €"), "27 à 55 €", "le prix de la fiche cachée passe sur la fiche gardée");
assert.strictEqual(prix("Dès 8 €", "17 €"), "Dès 8 €", "un prix déjà écrit n'est pas remplacé");
assert.strictEqual(prix("Voir sur place", "Payant"), "Voir sur place", "une fiche cachée sans vrai prix ne change rien");
assert.strictEqual(prix("Sur réservation", "Gratuit"), "Sur réservation", "une précision utile n'est pas effacée");
console.log("10 tests réussis");
