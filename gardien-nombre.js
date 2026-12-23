// Whazup — gardien du nombre de sorties. Lancé chaque jour par .github/workflows/alerte-robots.yml.
// alerte-robots.js dit si un robot tourne ; celui-ci dit s'il OUBLIE des sorties (demande d'Eric, 22/12/2026).
// Quatre contrôles, en lecture seule (aucune donnée n'est modifiée) :
//  1) à la source : les sorties OpenAgenda ouvertes tel jour près de nos villes sont-elles vraiment sur le site ce jour-là ?
//  2) robots : une recherche a-t-elle été incomplète (plafond, erreur) ? (lu dans leurs rapports)
//  3) trou dans le calendrier : une source très fournie cette semaine et presque vide la suivante dans une ville (plafond caché)
//  4) chute : une ville ou une source a-t-elle beaucoup moins de sorties qu'il y a une semaine ?
// Un problème = une issue GitHub (donc un e-mail), une seule à la fois, fermée toute seule quand tout redevient normal.
// Essai sans rien ouvrir :  DRY_RUN=true node gardien-nombre.js
"use strict";
const fs = require("fs"), path = require("path");
const REC = require("./recurrence.js");
const { voisins, lireSeances, PAS_UNE_SORTIE, MAX_DUREE } = require("./openagenda-en-cours.js");
const TITRE = "⚠️ Nombre de sorties : un oubli possible", LABEL = "alerte-robot";
const MIN_COUVERTURE = 0.9;   // part des sorties de la source retrouvées sur le site
const KM = 40, PAGES = 4;     // échantillon : 4 × 100 fiches par jour contrôlé
const ODS = "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda/records";
const SOURCES = ["ticketmaster-events.json", "openagenda-events.json", "shotgun-events.json", "paris-events.json", "datatourisme-events.json"];
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jour = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const fr = (d) => d.split("-").reverse().slice(0, 2).join("/");
function km(a, b, c, d) { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); }

function villes(src) {
  const a = src.indexOf("const CITIES = {"), re = /^\s*(\w+):\s*\{\s*name:\s*"([^"]+)",\s*lat:\s*(-?[\d.]+),\s*lng:\s*(-?[\d.]+)/gm, out = []; let m;
  const bloc = src.slice(a, src.indexOf("\n};", a)); while ((m = re.exec(bloc))) out.push({ key: m[1], name: m[2], lat: +m[3], lng: +m[4] });
  return out;
}
function site(dossier) {
  const d = path.join(dossier, "data", "events"), out = [];
  for (const f of fs.readdirSync(d)) if (f.endsWith(".json") && !f.endsWith(".soon.json")) out.push(...JSON.parse(fs.readFileSync(path.join(d, f), "utf8")));
  return out;
}

// 1) parmi des fiches de la source, celles qui devraient être sur le site ce jour-là et n'y sont pas
function couverture(fiches, items, cities, d, ecartees) {
  const parUid = new Map(), cherche = voisins(fold, items, () => null);
  for (const e of items) for (const id of [e.id].concat(e.anciensIds || [])) { const m = /^oa-(\w+)-\d{4}-\d{2}-\d{2}/.exec(String(id)); if (m) { if (!parUid.has(m[1])) parUid.set(m[1], []); parUid.get(m[1]).push(e); } }
  let attendues = 0; const absentes = [];
  for (const r of fiches) {
    const c = r.location_coordinates || {}, lat = +c.lat, lng = +c.lon, t = String(r.title_fr || "").replace(/\s+/g, " ").trim();
    if (!t || !lat || !lng || !lireSeances(r).some((s) => s && s.begin && jour(s.begin) === d)) continue;
    if ((Date.parse(r.lastdate_end) - Date.parse(r.firstdate_begin)) / 86400000 > MAX_DUREE || PAS_UNE_SORTIE.test(fold(t).replace(/['’]/g, " "))) continue;
    if (ecartees && ecartees(t, r)) continue;                         // écartée exprès par le robot (réunions, emploi…)
    if (!cities.some((v) => km(v.lat, v.lng, lat, lng) <= KM)) continue;
    attendues++;
    const memes = (parUid.get(String(r.uid)) || []).concat(cherche({ title: t, lat, lng, place: r.location_name || "" }));
    if (!memes.some((e) => REC.isOpenOn(e, d))) absentes.push(t + " — " + (r.location_city || "?"));
  }
  return { jour: d, attendues, absentes, taux: attendues ? 1 - absentes.length / attendues : 1 };
}

// 3) semaine par semaine, une source dans une ville : plein puis presque rien = plafond caché
function trous(items, cities, auj) {
  const out = [];
  for (const v of cities) {
    const s = [0, 0, 0]; // 4 prochains jours, 4 suivants, 4 suivants
    for (const e of items) if (km(v.lat, v.lng, +e.lat, +e.lng) <= KM) for (let i = 0; i < 12; i++) if (REC.isOpenOn(e, REC.addDays(auj, i))) s[Math.floor(i / 4)]++;
    if (s[0] >= 150 && s[1] < s[0] * 0.2 && s[2] < s[0] * 0.2) out.push({ ville: v.name, s });
  }
  return out;
}

// 4) avant / maintenant : { cle: nombre }
function chutes(avant, apres, min, part) {
  return Object.keys(avant).filter((k) => avant[k] >= min && (apres[k] || 0) < avant[k] * part).map((k) => ({ cle: k, avant: avant[k], apres: apres[k] || 0 }));
}
// phrases des rapports qui disent « je n'ai pas tout lu »
function incomplet(txt) {
  const t = String(txt || ""), out = [], m = /recherches incomplètes : (\d+) (.*)/.exec(t);
  if (m && +m[1]) out.push(m[1] + " recherche(s) incomplète(s) " + m[2]);
  const l = /temps limite atteint au jour (\d+)/.exec(t); if (l) out.push("temps limite atteint au jour " + l[1] + " sur 60 : la suite n'est pas lue");
  for (const x of t.matchAll(/(Sorties locales|Sorties en cours) — .*?(?:pages en erreur|erreurs) : (\d+)/g)) if (+x[2] > 2) out.push(x[1] + " : " + x[2] + " pages en erreur");
  if (/ancien fichier conservé/.test(t)) out.push("résultat refusé par le robot, ancien fichier conservé");
  return out.join(" ; ");
}

async function source(where, sleepMs) {
  const page = async (offset) => {
    for (let k = 0; k < 3; k++) {
      try { const r = await fetch(ODS + "?" + new URLSearchParams({ where, limit: "100", offset: String(offset), order_by: "uid" }), { headers: { "User-Agent": "whazup-sync/1.0 (+https://whazup.fr)" }, signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) {}
      await sleep(sleepMs || 1500);
    }
    return null;
  };
  const a = await page(0); if (!a) return null;
  const pas = Math.max(100, Math.floor((a.total_count || 0) / PAGES / 100) * 100), out = [...(a.results || [])]; // pages réparties, pas seulement les premières
  for (let i = 1; i < PAGES && i * pas < Math.min(a.total_count, 9900); i++) { const j = await page(i * pas); if (j) out.push(...(j.results || [])); }
  return out;
}

async function controler(o) {
  const { dossier, now, log } = o, auj = jour(now), pb = [], cities = villes(fs.readFileSync(path.join(dossier, "app.js"), "utf8")), items = site(dossier);
  // à la source : dans 2 jours, le samedi suivant et dans 3 semaines
  const sam = REC.addDays(auj, ((6 - REC.dow(auj) + 7) % 7) || 7), jours = [...new Set([REC.addDays(auj, 2), sam, REC.addDays(sam, 21)])];
  let lus = 0;
  for (const d of o.source === false ? [] : jours) {
    const f = await source("firstdate_begin < date'" + REC.addDays(d, 1) + "' AND lastdate_end >= date'" + d + "'"); if (!f) continue; lus++;
    const c = couverture(f, items, cities, d, o.ecartees);
    log("Source " + d + " : " + c.attendues + " attendues, " + c.absentes.length + " absentes (" + Math.round(c.taux * 100) + " % présentes)" + (c.absentes.length ? " — ex. " + c.absentes.slice(0, 6).join(" ; ") : ""));
    if (c.attendues >= 40 && c.taux < MIN_COUVERTURE) pb.push("**Sorties absentes le " + fr(d) + "** : sur " + c.attendues + " sorties contrôlées à la source, " + c.absentes.length + " ne sont pas sur le site. Exemples : " + c.absentes.slice(0, 5).join(" ; "));
  }
  if (!lus && o.source !== false) log("Source injoignable : contrôle à la source non fait aujourd'hui");
  for (const f of ["ticketmaster-report.txt", "openagenda-events-report.txt", "shotgun-report.txt", "paris-events-report.txt"]) { let t = ""; try { t = fs.readFileSync(path.join(dossier, f), "utf8"); } catch (e) {} const x = incomplet(t); if (x) pb.push("**Robot qui n'a pas tout lu** (" + f + ") : " + x); }
  // 5) tout ce qui est dans les données est-il vraiment montré à l'écran ? (vrais fichiers d'affichage, controle-affichage.js)
  if (o.affichage !== false) try {
    const r = require("./controle-affichage.js").tout(dossier, auj);
    log("Affichage : " + r.controles + " contrôles, " + r.problemes.length + " problème(s)");
    if (r.problemes.length) pb.push("**Sorties présentes dans les données mais mal affichées** : " + r.problemes.slice(0, 5).map((x) => x.ville + " (" + x.periode + ", " + x.heure + ") : " + x.manque + " manquante(s), " + x.trop + " en trop, " + x.apresLieux + " cachée(s) derrière les lieux, " + x.annonce + " annoncées pour " + x.liste + " montrées" + (x.ex.length ? ", ex. " + x.ex.join(" ; ") : "")).join(" — "));
    else if (!r.controles) pb.push("**Contrôle de l'affichage impossible** : aucune ville lue");
  } catch (e) { pb.push("**Contrôle de l'affichage impossible** : " + e.message); }
  const total = {}, parVille = {};
  for (const f of SOURCES) {
    let l = []; try { l = JSON.parse(fs.readFileSync(path.join(dossier, f), "utf8")); } catch (e) {}
    if (!Array.isArray(l)) l = l.events || []; total[f] = l.length;
    const parPoint = trous(l, f.startsWith("paris") ? cities.filter((c) => c.key === "paris") : cities, auj);
    if (parPoint.length) pb.push("**Trou dans le calendrier** (" + f + ") : " + parPoint.slice(0, 5).map((x) => x.ville + " " + x.s.join(" → ") + " sorties par tranche de 4 jours").join(" ; "));
  }
  for (const e of items) parVille[e.city] = (parVille[e.city] || 0) + 1;
  log("Fiches par source : " + JSON.stringify(total) + " — total sur le site : " + items.length);
  if (o.avant) { // il y a une semaine
    for (const c of chutes(o.avant.villes || {}, parVille, 60, 0.5)) pb.push("**Ville en forte baisse** : " + c.cle + " " + c.avant + " → " + c.apres + " sorties en une semaine");
    const s = Object.values(o.avant.villes || {}).reduce((a, b) => a + b, 0); if (s && items.length < s * 0.85) pb.push("**Toute la France en baisse** : " + s + " → " + items.length + " sorties en une semaine");
  }
  return pb;
}

async function main() {
  const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPOSITORY, dry = String(process.env.DRY_RUN) === "true", log = (s) => console.log(s);
  const api = async (method, p, body, brut) => {
    const res = await fetch("https://api.github.com/repos/" + repo + p, { method, headers: { Authorization: "Bearer " + token, Accept: brut ? "application/vnd.github.raw+json" : "application/vnd.github+json", "User-Agent": "whazup-alerte", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if (!res.ok) throw new Error(method + " " + p + " : HTTP " + res.status); return res.json();
  };
  let avant = null;
  if (token && repo) try {
    const c = await api("GET", "/commits?path=data/index.json&per_page=1&until=" + new Date(Date.now() - 7 * 86400000).toISOString());
    if (c[0]) avant = { villes: (await api("GET", "/contents/data/index.json?ref=" + c[0].sha, null, true)).events };
  } catch (e) { log("Comparaison avec la semaine dernière impossible : " + e.message); }
  const { classifyAll } = require("./openagenda-sync.js");
  const ecartees = (t, r) => !classifyAll(t, Array.isArray(r.keywords_fr) ? r.keywords_fr : String(r.keywords_fr || "").split(/[,;|]/));
  const pb = await controler({ dossier: ".", now: Date.now(), log, avant, ecartees });
  log(pb.length ? "PROBLÈMES :\n- " + pb.join("\n- ") : "Tout est normal : aucun oubli détecté.");
  if (dry || !token) return;
  const deja = (await api("GET", "/issues?state=open&labels=" + LABEL + "&per_page=100")).find((i) => i.title === TITRE);
  const corps = "Le contrôle quotidien du nombre de sorties a trouvé :\n\n- " + pb.join("\n- ") + "\n\nQue faire : ouvrir Claude et lui dire « regarde l'alerte sur le nombre de sorties ».\nCette alerte se fermera toute seule quand tout sera redevenu normal.\n\n_Ouverte automatiquement par gardien-nombre.js._";
  if (pb.length && !deja) await api("POST", "/issues", { title: TITRE, body: corps, labels: [LABEL] });
  else if (pb.length) await api("PATCH", "/issues/" + deja.number, { body: corps });
  else if (deja) { await api("POST", "/issues/" + deja.number + "/comments", { body: "Revenu à la normale.\n\n_Fermée automatiquement par gardien-nombre.js._" }); await api("PATCH", "/issues/" + deja.number, { state: "closed", state_reason: "completed" }); }
}
module.exports = { controler, couverture, trous, chutes, incomplet, villes, TITRE };
if (require.main === module) main().catch((e) => { console.error("Erreur :", e.message); process.exitCode = 1; });
