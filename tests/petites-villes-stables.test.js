// « À ne pas manquer » dans les petites villes (contrôle du 31/12/2026, toutes les villes une par une) : la rangée reprend les cartes de la liste
// quand la sélection en trouve moins de deux. Elle échangeait deux cartes (Épernay), montrait des dates lointaines puis celles du jour (Gap),
// venait et repartait (Digne, Tarbes) et mettait en avant un bal complet (Lons). Lancer : node tests/petites-villes-stables.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const s = lire("nouveau/nouveau.js"), a = s.indexOf("  function digne(e) {"), b = s.indexOf("  function poser(p, html, quand) {"); assert.ok(a > 0 && b > a);

function essai(o) {
  const poses = [], minuteurs = [], mq = { hidden: false, cartes: o.dejaMontre ? 2 : 0 };
  const carte = (id) => ({ dataset: { id, src: "x", ev: id }, id });
  const liste = o.liste.map(carte), evs = {}; Object.keys(o.sorties).forEach((id) => { evs[id] = Object.assign({ id, date: "2026-12-31", photo: "https://x/" + id }, o.sorties[id]); });
  const $ = (q, c) => q === "#event-list .event-card" ? liste[0] : q === ".nv-min[data-ev]" ? (mq.cartes ? {} : null) : q === ".wz-amb-tag" ? (o.mention || []).includes(c.id) && o.mentionPosee ? {} : null
    : q === ".thumb img" ? { getAttribute: () => "https://x/" + c.id } : q === ".info" ? { textContent: "" } : null;
  const w = Object.assign({ __wzSortiesLa: true, __wzDataLoading: false, __wzMentionnee: (u) => (o.mention || []).some((i) => u.endsWith("/" + i)) }, o.fenetre);
  w.WzSelection = { note: (e) => e.complet ? null : 1, passee: () => false, choisir: (l) => l }; if (o.bientot) w.__wzIsoDay = (n) => new Date(Date.UTC(2026, 11, 31 + n)).toISOString().slice(0, 10); const montrees = { k: "vue", ids: o.montrees || [] };
  const strip = new Function("window", "WzSelection", "$", "$$", "S", "tete", "retenir", "mini", "best", "enRoute", "VIDES", "poser", "allEvents", "baseVisibleEvents", "query", "matchesPeriod", "bad", "vary", "mq", "montrees", "memeVue", "opened", "evOf", "esc", "sync", "setTimeout",
    s.match(/function charge\(\).*/)[0] + "\n" + s.slice(a, b) + "return strip;")(w, w.WzSelection, $, () => liste, () => ({ city: "v" }), () => null, (p, l) => { montrees.ids = l.map((e) => e.id); return l; }, (e) => `data-ev="${e.id}"`, () => null, () => !!o.enRoute, "VIDES", (p, h) => { poses.push(h === "VIDES" ? h : (h.match(/data-ev="([^"]+)/g) || []).map((x) => x.slice(9)).join("")); },
    () => Object.values(evs), () => Object.values(evs), () => "", () => true, {}, (l) => l, mq, montrees, () => "vue", !!o.choisi, (id) => evs[id], String, () => {}, (f, t) => minuteurs.push(t));
  strip(o.periode === undefined ? "wz-tonight" : o.periode); return { pose: poses.join(), cachee: mq.hidden, attend: minuteurs.length > 0 };
}
assert.strictEqual(essai({ liste: ["A", "B"], sorties: { A: {}, B: {} } }).pose, "AB");
assert.strictEqual(essai({ liste: ["A", "B"], sorties: { A: {}, B: {} }, montrees: ["B", "A"] }).pose, "BA", "l'ordre déjà montré est gardé");
assert.strictEqual(essai({ liste: ["A", "B", "C"], sorties: { A: { complet: 1 }, B: {}, C: {} } }).pose, "BC", "jamais une sortie complète");
assert.strictEqual(essai({ liste: ["A", "B"], sorties: { A: {}, B: {} }, enRoute: true, fenetre: { __wzSortiesLa: false } }).pose, "VIDES", "à l'ouverture : cases vides, pas de cartes provisoires");
assert.strictEqual(essai({ liste: ["A", "B"], sorties: { A: {}, B: {} }, fenetre: { __wzSortiesLa: false, __wzDataLoading: true }, periode: "" }).pose, "VIDES", "moment pas encore choisi");
assert.strictEqual(essai({ liste: ["A", "B"], sorties: { A: {}, B: {} }, enRoute: true, fenetre: { __wzPremieres: "paris" } }).pose, "AB", "Paris : les premières sorties comptent");
assert.strictEqual(essai({ liste: ["C", "A"], sorties: { A: {}, B: {}, C: {} }, montrees: ["A", "B"] }).pose, "ABC", "une carte montrée reste, même absente de la liste refaite");
assert.strictEqual(essai({ liste: ["C", "A"], sorties: { A: {}, B: { complet: 1 }, C: {} }, montrees: ["A", "B"] }).pose, "AC", "mais pas si sa sortie est complète");
let r = essai({ liste: ["A", "B"], sorties: { A: {}, B: {} }, mention: ["A", "B"] }); assert.ok(r.cachee && !r.pose, "image d'ambiance : écartée avant même que la mention soit posée");
r = essai({ liste: ["A"], sorties: { A: {}, B: {} } }); assert.ok(!r.cachee && r.attend, "liste pas encore redessinée : on attend un instant");
r = essai({ liste: ["A"], sorties: { A: {} } }); assert.ok(r.cachee && !r.attend, "rien à montrer : la rangée part tout de suite");
r = essai({ liste: ["A"], sorties: { A: {}, B: {} }, dejaMontre: true }); assert.ok(r.cachee, "filtre choisi par le visiteur : pas d'anciennes cartes");
r = essai({ liste: ["A"], sorties: { A: {}, B: { date: "2027-01-20" }, C: { date: "2027-03-01" }, D: { complet: 1 } }, dejaMontre: true, bientot: true });
assert.ok(!r.cachee && r.pose === "AB", "rien d'assez beau pour ce moment : les sorties des 30 jours à venir, au lieu d'une rangée qui se replie");
r = essai({ liste: ["A"], sorties: { A: {}, B: {} }, dejaMontre: true, bientot: true, periode: "2027-02-14" }); assert.ok(r.cachee, "un jour précis est choisi : jamais d'autres dates");
assert.ok(/window\.__wzMentionnee = function/.test(lire("photo-verifiee.js")));
console.log("petites-villes-stables : tout est bon");
