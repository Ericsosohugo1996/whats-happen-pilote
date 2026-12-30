// La recherche ne refait pas deux fois le même travail (30/12/2026 : à Paris, écrire bloquait un téléphone lent près d'une seconde).
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const ev = (id, title, description, place) => ({ id, title, description, place, category: "Musique" });
const L = [ev("a", "Soirée jazz", "", "Le Lac"), ev("b", "Bal", "Un vitrail et du café", "Place Bellecour"), ev("c", "Trail des forêts", "", "Lyon"), ev("d", "Expo Banksy", "", "Musée")];
const s = lire("free-search.js"), ctx = { window: {}, performance, setTimeout: (f) => f(), allEvents: () => L, baseVisibleEvents: () => L };
vm.runInNewContext(s.slice(0, s.indexOf("function __ensureSearchBox")) + "\nthis.cherche = (q) => { __searchQuery = q; return baseVisibleEvents().map((e) => e.id).join(); };", ctx);
const attendu = { jazz: "a", lac: "a", trail: "c", cafe: "b", bansky: "d", "forêt": "c", zzzz: "", "": "a,b,c,d" };
for (const [q, r] of Object.entries(attendu)) assert.strictEqual(ctx.cherche(q), r, q);
// une description arrivée après (chargée plus tard) compte : le texte gardé est relu
L[3].description = "avec un quatuor de jazz"; assert.strictEqual(ctx.cherche("jazz"), "a,d");
ctx.window.__wzPreparerTextes(); assert.strictEqual(ctx.cherche("jazz"), "a,d");
// les adresses : pas de recherche de sorties, dont la réponse serait jetée
const I = lire("idea.js"), i = I.indexOf("if (adressesSeules) return"); assert.ok(i > 0 && I.indexOf("var tout = pool()", i) > i && /repondre\(q, true\); return x\.lieux/.test(I));
assert.ok(!/lieux: true/.test(I.slice(i, I.indexOf("function screenReponse", i))), "aucune adresse n'est rendue après ce point");
console.log("Recherche légère : tests réussis");
