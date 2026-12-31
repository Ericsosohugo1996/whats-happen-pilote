// Autour d'une commune (31/12/2026) : elle est retenue pour la visite suivante (avant, on revenait à Paris), les cartes attendent le bon rayon,
// et la phrase dit la distance quand il a fallu chercher à 30 ou 50 km. Lancer : node tests/communes-retenues.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const km = (a, b, c, d) => Math.hypot(a - c, b - d) * 100, dodo = (n) => new Promise((r) => setTimeout(r, n));

function jouer(sorties, retour) {   // sorties : distances en km
  const els = {}, el = (id) => ({ id, attrs: {}, enfants: [], style: {}, classList: { toggle() {}, remove() {}, contains: () => false }, textContent: "", setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] === undefined ? null : String(this.attrs[k]); },
    appendChild(x) { x.parentNode = this; this.enfants.push(x); if (x.id) els[x.id] = x; }, insertBefore(x) { x.parentNode = this; x.previousElementSibling = els["event-list"]; if (x.id) els[x.id] = x; }, remove() { delete els[this.id]; }, querySelector: () => null });
  const vue = el("vue"); els["event-list"] = el("event-list"); els["event-list"].parentNode = vue;
  const state = { userPos: null, city: "paris", radiusKm: 20, selectedCategories: new Set(["x"]) }, evs = sorties.map((d, i) => ({ id: "e" + i, lat: 44 + d / 100, lng: 5, category: "Concert", distance: d }));
  const window = { scrollTo() {}, __wzEnsureData: () => Promise.resolve(), __wzCommuneRetour: () => retour || null };
  const document = { head: el("head"), body: el("body"), createElement: () => el(""), getElementById: (i) => els[i] || null, querySelectorAll: () => [], querySelector: () => null, addEventListener() {} };
  const dessins = [];
  new Function("window", "document", "state", "CITIES", "haversineKm", "baseVisibleEvents", "visibleEvents", "renderDiscover", "nearestCityKey", "showView", "setInterval", "getComputedStyle", "setTimeout", "formatRadius", "var __hasPickedCity = false, __hasPickedFilter = false;" + lire("local-areas.js"))(window, document, state, {}, km,
    () => evs.filter((e) => e.distance <= state.radiusKm), () => evs.filter((e) => e.distance <= state.radiusKm), () => dessins.push([state.radiusKm, !!window.__wzLocal.attend]), () => "valence", () => {}, () => {}, () => ({ order: "7" }), () => 0, String);
  return { window, state, els, dessins };
}
(async () => {
  let r = jouer([1, 2, 3, 4, 5, 6, 7]); r.window.__wzAllerCommune({ lat: 44, lng: 5, label: "Die", km: 15 });
  assert.strictEqual(r.els["wz-com-msg"].textContent, "Je cherche les sorties à Die et autour…", "la réponse au toucher est immédiate"); assert.strictEqual(r.state.city, "valence");
  await dodo(5); assert.deepStrictEqual(r.dessins, [[15, true], [15, false]], "un seul rayon, un seul changement"); assert.strictEqual(r.els["wz-com-msg"].textContent, "7 sorties à Die et autour (15 km)."); assert.ok(!r.els["wz-com-inviter"], "pas d'invitation quand il y a assez de sorties");
  r = jouer([5, 22, 24, 25, 26, 27, 28]); r.window.__wzAllerCommune({ lat: 44, lng: 5, label: "Le Port", km: 15 }); await dodo(5);
  assert.strictEqual(r.els["wz-com-msg"].textContent, "Peu de sorties près du Port : 1 à moins de 15 km. Plus loin, jusqu'à 30 km : 6 autres."); assert.strictEqual(r.els["wz-com-inviter"].getAttribute("data-nb"), "1"); assert.ok(/order:7/.test(r.els["wz-com-inviter"].style.cssText), "après les cartes");
  r = jouer([41, 45]); r.window.__wzAllerCommune({ lat: 44, lng: 5, label: "Épernay", km: 15 }); await dodo(5);
  assert.strictEqual(r.els["wz-com-msg"].textContent, "Aucune sortie à moins de 15 km d'Épernay. Plus loin, jusqu'à 50 km : 2 sorties, la plus proche, à 41 km."); assert.deepStrictEqual(r.dessins.map((d) => d[1]), [true, false]);
  r = jouer([]); r.window.__wzAllerCommune({ lat: 44, lng: 5, label: "Saül", km: 15 }); await dodo(5);
  assert.strictEqual(r.els["wz-com-msg"].textContent, "Aucune sortie à Saül pour l'instant, ni à moins de 50 km."); assert.strictEqual(r.els["wz-com-inviter"].parentNode, r.els["wz-com-msg"], "sans aucune sortie : sous la phrase");
  r = jouer([1], { lat: 44, lng: 5, label: "Die", km: 15 }); assert.deepStrictEqual(r.state.userPos, { lat: 44, lng: 5 }, "au retour, la commune est posée avant le premier dessin"); assert.ok(r.window.__wzLocal.attend);
  const f = lire("fast-open.js"); assert.ok(/o\.com = \{ lat: L\.lat/.test(f) && /__wzAllerCommune\(com\)/.test(f));
  assert.ok(/lastOpen\.com; backCity = ""/.test(lire("data-loader.js")), "les sorties de Paris ne sont pas demandées pour rien");
  console.log("communes retenues : bon");
})().catch((e) => { console.error(e); process.exit(1); });
