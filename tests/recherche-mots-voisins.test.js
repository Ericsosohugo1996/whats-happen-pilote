// « loto » trouve aussi les quines, « ados » les adolescents, « célibataires » le speed dating. Lancer : node tests/recherche-mots-voisins.test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm"), lis = (f) => fs.readFileSync(__dirname + "/../" + f, "utf8");
const L = [["a", "Grand quine de l'école", "Divers"], ["b", "Super Loto", "Soirée"], ["c", "Tir au fusil : la rifle", "Sport", "loto en fin de journée"], ["d", "Atelier d'écriture", "Divers", "Pour les adolescents"], ["e", "Radio dansante", "Soirée"],
  ["f", "Soirée speed dating", "Soirée"], ["g", "Les hommes et les femmes", "Spectacles", "Le speed dating, vous connaissez ?"], ["h", "Concert de Noël", "Musique"]].map(([id, title, category, description]) => ({ id, title, category, description, date: "2026-12-28", place: "Salle" }));
const src = lis("free-search.js"), ctx = { window: { __wzIsoDay: () => "2026-12-27" }, state: { city: "rodez" }, CITIES: {}, baseVisibleEvents: () => L, allEvents: () => L, eventPriceType: () => "", Set, WeakMap, Date, console };
vm.createContext(ctx); vm.runInContext(lis("nouveau/recherche.js"), ctx);
vm.runInContext(src.slice(0, src.indexOf("function __ensureSearchBox")) + ";this.va = (q) => { __searchQuery = q; return baseVisibleEvents().map((e) => e.id).join(''); };", ctx);
for (const q of ["loto", "quine", "Quines", "bingo", "rifles"]) assert.strictEqual(ctx.va(q), "ab", q);
assert.strictEqual(ctx.va("ados"), "d", "« Radio » n'est pas « ado »"); assert.strictEqual(ctx.va("atelier pour ado"), "d");
for (const q of ["soirée célibataires", "speed dating", "rencontre célibataire"]) assert.ok(ctx.va(q) === "f" || q[0] === "r", q);
const R = ctx.window.WzRecherche; assert.strictEqual(R.dire(R.lire("loto samedi gratuit")).split(" · ")[0], "Lotos et quines");
assert.ok(/soirées/.test(R.proches(L.filter((e) => e.id === "e"), R.lire("célibataires"), "Bientôt").dit));
const am = lis("nouveau/ameliorations.js"); assert.ok(/lu\.gratuit && lu\.p && p && sans/.test(am), "« concert gratuit » : les vrais gratuits d'un autre jour d'abord"); assert.ok(/plusTard = trouver\(v, ""\)/.test(am));
console.log("recherche-mots-voisins : tout est bon");
