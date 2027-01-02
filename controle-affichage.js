// controle-affichage.js — « tout ce qui est dans les données est-il vraiment montré à l'écran ? » (22/12/2026)
// Fait tourner les vrais fichiers d'affichage du site (filtres, tri, dates) sur les vraies sorties, à plusieurs heures de la
// journée, et compare avec un calcul indépendant. Lecture seule, aucun accès réseau.
//   node controle-affichage.js            → les plus grandes villes et quelques moyennes, date du jour
// Utilisé par gardien-nombre.js (chaque jour) et tests/affichage.test.js.
"use strict";
process.env.TZ = "Europe/Paris";
const fs = require("fs"), path = require("path"), vm = require("vm");
const R = require("./recurrence.js");
const FICHIERS = ["recurrence.js", "soiree-order.js", "multi-day-dates.js", "jours-marche.js", "market-days.js"];

function site(dossier, sorties, quand) {
  const D = Date, t0 = D.parse(quand);
  class Faux extends D { constructor(...a) { if (a.length) super(...a); else super(t0); } static now() { return t0; } }
  const rien = () => {}, bidon = () => ({ style: {}, dataset: {}, classList: { add: rien, remove: rien, toggle: rien, contains: () => false }, appendChild: rien, querySelectorAll: () => [], querySelector: () => null, addEventListener: rien, insertBefore: rien, setAttribute: rien });
  const w = { console: { log: rien, warn: rien, error: rien }, Date: Faux, Intl, setTimeout: (f, ms) => { if (ms === 800) f(); }, clearTimeout: rien, setInterval: rien,
    MutationObserver: class { observe() {} disconnect() {} }, localStorage: { getItem: () => null, setItem: rien },
    document: Object.assign(bidon(), { readyState: "complete", head: bidon(), body: bidon(), createElement: bidon, getElementById: bidon }),
    CATEGORIES: ["Musique", "Soirée", "Expo", "Bons plans"], CATEGORY_COLORS: {}, CATEGORY_ICONS: {}, CATEGORY_LABELS: {}, renderDiscover: rien,
    state: { selectedPeriod: null, selectedCategories: new Set(), city: "x" }, __S: sorties };
  w.window = w; vm.createContext(w);
  // les deux filtres de dates du site, lus dans les vrais fichiers
  const app = fs.readFileSync(path.join(dossier, "app.js"), "utf8"), v2 = fs.readFileSync(path.join(dossier, "home-v2.js"), "utf8");
  const pris = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("introuvable : " + a); return src.slice(i, j); };
  vm.runInContext("function allEvents(){return __S}\nfunction parisIsoDate(n){return window.WzRecurrence.addDays(window.__wzIsoDay(0),n)}\n" + pris(app, "function matchesPeriod(", "function baseVisibleEvents("), w);
  const wv = fs.readFileSync(path.join(dossier, "week-view.js"), "utf8");
  vm.runInContext("var __matchesPeriodBase = matchesPeriod;\n" + pris(wv, "matchesPeriod = function (ev, period) {", "function renderWeekStrip("), w);
  for (const f of FICHIERS) vm.runInContext(fs.readFileSync(path.join(dossier, f), "utf8"), w, { filename: f });
  vm.runInContext("(function(){var isoPlus=function(n){return window.__wzIsoDay(n)},dow=function(i){return window.WzRecurrence.dow(i)};\n" +
    pris(v2, "  window.__wzWeekend =", "  // ---- nouveaux filtres") + pris(v2, "  var R = window.WzRecurrence;", "  var CHIPS =") + "})();", w);
  return w;
}

const mn = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
// calcul indépendant : la sortie peut-elle encore être vue ce jour-là ?
function encoreLe(e, jour, auj, now) {
  if (!R.isOpenOn(e, jour)) return false; if (jour !== auj) return true;
  const h = e.horaires || {}, d = mn(e.time && e.time !== "00:00" ? e.time : h.debut), f = mn(h.fin);
  if (d === null) return true; if (f !== null && f !== d) return f < d || f > now; return d >= now - 120;
}
// source qui se contredit : période pas finie, mais plus aucun jour d'ouverture d'ici la fin (« samedi et dimanche » jusqu'au
// jeudi 24). La fiche reste datée du jour, avec ses jours d'ouverture affichés : ce n'est pas un oubli d'affichage.
const contredit = (e, auj) => e.date === auj && !!e.dateFin && Array.isArray(e.jours) && !R.nextOpening(e, auj);
function controle(dossier, sorties, quand) {
  const w = site(dossier, sorties.filter((e) => e.date).map((e) => Object.assign({}, e)), quand), auj = w.__wzIsoDay(0), [hh, mm] = quand.slice(11, 16).split(":"), now = +hh * 60 + +mm;
  // un lieu ouvert toute l'année : il ne doit jamais passer devant une vraie sortie
  const LIEU = { id: "lieu", isPlace: true, title: "Musée", category: "Expo", distance: 0 };
  const S = vm.runInContext("allEvents()", w).filter((e) => e.date >= auj), out = [];
  const garde = vm.runInContext("matchesPeriod", w);
  const lots = { today: [auj], tomorrow: [R.addDays(auj, 1)], "wz-weekend": w.__wzWeekend(), toutes: null };
  for (const n of [4, 11, 18, 25]) lots[R.addDays(auj, n)] = [R.addDays(auj, n)];
  for (const p of Object.keys(lots)) {
    const J = lots[p], per = p === "toutes" ? null : p; w.state.selectedPeriod = per;
    // jour de marché inconnu (« jour à vérifier ») : volontairement absent des dates précises
    const att = S.filter((e) => J ? J.some((j) => encoreLe(e, j, auj, now)) && !(e.__wzDayUnknown && p !== "today") : e.date > auj || encoreLe(e, auj, auj, now) || R.nextOpening(e, R.addDays(auj, 1)));
    const L = (w.__wzSortiesAvant || ((l) => l))(w.__wzReorder(S.filter((e) => garde(e, per)).concat([LIEU]))), rangLieu = L.findIndex((e) => e.isPlace), caches = L.slice(rangLieu + 1).length;
    L.splice(rangLieu, 1);
    const vu = new Set(L.map((e) => e.id)), ok = new Set(att.map((e) => e.id));
    // deux fiches identiques (titre, lieu, jour, heure) : une seule carte, voulu
    const cle = (e) => [e.title, e.place, e.time].join("|").toLowerCase().replace(/[^a-z0-9|]/g, ""), cles = new Set(L.map(cle));
    out.push({ periode: p, attendu: att.length, liste: L.length, annonce: w.__wzCompte ? w.__wzCompte(S, per) : L.length, apresLieux: caches, manque: att.filter((e) => !vu.has(e.id) && !cles.has(cle(e))), trop: L.filter((e) => !ok.has(e.id) && !e.__wzDayUnknown && !contredit(e, auj)) });
  }
  return out;
}
const VILLES = ["paris", "lyon", "marseille", "toulouse", "nantes", "angers", "lemans", "blois"], HEURES = ["09:00", "14:30", "20:30"];
function tout(dossier, jour, villes) {
  const pb = []; let n = 0;
  for (const v of villes || VILLES) {
    let l; try { l = JSON.parse(fs.readFileSync(path.join(dossier, "data/events", v + ".json"), "utf8")); } catch (e) { continue; }
    for (const h of v === "paris" ? HEURES.slice(1, 2) : HEURES) for (const r of controle(dossier, l, jour + "T" + h + ":00")) {
      n++; if (r.manque.length || r.trop.length || r.apresLieux || Math.abs(r.annonce - r.liste) > Math.max(2, r.liste * 0.02)) pb.push(Object.assign({ ville: v, heure: h }, r, { manque: r.manque.length, trop: r.trop.length, ex: r.manque.concat(r.trop).slice(0, 3).map((e) => e.title) }));
    }
  }
  return { controles: n, problemes: pb };
}
module.exports = { controle, tout, site };
if (require.main === module) { const r = tout(__dirname, process.argv[2] || R.parisToday(0)); console.log("Affichage :", r.controles, "contrôles —", r.problemes.length, "problème(s)"); for (const p of r.problemes.slice(0, 15)) console.log(JSON.stringify(p)); }
