// Découpe les 3 gros fichiers de données (événements, lieux, bars) en un petit fichier par ville :
//   data/events/<ville>.json, data/places/<ville>.json, data/bars/<ville>.json
// plus data/index.json (liste des villes disponibles et date de génération).
// Lancé automatiquement par le robot GitHub (.github/workflows/split-data.yml) après chaque mise à jour des gros fichiers.
const { extraitResa } = require("./jours-marche.js");
const fs = require("fs");
const path = require("path");
const { nameMatches } = require("./photo-match.js");
const { pickFor } = require("./type-photos.js");
const { retoucher, tidyText, tidyPlace, cleanTitle, cleanDescription, decoller } = require("./tidy-text.js");
const { reclassify } = require("./reclass.js");
const PREMIER = require("./premier-paquet.js"); // Paris : les meilleures sorties, demandées en premier
const CARTES = require("./premieres-cartes.js"); // Paris : les cartes « À ne pas manquer ce soir », choisies à l'avance
const COLONNES = require("./colonnes.js"); // petit paquet de Paris rangé en colonnes
const REC = require("./recurrence.js"); // lot 2C : prochain jour d'ouverture des marchés, expos, événements de plusieurs jours

// les lieux passent AVANT les événements : on réutilise leurs photos pour les spectacles et concerts sans affiche
const SOURCES = [
  { kind: "places", file: "datatourisme-places.json" },
  { kind: "bars", file: "osm-bars.json" },
  { kind: "events", file: "datatourisme-events.json" },
];
const crypto = require("crypto"), OUT = "data", SUITE = path.join(OUT, "events-suite"), suites = [];
const index = { generatedAt: new Date().toISOString(), events: {}, places: {}, bars: {}, soon: {}, concerts: {}, vite: {}, loin: {} };

function safe(key) {
  return String(key || "autre").toLowerCase().replace(/[^a-z0-9_-]/g, "_");
}

// centres des villes Whazup (lus dans app.js) : contrôle des coordonnées et ville la plus proche
const CENTERS = {};
try {
  const src = fs.readFileSync("app.js", "utf8"), a = src.indexOf("const CITIES = {"), b = src.indexOf("\n};", a);
  const re = /^\s*(\w+):\s*\{\s*name:\s*"[^"]*",\s*lat:\s*([-\d.]+),\s*lng:\s*([-\d.]+)/gm;
  let m; while ((m = re.exec(src.slice(a, b)))) CENTERS[m[1]] = [+m[2], +m[3]];
} catch (e) { console.log("centres des villes illisibles :", e.message); }
const isMetro = (c) => c[0] >= 41 && c[0] <= 51.5 && c[1] >= -5.5 && c[1] <= 9.8;
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
// ville Whazup la plus proche d'un point : { key, d } (null si aucun centre connu)
function nearestCity(lat, lng) {
  let best = null;
  for (const k in CENTERS) { const d = km(lat, lng, CENTERS[k][0], CENTERS[k][1]); if (!best || d < best.d) best = { key: k, d }; }
  return best;
}

// ---- lot 2C : vraies dates des événements de plusieurs jours ----
// a) marchés de Noël découpés en une carte par jour (fichier noel-opendata.json) : une seule carte, avec ses périodes ;
//    la carte gardée est celle du premier jour, les autres identifiants vont dans « anciensIds » (favoris protégés).
// b) marché de Noël sans date de fin : s'il existe la fiche DATAtourisme du même marché (même ville, titre très
//    proche, à moins de 300 m) avec ses dates, la carte Noël est réunie avec elle (son identifiant va dans « anciensIds »).
// c) tout événement qui a des périodes, une date de fin ou des jours d'ouverture : « date » = prochain jour
//    d'ouverture réel à l'heure de Paris (s'il est passé, on ne touche à rien : l'appli le masque comme avant).
function recurrenceStep(items, fq, todayIso) {
  const out = { merged: 0, groups: 0, absorbed: 0, endFromDt: 0, redated: 0, withRec: 0 };
  const isNoel = (e) => /^onoel-\d{4}-\d{2}-\d{2}-/.test(String(e.id));
  // titre sans « [Marché de Noël] », sans « – Commune » et sans les mots communs à tous les marchés
  const strip = (t) => fq(String(t || "").replace(/^\s*\[[^\]]*\]\s*/, "").replace(/\s+[–-]\s+[^–-]+$/, "")).replace(/\b(marche|marches|village|de|du|des|la|le|les|noel|l|d)\b/g, " ").replace(/\s+/g, " ").trim();
  const toks = (t) => new Set(strip(t).split(" ").filter(Boolean));
  const jac = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const w of a) if (b.has(w)) n++; return n / (a.size + b.size - n); };
  // a) regroupement des cartes jour par jour : même titre, au même point ou à la même adresse
  const groups = new Map(), parent = new Map();
  const find = (x) => { while (parent.get(x) !== x) x = parent.get(x); return x; };
  const unite = (a, b) => { parent.set(find(a), find(b)); };
  const keyA = new Map(), keyB = new Map();
  items.forEach((e, i) => {
    if (!isNoel(e) || !REC.addDays || !/^\d{4}-\d{2}-\d{2}$/.test(String(e.date))) return;
    parent.set(i, i);
    // même titre exact (au même point, ou à la même adresse) : les fins d'identifiant sont tronquées,
    // « Ateliers » et « Atelier de cirque » d'un même village de Noël auraient été confondus
    const a = safe(e.city) + "|" + fq(e.title) + "|" + (+e.lat).toFixed(3) + "|" + (+e.lng).toFixed(3);
    const b = safe(e.city) + "|" + fq(e.title) + "|" + fq(e.place);
    if (keyA.has(a)) unite(i, keyA.get(a)); else keyA.set(a, i);
    if (keyB.has(b)) unite(i, keyB.get(b)); else keyB.set(b, i);
  });
  for (const i of parent.keys()) { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  const drop = new Set(), merged = [];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    g.sort((x, y) => (items[x].date < items[y].date ? -1 : items[x].date > items[y].date ? 1 : String(items[x].id) < String(items[y].id) ? -1 : 1));
    const keep = items[g[0]], dates = [];
    for (const i of g) {
      const e = items[i], r = REC.ranges(e);
      if (r) r.forEach((x) => { for (let d = x[0]; d <= x[1] && dates.length < 400; d = REC.addDays(d, 1)) dates.push(d); });
      else dates.push(e.date);
    }
    const periodes = REC.compress(dates);
    keep.dateDebut = periodes[0][0]; keep.dateFin = keep.dateEnd = periodes[periodes.length - 1][1];
    if (periodes.length > 1) keep.periodes = periodes; else delete keep.periodes;
    for (const i of g.slice(1)) { drop.add(i); rememberOldId(keep, items[i]); }
    out.groups++; out.merged += g.length - 1;
    merged.push({ keep, t: toks(keep.title), days: new Set(dates) });
  }
  // la même sortie venue d'une autre source (souvent DATAtourisme) un des jours du marché réuni : réunie aussi,
  // sinon elle réapparaîtrait en double ce jour-là (avant, elle était fusionnée avec la carte de ce jour)
  if (merged.length) items.forEach((e, i) => {
    if (drop.has(i) || isNoel(e) || !e.date || !isFinite(e.lat)) return;
    for (const m of merged) {
      const k = m.keep;
      if (safe(k.city) !== safe(e.city) || !m.days.has(e.date) || km(+e.lat, +e.lng, +k.lat, +k.lng) > 0.3 || jac(toks(e.title), m.t) < 0.75) continue;
      drop.add(i); rememberOldId(k, e); out.absorbed++; break;
    }
  });
  items = items.filter((_, i) => !drop.has(i));
  // b) date de fin d'un marché de Noël reprise de la fiche DATAtourisme du même marché
  const dtByCity = new Map();
  for (const e of items) if (e.source === "datatourisme" && (e.dateFin || e.periodes) && isFinite(e.lat)) {
    const c = safe(e.city); if (!dtByCity.has(c)) dtByCity.set(c, []); dtByCity.get(c).push({ e, t: toks(e.title) });
  }
  for (const e of items) {
    if (!isNoel(e) || e.dateFin || e.dateEnd || e.periodes || !isFinite(e.lat)) continue;
    const t = toks(e.title); if (!t.size) continue;
    let best = null;
    for (const c of dtByCity.get(safe(e.city)) || []) {
      if (km(+e.lat, +e.lng, +c.e.lat, +c.e.lng) > 0.3) continue;
      const j = jac(t, c.t); if (j >= 0.75 && (!best || j > best.j)) best = { j, d: c.e };
    }
    if (!best) continue;
    // même marché : on garde la fiche DATAtourisme (dates complètes, identifiant stable) et la carte Noël
    // devient un ancien identifiant (favoris protégés) ; son lien sert si la fiche DATAtourisme n'en a pas
    if (!best.d.link && e.link) best.d.link = e.link;
    rememberOldId(best.d, e); e.__drop = true;
    out.endFromDt++;
  }
  if (out.endFromDt) items = items.filter((e) => { if (e.__drop) { delete e.__drop; return false; } return true; });
  // c) prochain jour d'ouverture réel, à l'heure de Paris
  for (const e of items) {
    if (!REC.hasRecurrence(e)) continue;
    out.withRec++;
    const n = REC.nextOpening(e, todayIso);
    if (!n || n === e.date) continue;
    e.date = n; out.redated++;
    if (e.horaires && e.horaires.debut) e.time = e.horaires.debut;
    else if (!/^(paris-opendata|officiel-ville)$/.test(String(e.source))) e.time = ""; // l'heure d'un autre jour n'est pas sûre
  }
  return Object.assign(out, { items });
}

// ---- doublons « très sûrs » (lot 2A) ----
const DUP_PREFIX = /^(exposition|expo|package vip|pack vip|package|vip|concert|spectacle|visite guidee|visite|conference|atelier|soiree|festival|theatre|humour|one man show|cinema|projection|marche de noel|marche)\b\s*/;
const DUP_STOP = new Set("le la les de des du d l un une et a au aux en sur pour par avec the of and in at".split(" "));
const DUP_GENERIC = new Set("marche hebdomadaire hebdo local provencal producteurs nocturne loto braderie vide grenier brocante bourse puces concert spectacle visite messe permanence atelier".split(" "));
// identifiants déjà publiés (fichiers data/events/<ville>.json de la génération précédente, lus avant d'être réécrits)
const PUBLISHED_IDS = new Set();
try {
  for (const f of fs.readdirSync(path.join("data", "events"))) {
    if (!f.endsWith(".json") || f.endsWith(".soon.json")) continue;
    try { for (const e of JSON.parse(fs.readFileSync(path.join("data", "events", f), "utf8"))) if (e && e.id) PUBLISHED_IDS.add(e.id); } catch (e) {}
  }
} catch (e) {}
// protection des favoris : la fiche gardée garde la liste des identifiants des fiches retirées comme doublons
// (« anciensIds »). L'appli s'en sert pour retrouver un favori, un « j'y suis allé » ou un lien partagé
// qui pointe vers une fiche retirée. Aucun identifiant n'est modifié.
function rememberOldId(keep, gone) {
  if (!keep || !gone || gone.id == null || gone.id === keep.id) return;
  if (keep.loin && !gone.loin) delete keep.loin;   // la fiche retirée était dans la liste de la ville : celle qui la remplace y va aussi
  const list = Array.isArray(keep.anciensIds) ? keep.anciensIds.slice() : [];
  for (const x of [String(gone.id)].concat(Array.isArray(gone.anciensIds) ? gone.anciensIds : [])) if (x !== String(keep.id) && list.indexOf(x) < 0) list.push(x);
  if (list.length) keep.anciensIds = list;
}
// une source ajoute une fiche déjà présente (même ville, même titre, même jour) : elle est ignorée. Si elle était déjà
// publiée (un favori peut pointer vers elle), son identifiant va dans « anciensIds » de la fiche présente.
const REP = require("./representations.js"); // spectacles joués plusieurs jours : ne jamais perdre une date
// ajoute les fiches d'une source, sauf celles déjà là : même ville, même titre, même jour (et pas dans une AUTRE salle, voir ailleurs).
// Avant, l'endroit n'était pas regardé : un festival dans trois salles, ou un atelier dans cinq bibliothèques le même jour,
// n'était montré qu'une fois (oubli trouvé le 22/12/2026).
// En double sur un seul jour : les autres jours de la fiche sont gardés (representations.js).
// Fiche ignorée mais déjà publiée (un favori peut pointer vers elle) : son identifiant va dans « anciensIds » de la fiche présente.
// Prudence : une même salle est souvent placée à plusieurs km par une des sources. Deux lieux ne sont dits différents que si
// leurs noms n'ont presque rien en commun, et si l'heure diffère ou si c'est la même source qui annonce les deux.
const MOTS_LIEU = new Set("salle espace centre theatre rue avenue boulevard place quai impasse route allee chemin cours esplanade square cedex france grand grande petit petite saint sainte les des aux sur sous".split(" "));
function memeLieu(a, b) {
  const w = (e) => new Set(String(e.place || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z]+/).filter((x) => x.length > 2 && !MOTS_LIEU.has(x) && !String(e.city).startsWith(x)));
  const A = w(a), B = w(b); if (!A.size || !B.size) return true;
  let n = 0; for (const x of A) if (B.has(x)) n++;
  if (n / Math.min(A.size, B.size) >= 0.34) return true;
  const ha = String(a.time || ""), hb = String(b.time || "");
  return !(a.source === b.source || (ha && hb && ha !== hb));
}
function ajouterSource(items, extra, keyOf) {
  const la = new Map(), pos = (e) => (isFinite(+e.lat) && isFinite(+e.lng) && (+e.lat || +e.lng) ? [+e.lat, +e.lng] : null);
  const range = (e) => { const k = keyOf(e); if (k == null) return; if (!la.has(k)) la.set(k, []); la.get(k).push(e); };
  for (const e of items) range(e);
  let n = 0;
  if (Array.isArray(extra)) for (const e of extra) {
    const p = pos(e), t = (la.get(keyOf(e)) || []).find((x) => { const q = pos(x); return !p || !q || km(p[0], p[1], q[0], q[1]) <= 1 || memeLieu(e, x); });
    if (t) {
      const reste = REP.resteDe(e, t);
      if (reste) { items.push(reste); range(reste); n++; }
      else if (PUBLISHED_IDS.has(String(e.id)) || (Array.isArray(e.anciensIds) && e.anciensIds.some((x) => PUBLISHED_IDS.has(x)))) rememberOldId(t, e);
      continue;
    }
    range(e); items.push(e); n++;
  }
  return n;
}
function dedupeSure(items, fq) {
  const titleToks = (t) => { let x = fq(t); for (let i = 0; i < 2; i++) x = x.replace(DUP_PREFIX, "").trim(); return new Set(x.split(" ").filter((w) => w && !DUP_STOP.has(w))); };
  const placeToks = (p) => new Set(fq(p).split(" ").filter((w) => w.length > 2 && !DUP_STOP.has(w) && !/^\d+$/.test(w)));
  const jac = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const w of a) if (b.has(w)) n++; return n / (a.size + b.size - n); };
  const sub = (a, set) => { if (!a.size) return false; for (const w of a) if (!set.has(w)) return false; return true; };
  const hm = (ev) => String(ev.time || "").slice(0, 5);
  const score = (ev) => {
    const desc = String(ev.description || "");
    return (desc.length >= 40 && !/import[ée] depuis datatourisme/i.test(desc) ? 1 : 0) + (ev.photo && !ev.photoGeneric ? 1 : 0) +
      (ev.link || ev.ticket ? 1 : 0) + (hm(ev) && hm(ev) !== "00:00" ? 1 : 0) + (ev.price && !/^voir sur place$/i.test(String(ev.price).trim()) ? 1 : 0);
  };
  const groups = new Map();
  items.forEach((ev, i) => { const k = safe(ev.city) + "|" + ev.date; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
  const par = new Map(), find = (x) => { while (par.has(x) && par.get(x) !== x) x = par.get(x); return x; };
  const tt = [], pt = [];
  for (const idx of groups.values()) {
    if (idx.length < 2) continue;
    for (const i of idx) { tt[i] = titleToks(items[i].title); pt[i] = placeToks(items[i].place); }
    for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) {
      const i = idx[x], j = idx[y], a = items[i], b = items[j];
      const J = jac(tt[i], tt[j]); if (J < 0.75) continue;
      // un marché de Noël n'est jamais le doublon d'une fiche qui ne parle pas de Noël (marché hebdomadaire au même endroit)
      const na = /\bnoel\b/.test(fq(a.title)), nb = /\bnoel\b/.test(fq(b.title));
      if (na !== nb && /\bmarche de noel\b/.test(fq(na ? a.title : b.title))) continue;
      const ha = hm(a), hb = hm(b);
      if (ha && hb && ha !== hb && ha !== "00:00" && hb !== "00:00") continue;
      if (![a.lat, a.lng, b.lat, b.lng].every((v) => isFinite(+v) && v !== null && v !== "")) continue;
      const P = jac(pt[i], pt[j]); if (P < 0.5) continue;
      const d = km(+a.lat, +a.lng, +b.lat, +b.lng);
      const generic = sub(tt[i], DUP_GENERIC) || sub(tt[j], DUP_GENERIC);
      if (generic ? d > 0.2 : !(d <= 0.3 || (P >= 0.7 && d <= 2))) continue;
      if (!par.has(i)) par.set(i, i); if (!par.has(j)) par.set(j, j);
      par.set(find(i), find(j));
    }
  }
  const clusters = new Map();
  for (const i of par.keys()) { const r = find(i); if (!clusters.has(r)) clusters.set(r, []); clusters.get(r).push(i); }
  const drop = new Set(), removed = [], restes = new Map();
  for (const g of clusters.values()) {
    // à égalité : l'identifiant déjà publié sur le site (il a pu être mis en favori), puis la fiche qui a une heure
    // (souvent DATAtourisme, dont l'identifiant ne change jamais), puis la plus ancienne
    // déjà publiée sous son identifiant, ou sous un ancien (ex. « Que faire à Paris » : identifiant daté avant le lot 2C bis)
    const pub = (i) => (PUBLISHED_IDS.has(items[i].id) || (Array.isArray(items[i].anciensIds) && items[i].anciensIds.some((x) => PUBLISHED_IDS.has(x))) ? 0 : 1);
    const noTime = (i) => (hm(items[i]) && hm(items[i]) !== "00:00" ? 0 : 1);
    g.sort((i, j) => score(items[j]) - score(items[i]) || pub(i) - pub(j) || noTime(i) - noTime(j) || (+items[i].createdAt || 9e15) - (+items[j].createdAt || 9e15) || i - j);
    const keep = items[g[0]];
    for (const i of g.slice(1)) { const reste = REP.resteDe(items[i], keep); if (reste) { restes.set(i, reste); continue; } drop.add(i); removed.push({ kept: keep, gone: items[i] }); rememberOldId(keep, items[i]); }
  }
  if (process.env.WZ_DEDUP_LOG) try {
    const slim = (e) => ({ id: e.id, source: e.source, city: e.city, date: e.date, time: e.time, title: e.title, place: e.place, score: score(e), createdAt: e.createdAt, published: PUBLISHED_IDS.has(e.id) });
    fs.writeFileSync(process.env.WZ_DEDUP_LOG, JSON.stringify(removed.map((r) => ({ kept: slim(r.kept), gone: slim(r.gone) }))));
  } catch (e) {}
  return { items: items.map((e, i) => restes.get(i) || e).filter((_, i) => !drop.has(i)), removed };
}

// sorties loin de nos villes : un fichier par ville la plus proche, data/events-loin/<ville>.json, demandé seulement par la recherche
// d'une commune ou « autour de moi » (data-loader.js). index.loin : [nombre, latitude mini, longitude mini, latitude maxi, longitude maxi].
// Rend les sorties des villes, sans celles-là.
function rangerLoin(items) {
  const loin = items.filter((e) => e.loin && isFinite(+e.lat) && isFinite(+e.lng)), dir = path.join(OUT, "events-loin"), par = {};
  for (const e of loin) (par[safe(e.city)] = par[safe(e.city)] || []).push(e);
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (!par[f.slice(0, -5)]) fs.unlinkSync(path.join(dir, f));
  if (loin.length) fs.mkdirSync(dir, { recursive: true });
  for (const [ville, l] of Object.entries(par)) {
    const cible = path.join(dir, ville + ".json"), json = JSON.stringify(l), a = l.map((e) => +e.lat), o = l.map((e) => +e.lng);
    if (!fs.existsSync(cible) || fs.readFileSync(cible, "utf8") !== json) fs.writeFileSync(cible, json);
    index.loin[ville] = [l.length, Math.min(...a), Math.min(...o), Math.max(...a), Math.max(...o)].map((x) => Math.round(x * 100) / 100);
  }
  console.log("sorties loin de nos villes :", loin.length, "dans", Object.keys(par).length, "fichiers");
  return items.filter((e) => !e.loin);
}

for (const { kind, file } of SOURCES) {
  if (!fs.existsSync(file)) { console.log("absent :", file); continue; }
  let completOA = () => false;   // voir openagenda-etat.js
  let items = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(items)) { console.log("format inattendu :", file); continue; }
  // lieux OpenStreetMap (osm-places.js) : ils complètent les villes où DataTourisme n'a presque rien
  if (kind === "places" && fs.existsSync("osm-places.json")) {
    try {
      const extra = JSON.parse(fs.readFileSync("osm-places.json", "utf8"));
      const have = new Set(items.map((p) => p.id));
      let added = 0;
      if (Array.isArray(extra)) for (const p of extra) if (!have.has(p.id)) { items.push(p); added++; }
      console.log("lieux OpenStreetMap ajoutés :", added);
    } catch (e) { console.log("osm-places.json illisible :", e.message); }
  }
  // sorties perdues par la panne de DATAtourisme du 21/12/2026 (voir secours-tourisme.js) ; avant les autres sources, comme les fiches d'origine
  if (kind === "events" && fs.existsSync("secours-tourisme.json")) {
    try {
      const auj = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const sec = JSON.parse(fs.readFileSync("secours-tourisme.json", "utf8"));
      require("./dernier-jour.js").completer(sec.fiches);
      console.log("secours tourisme :", JSON.stringify(require("./secours-tourisme.js").ajouterSecours(items, sec, auj)));
    } catch (e) { console.log("secours-tourisme.json illisible :", e.message); }
  }
  // marchés de la semaine sans dates 2027 : gardés en janvier avec « dates 2027 à vérifier » (voir marches-2027.js)
  if (kind === "events" && fs.existsSync("marches-2027.json")) {
    try { console.log("marchés sans dates 2027 :", JSON.stringify(require("./marches-2027.js").prolonger(items, JSON.parse(fs.readFileSync("marches-2027.json", "utf8")), REC.parisToday(0)))); }
    catch (e) { console.log("marches-2027.json illisible :", e.message); }
  }
  // le dernier jour oublié par le fichier officiel du tourisme (« du 14 au 17 janvier » noté jeudi, vendredi, samedi) : voir dernier-jour.js
  if (kind === "events") console.log("tourisme : dernier jour rétabli :", require("./dernier-jour.js").completer(items));
  let billetsParis = null;
  // événements officiels de la Ville de Paris (paris-events-sync.js) : on les ajoute, sans doublon avec DATAtourisme
  if (kind === "events" && fs.existsSync("paris-events.json")) {
    try {
      let extra = JSON.parse(fs.readFileSync("paris-events.json", "utf8"));
      // spectacles dont la billetterie connaît les séances : plus affichés les jours où ils ne jouent pas (voir seances-paris.js)
      try { billetsParis = JSON.parse(fs.readFileSync("ticketmaster-events.json", "utf8")); const r = require("./seances-paris.js").remplacer(extra, billetsParis, rememberOldId, REC.parisToday(0)); extra = r.paris; const r2 = require("./seances-paris.js").remplacer(items, billetsParis, rememberOldId, REC.parisToday(0)); items = r2.paris; console.log("spectacles de Paris montrés seulement les jours de séance :", r.n, "de paris.fr,", r2.n, "de l'office de tourisme"); } catch (e) { billetsParis = null; console.log("seances-paris.js, ignoré :", e.message); }
      const fold = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const added = ajouterSource(items, extra, (e) => (e.city === "paris" ? fold(e.title) + "|" + e.date : null));
      console.log("événements Ville de Paris ajoutés :", added);
    } catch (e) { console.log("paris-events.json illisible :", e.message); }
  }
  // brocantes et vide-greniers du calendrier officiel de la Ville de Paris (paris-brocantes.json, relevé sur paris.fr)
  if (kind === "events" && fs.existsSync("paris-brocantes.json")) {
    try {
      const extraB = JSON.parse(fs.readFileSync("paris-brocantes.json", "utf8"));
      const haveB = new Set(items.map((e) => e.id));
      let addedB = 0;
      if (Array.isArray(extraB)) for (const e of extraB) if (!haveB.has(e.id)) { items.push(e); addedB++; }
      console.log("brocantes de Paris ajoutées :", addedB);
    } catch (e) { console.log("paris-brocantes.json illisible :", e.message); }
  }
  // marchés de Noël des données ouvertes (noel-opendata.json, robot « Marchés de Noël ») : on les ajoute, sans doublon (même identifiant)
  if (kind === "events" && fs.existsSync("noel-opendata.json")) {
    try {
      const extraN = JSON.parse(fs.readFileSync("noel-opendata.json", "utf8"));
      const haveN = new Set(items.map((e) => e.id));
      let addedN = 0;
      if (Array.isArray(extraN)) for (const e of extraN) if (!haveN.has(e.id)) { items.push(e); addedN++; }
      console.log("marchés de Noël (données ouvertes) ajoutés :", addedN);
    } catch (e) { console.log("noel-opendata.json illisible :", e.message); }
  }
  // idées de sorties à Paris choisies à la main (paris-idees.json) : on les ajoute, sans doublon (même identifiant)
  if (kind === "events" && fs.existsSync("paris-idees.json")) {
    try {
      const extraI = JSON.parse(fs.readFileSync("paris-idees.json", "utf8"));
      const haveI = new Set(items.map((e) => e.id));
      let addedI = 0;
      if (Array.isArray(extraI)) for (const e of extraI) if (!haveI.has(e.id)) { items.push(e); addedI++; }
      console.log("idées de Paris ajoutées :", addedI);
    } catch (e) { console.log("paris-idees.json illisible :", e.message); }
  }
  // concerts, soirées et sport via Ticketmaster (ticketmaster-sync.js) : on les ajoute, sans doublon (même ville, même titre, même jour)
  if (kind === "events" && fs.existsSync("ticketmaster-events.json")) {
    try {
      const extra = billetsParis || JSON.parse(fs.readFileSync("ticketmaster-events.json", "utf8"));   // déjà complétées par seances-paris.js
      const fold2 = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      // lot 2A : la recherche Ticketmaster autour d'une ville (rayon 40 km) peut ranger une salle de Paris à Melun.
      // Si une autre ville Whazup est plus proche d'au moins 10 km, on range l'événement dans la ville la plus proche.
      // Seul le champ « city » change, jamais l'identifiant.
      const movedTo = {}, movedEx = [];
      if (Array.isArray(extra)) for (const e of extra) {
        const c = CENTERS[safe(e.city)], lat = +e.lat, lng = +e.lng;
        if (!c || !isFinite(lat) || !isFinite(lng) || (!lat && !lng)) continue;
        let best = nearestCity(lat, lng); const d0 = km(lat, lng, c[0], c[1]);
        // adresse à Paris (code postal 75xxx) : Paris, même si le centre de Créteil est plus près (bois de Vincennes…)
        if (CENTERS.paris && /\b75\d{3}\b/.test(String(e.place || ""))) best = { key: "paris", d: km(lat, lng, CENTERS.paris[0], CENTERS.paris[1]) };
        if (best && best.key !== safe(e.city) && d0 - best.d >= 10) {
          movedTo[best.key] = (movedTo[best.key] || 0) + 1;
          if (movedEx.length < 5) movedEx.push(e.id + " " + e.city + " -> " + best.key + " | " + String(e.place || "").slice(0, 60));
          e.city = best.key;
        }
      }
      const nMoved = Object.values(movedTo).reduce((x, y) => x + y, 0);
      console.log("Ticketmaster : événements rangés dans la ville la plus proche :", nMoved, JSON.stringify(movedTo));
      for (const x of movedEx) console.log("   ", x);
      const added2 = ajouterSource(items, extra, (e) => e.city + "|" + fold2(e.title) + "|" + e.date);
      console.log("événements Ticketmaster ajoutés :", added2);
    } catch (e) { console.log("ticketmaster-events.json illisible :", e.message); }
  }
  // soirées et concerts via l'API officielle Shotgun (shotgun-sync.js) : ajoutés AVANT OpenAgenda, pour que la version Shotgun (avec le lien billetterie) passe en premier
  if (kind === "events" && fs.existsSync("shotgun-events.json")) {
    try {
      const extraS = JSON.parse(fs.readFileSync("shotgun-events.json", "utf8"));
      const foldS = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const addedS = ajouterSource(items, extraS, (e) => e.city + "|" + foldS(e.title) + "|" + e.date);
      console.log("événements Shotgun ajoutés :", addedS);
    } catch (e) { console.log("shotgun-events.json illisible :", e.message); }
  }
  // concerts et soirées via OpenAgenda (openagenda-sync.js, dont l'agenda Shotgun) : on les ajoute, sans doublon (même ville, même titre, même jour)
  if (kind === "events" && fs.existsSync("openagenda-events.json")) {
    try {
      const extra3 = JSON.parse(fs.readFileSync("openagenda-events.json", "utf8"));
      // position arrondie à l'unité (43, 7) : la vraie commune est lue dans l'adresse (voir positions.js)
      try { console.log("positions arrondies :", JSON.stringify(require("./positions.js").corriger(extra3, JSON.parse(fs.readFileSync("communes.json", "utf8")), CENTERS, km))); } catch (e) { console.log("positions arrondies, ignoré :", e.message); }
      const fold3 = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const added3 = ajouterSource(items, extra3, (e) => e.city + "|" + fold3(e.title) + "|" + e.date);
      console.log("événements OpenAgenda ajoutés :", added3);
    } catch (e) { console.log("openagenda-events.json illisible :", e.message); }
  }
  // sorties officielles à plus de 30 km de nos villes (tourisme-loin.js), en dernier : une sortie déjà là reste comme elle est.
  // Elles suivent les mêmes contrôles que les autres, puis sont rangées à part (data/events-loin/), voir la fin du fichier.
  if (kind === "events" && fs.existsSync("tourisme-loin.json")) {
    try {
      const extraL = JSON.parse(fs.readFileSync("tourisme-loin.json", "utf8"));
      const foldL = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      require("./dernier-jour.js").completer(extraL);
      console.log("sorties loin de nos villes ajoutées :", ajouterSource(items, extraL, (e) => e.city + "|" + foldL(e.title) + "|" + e.date));
    } catch (e) { console.log("tourisme-loin.json illisible :", e.message); }
  }
  // courses à pied de Localrun.fr et agenda de Clermont-Ferrand, en données ouvertes (agendas-ouverts.js) : ajoutés s'ils manquent
  if (kind === "events" && fs.existsSync("agendas-ouverts.json")) {
    try { console.log("agendas ouverts :", JSON.stringify(require("./agendas-ouverts.js").ajouter(items, Object.values(JSON.parse(fs.readFileSync("agendas-ouverts.json", "utf8"))).flat(), CENTERS, REC.parisToday(0)))); }
    catch (e) { console.log("agendas-ouverts.json illisible :", e.message); }
  }
  // ---- qualité des données (lot 1) : texte nettoyé, puis on écarte annulés, dates absurdes,
  // coordonnées fausses et doublons exacts. Aucun identifiant n'est modifié.
  if (kind === "events") {
    const before = items.length;
    const fq = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    // 5) texte : « &amp; » -> « & » et espaces doubles dans les titres, balises HTML retirées des descriptions
    let txt = 0;
    for (const ev of items) {
      const t = cleanTitle(ev.title), d = /^\s*\{"/.test(ev.description || "") ? "" : decoller(cleanDescription(ev.description));   // un bout de code reçu à la place du texte n'est pas montré
      if (typeof ev.place === "string" && /<[a-z/]/i.test(ev.place)) ev.place = cleanTitle(ev.place);
      if (t !== ev.title || d !== ev.description) txt++;
      ev.title = t; if (ev.description !== undefined) ev.description = d;
    }
    // un identifiant partagé par deux fiches ouvrait la mauvaise (voir ids-uniques.js)
    { const u = require("./ids-uniques.js").rendreUniques(items); items = u.items; console.log("identifiants partagés :", JSON.stringify(u.n)); }
    console.log("anciennes lignes « Date : » retirées du texte :", require("./dates-du-texte.js").lignesPassees(items, REC.parisToday(0)));
    // jours de fermeture lus comme des jours d'ouverture (musées, médiathèques) : voir jours-ouverture.js
    console.log("jours d'ouverture :", JSON.stringify(require("./jours-ouverture.js").corriger(items)));
    // « ouvert le mercredi et le samedi de 14h à 17h », écrit seulement dans le texte : plus annoncé tous les jours (voir jours-texte.js)
    // « tous les 2èmes dimanches de chaque mois » : jours de marché lus un par un (voir marches-lus.js)
    if (fs.existsSync("marches-lus.json")) try { const r = require("./marches-lus.js").poser(items, JSON.parse(fs.readFileSync("marches-lus.json", "utf8")), REC.parisToday(0)); items = r.items; console.log("jours de marché lus un par un :", r.n); } catch (e) { console.log("marches-lus.json illisible :", e.message); }
    console.log("jours lus dans le texte :", JSON.stringify(require("./jours-texte.js").completer(items)));
    // date fausse dans la source, corrigée d'après la page officielle (voir vu-organisateur.js et sa table)
    console.log("dates corrigées d'après l'organisateur :", require("./vu-organisateur.js").dates(items, require("./vu-organisateur.json")));
    // annulée chez une source, encore annoncée par une autre ; « annulé et reporté au 6 février » sur la nouvelle date (voir annulees.js)
    // « Complet » coché par l'organisateur sur OpenAgenda (voir openagenda-etat.js), relevé avant la réunion des doublons
    completOA = require("./openagenda-etat.js").relever(items);
    { const AN = require("./annulees.js"), r = AN.reportees(items), c = AN.autresCopies(items, (e) => require("./fiabilite.js").estAnnulee(e, fq)); items = c.items; console.log("annulées chez une autre source :", JSON.stringify(c.retirees), "| reportées à leur nouvelle date :", r); }
    console.log("réveillons d'une seule nuit, plus annoncés le 1er janvier :", require("./reveillons.js").uneSeuleNuit(items));
    // 0) fiabilité : heures de l'outre-mer, « pas une sortie », options de billetterie, billets datés, ateliers (voir fiabilite.js)
    const fia = require("./fiabilite.js").fiabiliser(items, { fq, rememberOldId });
    items = fia.items; console.log("fiabilité :", JSON.stringify(fia.n));
    // 1) annulés (titre, sans tenir compte des majuscules ni des accents) : « annulé », « annulée », « annulés », « annulation ».
    //    Les « reporté » restent affichés (souvent l'événement a bien lieu à sa nouvelle date) ; « complet » : seulement compté.
    //    Aussi quand la première phrase de la description le dit : « La conférence est annulée. » (voir estAnnulee, fiabilite.js).
    const { estAnnulee } = require("./fiabilite.js");
    const nCancel = items.length;
    items = items.filter((ev) => !estAnnulee(ev, fq));
    const cancelled = nCancel - items.length;
    const complet = items.filter((ev) => /\bcomplets?\b/.test(fq(ev.title))).length;
    // 4) dates à plus de 18 mois d'aujourd'hui (date de Paris) : erreurs de saisie (ex. 2062)
    let todayParis;
    try { todayParis = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
    catch (e) { todayParis = new Date().toISOString().slice(0, 10); }
    const [ty, tm, td] = todayParis.split("-").map(Number);
    const maxDate = new Date(Date.UTC(ty, tm - 1 + 18, td)).toISOString().slice(0, 10);
    const nFar = items.length;
    items = items.filter((ev) => !ev.date || String(ev.date).slice(0, 10) <= maxDate);
    const tooFar = nFar - items.length;
    // 3) coordonnées à plus de 50 km du centre de la ville de rattachement (centres lus dans app.js).
    //    Les villes hors métropole (Basse-Terre…) ne sont pas contrôlées.
    const centers = CENTERS, metro = isMetro;
    const farAway = [], noCenter = new Set();
    items = items.filter((ev) => {
      const c = centers[safe(ev.city)];
      if (ev.loin) return true;   // loin de nos villes, c'est voulu
      if (!c) { noCenter.add(safe(ev.city)); return true; }
      if (!metro(c) || !isFinite(ev.lat) || !isFinite(ev.lng)) return true;
      const d = km(c[0], c[1], +ev.lat, +ev.lng);
      if (d <= 50) return true;
      farAway.push({ id: ev.id, city: ev.city, title: ev.title, km: Math.round(d), place: ev.place });
      return false;
    });
    // 8) lot 2C — marchés, marchés de Noël, expositions : vraies dates (rien n'est supprimé, aucun identifiant ne change)
    const rec = recurrenceStep(items, fq, todayParis);
    items = rec.items;
    // 9) billetterie qui montre un spectacle à toutes ses dates : les fiches d'autres sources pour ces mêmes dates sont des doublons
    { const fold9 = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const sd = REP.sansDoublons(items, require("./openagenda-en-cours.js").voisins, fold9, rememberOldId); items = sd.items;
      console.log("spectacles réunis : fiches d'autres sources en double retirées", sd.n); }
    // 6) doublons exacts : même ville, même titre normalisé, même date, même lieu -> on garde la première fiche
    const seen = new Map(), nDup = items.length;
    items = items.map((ev) => {
      const k = safe(ev.city) + "|" + fq(ev.title) + "|" + ev.date + "|" + fq(ev.place);
      if (seen.has(k)) { const reste = REP.resteDe(ev, seen.get(k)); if (reste) return reste; rememberOldId(seen.get(k), ev); return null; }
      seen.set(k, ev); return ev;
    }).filter(Boolean);
    const dups = nDup - items.length;
    // 7) doublons « très sûrs » (lot 2A) : même ville et même date ; même heure (ou heure absente / 00:00 d'un côté) ;
    //    titres très proches (au moins 75 % de mots communs) ; nom de lieu proche (au moins 50 % de mots communs)
    //    et lieu à moins de 300 m, ou à moins de 2 km si le nom du lieu est presque le même (70 %) ;
    //    titres génériques (« Marché », « Loto »…) : lieu à moins de 200 m.
    //    On garde la fiche la plus complète (description, vraie photo, lien, heure, prix) ; à égalité, la plus ancienne.
    const dd = dedupeSure(items, fq);
    items = dd.items;
    // 10) même sortie sur une fiche « toutes dates » et une fiche « une date » : chaque jour n'est montré qu'une fois
    { const f10 = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), sr = REP.sansRepetition(items, f10, rememberOldId); items = sr.items;
      console.log("répétitions : fiches retirées", sr.retirees, "| fiches raccourcies", sr.raccourcies); }
    const lire = (f) => { try { const l = JSON.parse(fs.readFileSync(f, "utf8")); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
    const sourcesPrix = ["openagenda-events.json", "shotgun-events.json", "paris-events.json"].map(lire), PRIX = require("./prix.js");
    // 10 bis) point donné par l'agenda à plus de 25 km de la commune écrite dans l'adresse : la sortie rejoint sa vraie ville (voir communes-adresse.js)
    console.log("sorties remises dans la ville de leur adresse :", JSON.stringify(require("./communes-adresse.js").corriger(items, require("./communes-recherche.json"), CENTERS, km)));
    // 10 bis) salle placée au mauvais endroit par la billetterie ou l'agenda : la position de son adresse, avant de chercher les doublons (voir positions-salles.js)
    console.log("salles mal placées :", JSON.stringify(require("./positions-salles.js").corriger(items, require("./positions-salles.json"), CENTERS, km)));
    console.log("salles mal placées, reconnues à leur nom :", JSON.stringify(require("./positions-salles.js").parNom(items, require("./positions-salles-noms.json"), CENTERS, km)));
    // 11) doublons aux titres différents, salles mal placées, villes voisines (voir doublons.js)
    const db = require("./doublons.js").retirerDoublons(items, { rememberOldId, prixDe: PRIX.chercheurPrix(sourcesPrix) });
    items = db.items; console.log("doublons (titres différents) :", JSON.stringify(db.n));
    // 11 bis) même point « centre-ville » donné à des adresses différentes : la vraie position, lue dans l'adresse (voir positions-adresses.js)
    console.log("positions lues dans l'adresse :", JSON.stringify(require("./positions-adresses.js").corriger(items, require("./positions-adresses.json"))));
    // 12) prix : repris d'une autre source ou du texte de la fiche, jamais deviné ; faux « Gratuit » corrigés (voir prix.js)
    console.log("prix :", JSON.stringify(PRIX.completerPrix(items, sourcesPrix)));
    { const PP = require("./prix-pages.js"); console.log("prix lus chez l'organisateur :", PP.appliquer(items, PP.charger())); }
    // en dernier, celui que l'office écrit lui-même dans DATAtourisme : « Gratuit » coché, « Plein 19 € / Réduit 17 € » (voir prix-officiels.js)
    { const PO = require("./prix-officiels.js"); console.log("prix écrits par l'office :", JSON.stringify(PO.appliquer(items, PO.charger())), "; « Gratuit » sans preuve :", JSON.stringify(PO.revoirGratuits(items))); }
    // bibliothèques qui écrivent que toutes leurs animations sont gratuites (voir prix-reseaux.js)
    { const PR = require("./prix-reseaux.js"); console.log("animations gratuites des bibliothèques :", PR.appliquer(items, PR.charger())); }
    // 12 bis) description de la même sortie, publiée par une autre source ; après les prix, exprès (voir textes-repris.js)
    console.log("descriptions de la même sortie :", require("./textes-repris.js").reprendreTextes(items, ["openagenda-events.json", "datatourisme-events.json", "shotgun-events.json"].map(lire)));
    console.log("jours à vérifier, dits dans le texte :", require("./jours-ouverture.js").noter(items));
    // 13) lien de réservation gardé quand la fiche de la billetterie a été réunie avec une autre (voir billetterie.js)
    console.log("billetterie gardée :", require("./billetterie.js").garderBilletterie(items, ["ticketmaster-events.json", "shotgun-events.json"].map(lire)));
    // 13 bis) site d'images fermé : ses photos cassées laissent la place à une autre (voir photos-mortes.js) ; refait après l'étape 14, qui peut en reprendre
    const MORTES = require("./photos-mortes.js"), nMortes = MORTES.oublierPhotosMortes(items);
    // 14) vraie photo de la même sortie, publiée par une autre source (voir photos-reprises.js)
    console.log("photos de la même sortie :", require("./photos-reprises.js").reprendrePhotos(items, ["ticketmaster-events.json", "openagenda-events.json", "shotgun-events.json", "datatourisme-events.json", "paris-events.json"].map(lire)));
    MORTES.oublierPhotosMortes(items); console.log("photos d'un site fermé oubliées :", nMortes);
    console.log("qualité : textes nettoyés", txt, "| annulés retirés", cancelled, "| « complet » (gardés)", complet,
      "| dates > " + maxDate + " retirées", tooFar, "| coordonnées à plus de 50 km retirées", farAway.length, "| doublons exacts retirés", dups, "| doublons très sûrs retirés", dd.removed.length,
      "| Noël : cartes jour par jour réunies", rec.merged, "(" + rec.groups + " marchés, + " + rec.absorbed + " fiches d'autres sources)", "| Noël sans date de fin réunis avec la fiche DATAtourisme datée", rec.endFromDt,
      "| prochain jour d'ouverture recalculé", rec.redated, "(sur", rec.withRec, "événements de plusieurs jours)",
      "| total", before, "->", items.length);
    for (const f of farAway.slice(0, 5)) console.log("   loin de sa ville :", f.id, "(" + f.city + ", " + f.km + " km)", String(f.title).slice(0, 60), "|", String(f.place || "").slice(0, 60));
    if (noCenter.size) console.log("   villes sans centre connu (non contrôlées) :", [...noCenter].join(", "));
  }
  // photos des lieux (trouvées par enrich-photos.js) : on les ajoute aux lieux qui n'en ont pas
  if (kind === "places") {
    { const avant = items.length; items = require("./fiabilite.js").lieuxGroupes(items, (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()); console.log("lieux réservés aux groupes retirés :", avant - items.length); }
    { const avant = items.length; items = require("./fiabilite.js").sansHebergements(items, (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()); console.log("hébergements et salles à louer retirés des lieux :", avant - items.length); }
    let cache = {};
    try { cache = JSON.parse(fs.readFileSync("photos-cache.json", "utf8")); } catch (e) {}
    let n = 0;
    for (const ev of items) {
      const c = cache[ev.id];
      if (c && c.u && !ev.photo && nameMatches(ev.title, c.w)) { ev.photo = c.u; ev.photoCredit = "Wikimedia Commons"; n++; }
    }
    console.log("photos ajoutées aux lieux :", n);
    { const b = require("./credits-wikimedia.js").completer(items); console.log("lieux : auteur et licence écrits :", b.credites, "| photos sans droit vérifié retirées :", b.retirees); }
    // lieux toujours sans photo : photo d'illustration de leur type (théâtre, musée…), si type-photos.json existe
    let typePhotos = null;
    try { typePhotos = JSON.parse(fs.readFileSync("type-photos.json", "utf8")); } catch (e) {}
    if (typePhotos) {
      let g = 0;
      for (const ev of items) {
        if (ev.photo || ev.category !== "À voir") continue;
        const p = pickFor(ev, typePhotos);
        if (p) { ev.photo = p.u; ev.photoCredit = p.c; ev.photoGeneric = true; g++; }
      }
      console.log("photos d'illustration ajoutées :", g);
    }
  }
  // titres et lieux écrits EN MAJUSCULES par les organisateurs : on les remet en forme normale
  if (kind === "events" || kind === "places") {
    let n = 0;
    for (const ev of items) {
      const t = retoucher(tidyText(ev.title)), pl = tidyPlace(ev.place);
      if (t !== ev.title || pl !== ev.place) n++;
      ev.title = t; ev.place = pl;
    }
    console.log("titres/lieux remis en forme :", n);
  }
  // « Festival » ne doit contenir que de vrais festivals : le reste est rangé dans sa vraie catégorie
  if (kind === "events") {
    const moved = {};
    for (const ev of items) {
      const c = reclassify(ev);
      if (c !== ev.category) { moved[c] = (moved[c] || 0) + 1; ev.category = c; }
    }
    console.log("événements reclassés depuis « Festival » :", JSON.stringify(moved));
    console.log("rubriques corrigées :", JSON.stringify(require("./categories.js").corrigerCategories(items))); // matchs, marches à pied, artistes (voir categories.js)
    console.log("horaires lus dans la description :", require("./horaires-texte.js").completerHoraires(items)); // une seule plage écrite, sans doute possible (voir horaires-texte.js)
    // réveillon « à 4 h », exposition « à 0 h 30 », « 20h00-20h00 » : heures impossibles des sources (voir heures-justes.js)
    console.log("heures impossibles corrigées :", JSON.stringify(require("./heures-justes.js").corriger(items)));
    // une heure vient d'être lue : la fiche peut maintenant être reconnue comme doublon (« K-Pop Forever », « Le Bourgeois gentilhomme »), donc second passage de l'étape 11
    { const lu = (f) => { try { const l = JSON.parse(fs.readFileSync(f, "utf8")); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
      const d2 = require("./doublons.js").retirerDoublons(items, { rememberOldId, prixDe: require("./prix.js").chercheurPrix(["openagenda-events.json", "shotgun-events.json", "paris-events.json"].map(lu)) });
      items = d2.items; console.log("doublons, après lecture des heures :", JSON.stringify(d2.n)); for (const [k, p] of d2.paires) console.log("   ", k.date, "|", k.title, "<=", p.title, "|", String(k.place).slice(0, 40), "/", String(p.place).slice(0, 40)); }
    // derniers prix et gratuités écrits dans les textes, un seul montant douteux et la fiche reste « à vérifier » (voir prix-textes.js)
    console.log("prix lus dans les textes, troisième lecture :", JSON.stringify(require("./prix-textes.js").completer(items)));
    // fiche OpenAgenda presque vide : début du texte complet de l'organisateur, après la lecture des prix et des heures (voir textes-organisateur.js)
    console.log("textes de l'organisateur :", require("./textes-organisateur.js").appliquer(items));
    // prix écrits dans ces textes et relus un par un (voir prix-du-texte.js)
    { const PT = require("./prix-du-texte.js"); console.log("prix du texte, relus :", PT.appliquer(items, PT.charger(), require("./jours-texte.js").long)); }
    // « hors vacances scolaires » : plus montré pendant les vacances de sa zone (voir hors-vacances.js et sa table) ; après la réunion des doublons, qui compare les jours
    { const HV = require("./hors-vacances.js"); console.log("activités hors vacances scolaires :", HV.appliquer(items, HV.charger(), REC.parisToday(0))); }
    // spectacle complet, dit par la page officielle ou par la première ligne du texte (voir vu-organisateur.js)
    items = require("./vu-organisateur.js").doublons(items, require("./vu-organisateur.json"), rememberOldId);
    console.log("liens coupés retirés :", require("./vu-organisateur.js").liensCoupes(items));
    console.log("prix, heures et précisions de l'organisateur :", require("./vu-organisateur.js").details(items, require("./vu-organisateur.json")));
    console.log("complets dits dans le titre :", require("./vu-organisateur.js").complets(items, require("./vu-organisateur.json"), completOA));
    console.log("spectacles à leurs vraies séances :", require("./vu-organisateur.js").seances(items, require("./vu-organisateur.json"), REC.parisToday(0)));
    // tempête du 1er janvier 2027 : marchés fermés ce jour-là, plein air à vérifier (voir tempete.js)
    if (fs.existsSync("tempete.json")) try {
      const T = JSON.parse(fs.readFileSync("tempete.json", "utf8")), M = require("./tempete.js"), auj = REC.parisToday(0), f = M.fermetures(items, T, auj);
      items = f.items; console.log("tempête : fermetures", f.n, ", plein air à vérifier", M.prevenir(items, T, auj));
    } catch (e) { console.log("tempete.json illisible :", e.message); }
    // « fermé le 1er janvier », « jusqu'au 29 juin 2025 » : dits par l'organisateur dans son texte (voir dates-du-texte.js)
    { const DT = require("./dates-du-texte.js"), long = require("./jours-texte.js").long, auj = REC.parisToday(0);
      console.log("fermetures, dates périmées :", DT.fermetures(items, auj, long), DT.perimees(items, auj) + DT.lignesPassees(items, auj)); }   // une seconde fois : textes repris entre-temps d'une autre source
    // une phrase coupée ou une adresse internet n'est pas un prix : étiquette courte, phrase remise dans le texte (voir prix-lisible.js)
    console.log("étiquettes de prix rendues lisibles :", require("./prix-lisible.js").rendreLisibles(items));
    console.log("réveillons du 31 rangés en « Soirée » :", require("./reveillons.js").rangerReveillons(items));
    console.log("retrouvées dans « Autres sorties » :", JSON.stringify(require("./autres-sorties.js").retrouver(items))); // concerts, spectacles, expos mal rangés (voir autres-sorties.js)
    console.log("mentions de source des textes repris :", require("./textes-organisateur.js").mentions(items));
    // concerts, spectacles et soirées sans affiche : photo du lieu (salle, théâtre) si on en a une à moins de 150 m, avec le même nom
    try {
      const STOP = new Set(["theatre", "le", "la", "les", "de", "du", "des", "salle", "paris", "et", "au", "aux", "l", "d", "st", "saint", "sainte", "cafe", "bar", "club", "espace", "centre", "maison", "palais"]);
      const toks = (x) => new Set(String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)));
      const dm = (a, b, c, d) => { const r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r * Math.cos(a * r); return 6371000 * Math.sqrt(x * x + y * y); };
      const pcache = {};
      const placesOf = (city) => {
        if (pcache[city]) return pcache[city];
        let arr = [];
        try { arr = JSON.parse(fs.readFileSync(path.join(OUT, "places", safe(city) + ".json"), "utf8")).filter((p) => p.photo && !p.photoGeneric && isFinite(p.lat) && isFinite(p.lng)).map((p) => ({ p, t: toks(p.title) })); } catch (e) {}
        return (pcache[city] = arr);
      };
      let v = 0;
      for (const ev of items) {
        if (ev.photo || !["Spectacles", "Musique", "Soirée"].includes(ev.category) || !isFinite(ev.lat) || !isFinite(ev.lng)) continue;
        const et = toks(String(ev.place || "").split(",")[0]);
        if (!et.size) continue;
        let best = null;
        for (const { p, t } of placesOf(ev.city)) {
          const d = dm(ev.lat, ev.lng, p.lat, p.lng);
          if (d > 150) continue;
          let ok = false; for (const w of et) if (t.has(w)) { ok = true; break; }
          if (ok && (!best || d < best.d)) best = { d, p };
        }
        if (best) { ev.photo = best.p.photo; ev.photoCredit = best.p.photoCredit || "Photo du lieu"; ev.photoVenue = true; v++; }
      }
      console.log("événements : photo du lieu ajoutée :", v);
    } catch (e) { console.log("photos des lieux (événements) :", e.message); }
    // photos des robots relues et refusées (autre lieu, tableau, autre artiste…)
    let refusees = { salles: {}, artistes: {} };
    try { refusees = Object.assign(refusees, JSON.parse(fs.readFileSync("photos-refusees-salles.json", "utf8"))); } catch (e) { console.log("photos-refusees-salles.json :", e.message); }
    // photo réelle du lieu trouvée sur Wikipédia (venue-photos.json, robot « Photos des salles »)
    try {
      const { venueKey } = require("./venue-photos.js");
      const vp = JSON.parse(fs.readFileSync("venue-photos.json", "utf8"));
      let w = 0;
      for (const ev of items) {
        if (ev.photo && !ev.photoGeneric) continue;
        if (!["Spectacles", "Musique", "Soirée", "Sport", "Famille", "Expo", "Festival"].includes(ev.category)) continue;
        const k = venueKey(ev.place, ev.city), r = refusees.salles[k] ? null : vp[k];
        if (r && r.u) { ev.photo = r.u; ev.photoCredit = r.c; ev.photoVenue = true; delete ev.photoGeneric; w++; }
      }
      console.log("événements : photo du lieu (Wikipédia) :", w);
    } catch (e) { /* pas encore de venue-photos.json */ }
    // photo de l'artiste (Wikipédia), robot « Photos des artistes » : pour les concerts sans affiche
    try {
      const { artistKey } = require("./artist-photos.js");
      const ap = JSON.parse(fs.readFileSync("artist-photos.json", "utf8"));
      let a = 0;
      for (const ev of items) {
        if (ev.category !== "Musique" && ev.category !== "Soirée") continue;
        if (ev.photo && !ev.photoGeneric && !ev.photoVenue) continue; // vraie affiche : on la garde
        const k = artistKey(ev.title); if (!k || refusees.artistes[k]) continue;
        const r = ap[k];
        if (r && r.u) { ev.photo = r.u; ev.photoCredit = r.c; ev.photoArtist = true; delete ev.photoGeneric; delete ev.photoVenue; a++; }
      }
      console.log("événements : photo de l'artiste (Wikipédia) :", a);
    } catch (e) { /* pas encore d'artist-photos.json */ }
    // auteur et licence des photos de Wikipédia ; sans droit vérifié, la photo n'est plus montrée
    { const b = require("./credits-wikimedia.js").completer(items); console.log("événements : auteur et licence écrits :", b.credites, "| photos sans droit vérifié retirées :", b.retirees); }
    // photo officielle DATAtourisme (robot « Photos DATAtourisme », API officielle, Licence Ouverte) : on crédite l'auteur et la source
    try {
      const dp = JSON.parse(fs.readFileSync("dt-photos.json", "utf8"));
      let n = 0;
      for (const ev of items) {
        if (ev.source !== "datatourisme" || (ev.photo && !ev.photoGeneric && !ev.photoVenue && !ev.photoArtist)) continue;
        const r = dp[String(ev.id).replace(/^dt-/, "")]; if (!r || !r.u) continue;
        ev.photo = r.u; ev.photoCredit = "Photo : " + (/[a-z]{3}/i.test(r.a || "") && !/non communiqu/i.test(r.a) ? r.a.replace(/^[©\s]+/, "") + " · " : "") + (r.s || "office de tourisme") + " · DATAtourisme" + (r.d ? ", mis à jour le " + r.d.split("-").reverse().join("/") : ""); ev.photoDt = true; delete ev.photoGeneric; delete ev.photoVenue; delete ev.photoArtist; n++;
      }
      console.log("événements : photo officielle DATAtourisme :", n);
    } catch (e) { /* pas encore de dt-photos.json */ }
    // image de partage de la page de l'organisateur (robot « Photos des organisateurs ») : affichée depuis son site, avec son nom
    try {
      const og = JSON.parse(fs.readFileSync("og-photos.json", "utf8"));
      let o = 0;
      for (const ev of items) {
        if (ev.photo && !ev.photoGeneric && !ev.photoVenue) continue; // vraie affiche ou photo d'artiste
        const r = og[ev.link] || og[ev.ticket]; if (!r || !r.u) continue;
        if (/(^|\.)sortiraparis\.com$/i.test(r.d || "")) continue; // site de presse, pas l'organisateur : son image ne nous appartient pas et montrait un autre lieu (musée Guimet pour 14 musées)
        if (/man-user|avatar|placeholder|no[-_]?image|noimage|no[-_]?photo|silhouette|pixel\.|spacer|gravatar|unknown\.|dummy/i.test(r.u.split("?")[0])) continue; // image « par défaut » d'un site (silhouette, pixel vide…) : pas une vraie photo
        ev.photo = r.u; ev.photoCredit = "Image : " + r.d; ev.photoOrganizer = true; delete ev.photoGeneric; delete ev.photoVenue; o++;
      }
      console.log("événements : image de l'organisateur :", o);
    } catch (e) { /* pas encore d'og-photos.json */ }
    require("./photos-mortes.js").oublierPhotosMortes(items);   // liste dt-photos.json : mêmes adresses
    // sans affiche ni photo de lieu : photo d'illustration (théâtre pour les spectacles, salle de concert pour la musique, club pour les soirées)
    try {
      const tp = JSON.parse(fs.readFileSync("type-photos.json", "utf8"));
      const expoPool = (ev) => {
        const t = String(ev.title + " " + ev.place).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        if (/chateau|abbaye|manoir|forteresse|citadelle/.test(t)) return tp.chateau;
        if (/eglise|cathedrale|chapelle|basilique|collegiale/.test(t)) return tp.eglise;
        if (/jardin|parc |nature|oiseaux|foret/.test(t)) return tp.jardin;
        if (/musee|museum|patrimoine|visite/.test(t)) return tp.musee;
        if (/bibliotheque|mediatheque|livre|lecture|librairie/.test(t)) return tp.livre;
        return tp.galerie;
      };
      // « Divers » : on devine le type d'après le titre et le lieu ; sinon photo neutre d'un monument de France — jamais d'événement sans photo
      const diversPool = (ev) => {
        const t = String(ev.title + " " + ev.place).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
        if (/concert|tribute|chanson|orchestre|jazz|rock|chorale|symphon|recital|dj |live/.test(t)) return tp.concert;
        if (/theatre|spectacle|comedie|humour|danse|cirque|magie|cabaret|opera|ballet|conte|marionnette|clown/.test(t)) return tp.theatre;
        const tt = String(ev.title).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); // titre seul : une adresse « parking de l'Église » ne fait pas une sortie d'église
        if (/chateau|abbaye|manoir|forteresse|citadelle/.test(tt)) return tp.chateau;
        if (/eglise|cathedrale|chapelle|basilique|collegiale/.test(tt)) return tp.eglise;
        if (/visite|histoire|patrimoine|fouille|archeolog|jeu de piste|croisade|resistance|bicentenaire|monument/.test(t)) return tp.monument;
        if (/musee|museum|exposition|photographie/.test(t)) return tp.musee;
        if (/jardin|nature|oiseau|safari|biodiversite|foret|randonnee|balade|ferme/.test(t)) return tp.jardin;
        if (/sport|trail|course|corrida|peche|fishing|match|rugby|foot|yoga|croisiere|regate|voile|velo/.test(t)) return tp.sport;
        if (/bibliotheque|mediatheque|lecture|livre|conference|rencontre|dedicace|jeu de role|jeu video/.test(t)) return tp.livre;
        return tp.monument; // photo neutre d'un lieu de France
      };
      const pools = { "Spectacles": tp.theatre, "Musique": tp.concert, "Soirée": tp.club, "Marché": tp.marche, "Sport": tp.sport, "Brocante": tp.brocante, "Festival": tp.festival, "Famille": tp.jardin };
      let g = 0;
      for (const ev of items) {
        let pool = ev.category === "Expo" ? expoPool(ev) : ev.category === "Divers" ? diversPool(ev) : pools[ev.category];
        // marchés de Noël sans photo : dessin de marché de Noël (fait par Whazup) plutôt qu'une photo de halle sans rapport
        if (ev.category === "Marché" && /no[eë]l/i.test(String(ev.title || "") + " " + String(ev.id || "")) && fs.existsSync("noel-marche-1.jpg")) {
          pool = [1, 2, 3].map(n => ({ u: "noel-marche-" + n + ".jpg", c: "Illustration Whazup" }));
        }
        if (ev.photo || !pool || !pool.length) continue;
        let h = 0; for (const ch of String(ev.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        const p = pool[h % pool.length];
        ev.photo = p.u; ev.photoCredit = p.c; ev.photoGeneric = true; g++;
      }
      console.log("événements : photos d'illustration ajoutées :", g);
    } catch (e) {}
  }
  const byCity = {};
  if (kind === "events") items = rangerLoin(items);
  for (const ev of items) (byCity[safe(ev.city)] = byCity[safe(ev.city)] || []).push(ev);
  const dir = path.join(OUT, kind);
  fs.mkdirSync(dir, { recursive: true });
  // on supprime les fichiers de villes qui n'existent plus, pour ne pas garder de vieilles données
  for (const f of fs.readdirSync(dir)) if (f.endsWith(".json") && !f.endsWith(".soon.json") && !byCity[f.slice(0, -5)]) fs.unlinkSync(path.join(dir, f));
  for (const [city, list] of Object.entries(byCity)) {
    const json = JSON.stringify(list);
    const target = path.join(dir, city + ".json");
    if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== json) fs.writeFileSync(target, json);
    index[kind][city] = list.length;
    // concerts et soirées des 30 prochains jours : data-loader.js s'en sert pour compléter les villes qui en ont peu
    if (kind === "events") index.concerts[city] = list.filter((e) => (e.category === "Musique" || e.category === "Soirée") && e.date >= REC.parisToday(0) && e.date <= REC.parisToday(30) && !/-12-31$/.test(e.date)).length; // sans le 31 décembre : une ville pleine de réveillons n’a pas forcément de concerts
    // grandes villes : petit fichier « prochains jours » pour que le site s'affiche vite (le fichier complet suit en arrière-plan)
    if (kind === "events") {
      const sp = path.join(dir, city + ".soon.json");
      if (list.length > 400) {
        const lim = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
        const proche = (e) => !e.date || e.date <= lim;
        const leger = (e) => { const c = Object.assign({}, e); delete c.description; const r = extraitResa(e); if (r) c.resa = r; return c; };
        const soon = list.filter(proche).map(leger);   // date limite de réservation : la fiche la dit même sans la description
        // Paris : rangé en colonnes, un quart de moins à télécharger ; et le reste du calendrier sans répéter ce paquet (colonnes.js)
        let paquet = soon;
        if (soon.length > 1000) {
          const s = crypto.createHash("sha256").update(json).digest("hex").slice(0, 12), xp = path.join(SUITE, city + ".json"), xj = JSON.stringify(COLONNES.suite(list, proche, s));
          paquet = Object.assign({ s }, COLONNES.ecrire(soon)); suites.push(city + ".json");
          // et quelques centaines de sorties, les meilleures, à montrer avant même ce paquet (premier-paquet.js)
          try { const n = PREMIER.ecrire(__dirname, city, list, REC.parisToday, leger); if (n) index.vite[city] = n; } catch (e) { console.log("premier paquet de", city, ": rien,", e.message); }
          try { CARTES.ecrire(__dirname, city, list, REC.parisToday); } catch (e) { console.log("premières cartes de", city, ": rien de changé,", e.message); }
          fs.mkdirSync(SUITE, { recursive: true }); if (!fs.existsSync(xp) || fs.readFileSync(xp, "utf8") !== xj) fs.writeFileSync(xp, xj);
        }
        const sj = JSON.stringify(paquet);
        if (!fs.existsSync(sp) || fs.readFileSync(sp, "utf8") !== sj) fs.writeFileSync(sp, sj);
        index.soon[city] = soon.length;
      } else if (fs.existsSync(sp)) fs.unlinkSync(sp);
    }
  }
  if (kind === "events" && fs.existsSync(SUITE)) for (const f of fs.readdirSync(SUITE)) if (!suites.includes(f)) fs.unlinkSync(path.join(SUITE, f));
  if (kind === "events") for (const f of fs.readdirSync(dir)) if (f.endsWith(".soon.json") && !index.soon[f.slice(0, -10)]) fs.unlinkSync(path.join(dir, f));
  console.log(kind + " :", items.length, "éléments,", Object.keys(byCity).length, "villes");
}
// l'index ne change pas la date si rien d'autre n'a changé : on conserve l'ancienne date dans ce cas
const idxPath = path.join(OUT, "index.json");
try {
  const old = JSON.parse(fs.readFileSync(idxPath, "utf8"));
  const same = JSON.stringify([old.events, old.places, old.bars, old.soon, old.concerts, old.vite, old.loin]) === JSON.stringify([index.events, index.places, index.bars, index.soon, index.concerts, index.vite, index.loin]);
  if (same) index.generatedAt = old.generatedAt;
} catch (e) {}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(idxPath, JSON.stringify(index));
// un seul petit fichier de photos par ville, au lieu de cinq listes à attendre avant d'afficher les sorties (voir photos-pretes.js)
try { console.log("photos prêtes :", JSON.stringify(require("./photos-pretes.js").fabriquer(__dirname))); } catch (e) { console.log("photos prêtes : rien de changé,", e.message); }
// hors de Paris : les premières cartes de l'accueil choisies à l'avance. Lancé à part : ces fichiers du site tournent à l'heure de Paris, pas à celle du robot. Un échec ne bloque rien.
try { console.log(String(require("child_process").execFileSync(process.execPath, [path.join(__dirname, "premieres-villes.js")], { timeout: 180000, stdio: ["ignore", "pipe", "pipe"] })).trim()); } catch (e) { console.log("premières cartes des villes : rien de changé,", String(e.message).slice(0, 300)); }
