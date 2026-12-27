// Marchés dans l'appli : même règle que les pages Google (market-days.js lit jours-marche.js). Lancer : node tests/marches-appli.test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm"), path = require("path");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const m = (title, description, plus) => Object.assign({ id: title, title, description, category: "Marché", date: "2026-12-26", dateDebut: "2026-01-01", dateFin: "2027-12-31" }, plus);
const L = [m("Marché A", "Tous les mardis matins"), m("Marché B", "Les commerces sont ouverts le dimanche matin."), m("Marché C", "Tous les jeudis matins", { jours: [6] }), m("Marché de Noël", "Ouvert le samedi"), m("Concert", "Tous les mardis", { category: "Musique" })];
const w = { __wzIsoDay: () => "2026-12-26", Intl, Date, console }; w.window = w; vm.createContext(w);
w.__L = L; vm.runInContext("function allEvents(){return __L}\nfunction matchesPeriod(e,p){return p?WzRecurrence.isOpenOn(e,p):true}", w);
for (const f of ["recurrence.js", "jours-marche.js", "market-days.js"]) vm.runInContext(lire(f), w, { filename: f });
const S = vm.runInContext("allEvents()", w), le = (i, j) => vm.runInContext("matchesPeriod", w)(S[i], j);
assert.strictEqual(S[0].date, "2026-12-29"); assert.ok(le(0, "2026-12-29") && !le(0, "2026-12-26"), "jour prouvé : ces jours-là seulement");
assert.strictEqual(S[1].title, "Marché B · jour à vérifier", "l'ancien calcul annonçait dimanche à tort"); assert.ok(!le(1, "2026-12-27"));
assert.strictEqual(S[2].title, "Marché C · jour à vérifier", "la source et le texte se contredisent");
assert.strictEqual(S[3].title, "Marché de Noël"); assert.strictEqual(S[4].title, "Concert");
vm.runInContext("allEvents()", w); assert.strictEqual(S[1].title, "Marché B · jour à vérifier", "mention écrite une seule fois");
const ordre = Object.values(require("../lots.js")).flat(), rang = (f) => ordre.indexOf(f); assert.ok(rang("recurrence.js") >= 0 && rang("recurrence.js") < rang("jours-marche.js") && rang("jours-marche.js") < rang("market-days.js"), "ordre de chargement");
console.log("marches-appli : tout est bon");
