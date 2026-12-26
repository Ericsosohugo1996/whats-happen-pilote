// Un dossier par événement dans « Mon carnet » (souvenirs.js) : les photos déjà gardées y entrent seules, le reste ne bouge pas
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "souvenirs.js"), "utf8");
const a = src.indexOf("  function jourDe("), b = src.indexOf("  function openDossier(");
assert.ok(a > 0 && b > a, "dossiers introuvables dans souvenirs.js");
const ctx = {}; vm.createContext(ctx); vm.runInContext(src.slice(a, b) + "\nthis.f = parDossier; this.d = dossierDe;", ctx);
const t = (n, f) => { try { f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
const vue = (l) => JSON.stringify(ctx.f(l).map((x) => x.dossier ? [x.dossier, x.photos.map((p) => p.id).join("")] : x.id));
const s = (id, k) => ({ id, importKey: k, createdAt: 1 });
t("même événement : une carte, toutes ses photos", () => assert.strictEqual(vue([s("a", "soiree-x-1"), s("b"), s("c", "soiree-x-2"), s("d", "soiree-x-3")]), '[["x","acd"],"b"]'));
t("deux événements : deux dossiers", () => assert.strictEqual(vue([s("a", "soiree-x-1"), s("b", "soiree-y-1"), s("c", "soiree-x-2"), s("d", "soiree-y-2")]), '[["x","ac"],["y","bd"]]'));
t("une seule photo : carte ordinaire", () => assert.strictEqual(vue([s("a", "soiree-x-1")]), '["a"]'));
t("anciens souvenirs et autres imports : inchangés", () => assert.strictEqual(vue([s("a"), s("b", "photo-123"), s("c", "")]), '["a","b","c"]'));
t("la clé est bien celle écrite par soirees.js", () => {
  const so = fs.readFileSync(path.join(__dirname, "..", "soirees.js"), "utf8"), c = {}; vm.createContext(c);
  vm.runInContext(so.match(/function keepKey\(.*\n/)[0] + "this.k = keepKey;", c);
  assert.strictEqual(ctx.d({ importKey: c.k("abc123", "p9") }), "abc123");
});
t("aucun souvenir perdu en route", () => { const l = []; for (let i = 0; i < 21; i++) l.push(s("s" + i, i % 3 ? "soiree-x-" + i : "")); assert.strictEqual(ctx.f(l).reduce((n, x) => n + (x.dossier ? x.photos.length : 1), 0), 21); });
const j = (id, nom, h, o) => Object.assign({ id, placeName: nom, photoUrl: "u", createdAt: new Date(2026, 8, 20, h).getTime() }, o);
t("même nom et même jour : un dossier, sans tenir compte des majuscules ni des espaces", () => assert.strictEqual(JSON.parse(vue([j("a", "Ouverture de Jogui", 9), j("b", "ouverture de  jogui ", 23), j("c", "Ouverture de Jogui", 12)]))[0][1], "abc"));
t("même nom, autre jour : pas réunis", () => assert.strictEqual(vue([j("a", "Chez Paul", 9), j("b", "Chez Paul", 33)]), '["a","b"]'));
t("photos sans nom, mots sans photo, anciennes photos importées : jamais réunis tout seuls", () => assert.strictEqual(vue([j("a", "", 9), j("b", "", 9), j("c", "X", 9, { photoUrl: "" }), j("d", "X", 9, { photoUrl: "" }), j("e", "Photo importée", 9), j("f", "Photo importée", 9)]), '["a","b","c","d","e","f"]'));
// ---- la photo en haut du carnet ----
const c1 = src.indexOf("  function photoDuHaut("), c2 = src.indexOf("  function openChoixPhoto(");
assert.ok(c1 > 0 && c2 > c1, "photo du haut introuvable");
vm.runInContext(src.slice(c1, c2) + "\nthis.h = photoDuHaut; function cityLabel() { return 'Autre'; }", ctx);
const h = (v) => { const r = ctx.h([{ id: "a" }, { id: "b", photoUrl: "B", placeName: "Bal" }, { id: "c", photoUrl: "C" }], v); return r && r.photoUrl + (r.choisie ? "*" : ""); };
t("photo du haut : la dernière par défaut, la choisie sinon, la dernière si la choisie a été supprimée", () => assert.deepStrictEqual([h(null), h({ souvenir: "c", url: "" }), h({ souvenir: "", url: "T" }), h({ souvenir: "zz", url: "" })], ["B", "C*", "T*", "B"]));
t("aucune photo : rien", () => assert.strictEqual(ctx.h([], null), null));
// ---- la ville des dossiers ----
const v1 = src.indexOf("  function sansAccent("), v2 = src.indexOf("  function plural(");
assert.ok(v1 > 0 && v2 > v1, "ville introuvable");
const cv = { CITIES: { paris: { name: "Paris" }, st: { name: "Saint-Tropez" } } }; vm.createContext(cv);
vm.runInContext(src.slice(a, b) + src.slice(v1, v2) + "\nthis.f = { cleVille, villeDe, groupeVille, avecVille };", cv);
t("ville du site reconnue sans accent ni majuscule, autre commune gardée telle quelle", () => assert.deepStrictEqual([cv.f.cleVille("saint tropez"), cv.f.cleVille("Gambais"), cv.f.cleVille(""), cv.f.villeDe({ ville: "Gambais" }), cv.f.villeDe({ city: "paris" }), cv.f.villeDe({ city: "autre" })], ["st", null, null, "Gambais", "Paris", ""]));
t("photo ajoutée plus tard : ville de son dossier, sans toucher aux autres", () => {
  const l = cv.f.avecVille([s("a", "soiree-x-1"), Object.assign(s("b", "soiree-x-2"), { ville: "Gambais" }), s("c", "soiree-y-1"), s("d")]);
  assert.deepStrictEqual(l.map(cv.f.villeDe), ["Gambais", "Gambais", "", ""]);
  assert.deepStrictEqual(l.map(cv.f.groupeVille), ["v:Gambais", "v:Gambais", "autre", "autre"]);
});
