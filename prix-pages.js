// prix-pages.js — le prix que l'organisateur écrit sur la page de sa sortie (déc. 2026).
// Beaucoup de fiches n'ont pas de prix, mais un lien vers le site de l'organisateur. Ces pages contiennent souvent une fiche
// lisible par les moteurs de recherche (JSON-LD « Event » avec « offers ») : on lit celle-là, et rien d'autre.
// Jamais de prix deviné : il faut le même titre, une date qui correspond et un montant en euros. « Gratuit » seulement si la page
// l'écrit aussi en toutes lettres, car certains sites mettent 0 quand ils n'ont pas rempli le prix.
// Politesse : mêmes règles que og-photos.js (robots.txt, une demande par seconde et par site, jamais les billetteries ni les réseaux).
// Robot : node prix-pages.js (écrit prix-pages.json). split-data.js appelle ensuite appliquer().
// Pour annuler : retirer la ligne « prix-pages.js » de split-data.js et l'étape du robot « Photos des organisateurs ».
"use strict";
const fs = require("fs"), path = require("path");
const { sansPrix } = require("./prix.js");
const CACHE = "prix-pages.json", DUREE = 6 * 60 * 1000, MAX_PAGES = 1500, RELIRE = 10, OUBLIER = 45;   // relire : jours
const jour = (n) => new Date(Date.now() + (n || 0) * 864e5).toISOString().slice(0, 10);
const MOTS_VIDES = new Set("les des une aux pour par dans sur avec the and visite spectacle concert exposition expo atelier".split(" "));
const plat = (s) => String(s || "").replace(/&#0?39;|&rsquo;|&#8217;/g, "'").replace(/&[a-z]+;|&#\d+;/gi, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const mots = (s) => new Set(plat(s).split(" ").filter((m) => m.length > 2 && !MOTS_VIDES.has(m)));

// même titre, ou tous les mots importants du plus court dans l'autre (2 au moins)
function memeTitre(a, b) {
  if (plat(a) && plat(a) === plat(b)) return true;
  const x = mots(a), y = mots(b), [p, g] = x.size <= y.size ? [x, y] : [y, x];
  return p.size >= 2 && p.size * 2 >= g.size && [...p].every((m) => g.has(m));
}

const liste = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
const nombre = (x) => { const t = String(x == null ? "" : x).trim().replace(/\s/g, "").replace(/€|EUR$/i, "").replace(",", "."); return /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN; };
const euros = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",")) + " €";

// prix d'une sortie JSON-LD, ou "" au moindre doute
function prixOffres(ev, pageDitGratuit) {
  const vals = [];
  for (const o of liste(ev.offers)) {
    if (!o || typeof o !== "object") return "";
    const specs = liste(o.priceSpecification), tout = o.price == null && o.lowPrice == null && specs.length ? specs : [o];
    for (const q of tout) {
      const v = nombre(q.lowPrice != null ? q.lowPrice : q.price); if (isNaN(v)) continue;
      const devise = q.priceCurrency || o.priceCurrency || (/€/.test(String(q.price)) ? "EUR" : "");
      if (!/^(EUR|€)$/i.test(devise) || v > 500) return "";
      vals.push(v); if (q.highPrice != null && nombre(q.highPrice) !== v) vals.push(nombre(q.highPrice));
    }
  }
  const payants = vals.filter((v) => v > 0);
  if (payants.length) { const min = Math.min(...payants); return (vals.every((v) => v === min) ? "" : "Dès ") + euros(min); }
  const libre = vals.length || ev.isAccessibleForFree === true || /^true$/i.test(String(ev.isAccessibleForFree));
  return libre && pageDitGratuit ? "Gratuit" : "";
}

// sorties avec prix écrites dans la page : [{ n: titre, d: début, f: fin, p: prix }]
function lirePage(html) {
  const out = [], visible = plat(html.replace(/<(script|style|nav|footer|header)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " "));
  const gratuit = /\b(gratuite?s?|entree libre|acces libre)\b/.test(visible) && !/\b(gratuite?s? (pour les|jusqu|avant|des|moins)|payante?s?)\b/.test(visible);
  const voir = (x, prof) => {
    if (!x || typeof x !== "object" || prof > 6) return;
    if (Array.isArray(x)) { x.forEach((y) => voir(y, prof + 1)); return; }
    if (liste(x["@type"]).some((t) => /Event$|^(Festival|ExhibitionEvent)$/.test(String(t).replace(/^.*[/:#]/, ""))) && x.name) {
      const p = prixOffres(x, gratuit), d = String(x.startDate || "").slice(0, 10), f = String(x.endDate || "").slice(0, 10);
      if (p && /^\d{4}-\d\d-\d\d$/.test(d)) out.push({ n: String(x.name).slice(0, 160), d, f: /^\d{4}-\d\d-\d\d$/.test(f) ? f : d, p });
    }
    for (const k of ["@graph", "mainEntity", "itemListElement", "item", "subEvent", "event", "events"]) if (x[k]) voir(x[k], prof + 1);
  };
  for (const m of html.matchAll(/<script[^>]+type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { voir(JSON.parse(m[1].replace(/^\s*<!--|-->\s*$/g, "").replace(/[\u0000-\u001f]+/g, " ")), 0); } catch (e) { /* fiche illisible : ignorée */ }
  }
  return out;
}

// le prix d'une fiche, si une sortie de la page a le même titre et couvre sa date ; deux prix différents : on ne choisit pas
function prixPour(ev, lus) {
  const debut = ev.date, fin = ev.dateFin || ev.dateEnd || ev.date;
  const l = (lus || []).filter((x) => memeTitre(ev.title, x.n) && x.d <= fin && x.f >= debut);
  return l.length && new Set(l.map((x) => x.p)).size === 1 ? l[0].p : "";
}

function appliquer(items, cache) {
  let n = 0; const limite = jour(-OUBLIER);
  for (const ev of items) {
    if (ev.isPlace || !sansPrix(ev.price) || !ev.link) continue;
    const c = cache && cache[ev.link]; if (!c || !c.l || c.t < limite) continue;
    const p = prixPour(ev, c.l); if (!p) continue;
    ev.price = p; ev.priceSource = new URL(ev.link).hostname.replace(/^www\./, ""); n++;
  }
  return n;
}
function charger() { try { const c = JSON.parse(fs.readFileSync(CACHE, "utf8")); return c && typeof c === "object" ? c : {}; } catch (e) { return {}; } }

async function robot() {
  const { lireHtml, SKIP_HOST, host } = require("./og-photos.js");
  const cache = charger(), debut = Date.now(), limite = jour(-RELIRE), vieux = jour(-OUBLIER), liens = new Map();
  for (const [k, v] of Object.entries(cache)) if (!v || !v.t || v.t < vieux) delete cache[k];
  for (const f of fs.readdirSync("data/events")) {
    if (!f.endsWith(".json") || f.endsWith(".soon.json")) continue;
    let d = []; try { d = JSON.parse(fs.readFileSync(path.join("data/events", f), "utf8")); } catch (e) { continue; }
    for (const ev of d) {
      const h = host(ev.link || ""); if (ev.isPlace || !h || SKIP_HOST.test(h) || !(sansPrix(ev.price) || ev.priceSource === h)) continue;
      const u = new URL(ev.link); if (u.pathname === "/" && !u.search) continue;   // page d'accueil d'un site : pas la page de la sortie
      if (cache[ev.link] && cache[ev.link].t > limite) continue;
      if (!liens.has(ev.link) || ev.date < liens.get(ev.link)) liens.set(ev.link, ev.date);
    }
  }
  const files = new Map(); for (const [l] of [...liens].sort((a, b) => a[1].localeCompare(b[1]))) { const h = host(l); if (!files.has(h)) files.set(h, []); files.get(h).push(l); }
  console.log("prix sur les pages des organisateurs :", liens.size, "pages à lire,", files.size, "sites");
  const sites = [...files.values()]; let lues = 0, avec = 0, echecs = 0;
  // un site par ouvrier : jamais deux demandes en même temps au même site
  async function ouvrier() {
    for (let s; (s = sites.shift());) for (const l of s) {
      if (Date.now() - debut > DUREE || lues >= MAX_PAGES) return;
      lues++; const depart = Date.now();
      try { const r = lirePage(await lireHtml(l)); cache[l] = r.length ? { t: jour(), l: r.slice(0, 30) } : { t: jour() }; if (r.length) avec++; }
      catch (e) { echecs++; cache[l] = Object.assign({}, cache[l], { t: jour() }); }
      const reste = 1000 - (Date.now() - depart); if (reste > 0) await new Promise((r) => setTimeout(r, reste));
    }
  }
  await Promise.all(Array.from({ length: 12 }, ouvrier));
  fs.writeFileSync(CACHE, JSON.stringify(cache));
  console.log("prix sur les pages des organisateurs :", lues, "pages lues,", avec, "avec un prix lisible,", echecs, "refus ou échecs");
}
if (require.main === module) robot().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
module.exports = { lirePage, prixPour, appliquer, charger, memeTitre };
