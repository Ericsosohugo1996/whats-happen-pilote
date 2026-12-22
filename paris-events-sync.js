// Whazup — événements officiels de la Ville de Paris (« Que faire à Paris ? », données ouvertes, licence ODbL).
// Lancé chaque jour par .github/workflows/paris-events.yml. Écrit paris-events.json (même format que datatourisme-events.json).
// Source : https://opendata.paris.fr/explore/dataset/que-faire-a-paris-/  — © Ville de Paris
const fs = require("fs");

const OUT = "paris-events.json";
const REPORT = "paris-events-report.txt";
const DAYS_AHEAD = 60;
const API = "https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/que-faire-a-paris-/exports/json";
const report = [];
const log = (...a) => { const s = a.join(" "); console.log(s); report.push(s); };

function parisNow() {
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date());
  return p.replace(" ", "T"); // 2026-10-10T21:44
}
const NOW = parisNow(), TODAY = NOW.slice(0, 10);
function addDays(iso, n) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const LIMIT = addDays(TODAY, DAYS_AHEAD);
function parisParts(s) { // "2026-10-10T20:00:00+02:00" -> {date, time} en heure de Paris
  const d = new Date(s); if (isNaN(d)) return null;
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
  return { date: p.slice(0, 10), time: p.slice(11, 16) };
}
function strip(h) {
  return String(h || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
}
const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Texte entier des sources en DONNÉES OUVERTES (décision d'Eric, 13/12/2026) : jusqu'à 2 000 caractères,
// coupé proprement à la fin d'une phrase (sinon au dernier mot) et suivi de « … ».
// Pour ne pas alourdir le fichier de Paris (+0,7 Mo téléchargé, +1,8 Mo lu par le téléphone), le texte entier est rangé
// À PART, dans data/textes/paris/NN.json (64 petits fichiers), et la fiche ne le charge qu'à son ouverture (fiche-texte.js).
// Les événements gardent leur texte court habituel ; « texte » indique où trouver le texte entier.
const MAX_TEXTE_OUVERT = 2000;
const TEXTES_DIR = "data/textes/paris", TEXTES_N = 64;
function paquet(id) { let h = 5381; for (const c of String(id)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return String(h % TEXTES_N).padStart(2, "0"); }
const textes = {};
function texteEntier(t, n) {
  t = String(t || "").replace(/\s+/g, " ").trim(); n = n || MAX_TEXTE_OUVERT;
  if (t.length <= n) return t;
  const c = t.slice(0, n), p = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? "));
  return (p >= n * 0.6 ? c.slice(0, p + 1) : c.slice(0, c.lastIndexOf(" ")).replace(/[\s,;:(\-–—]+$/, "")) + " …";
}

// ---- lot 2C bis : toutes les séances d'une fiche (modèle de recurrence.js) ----
// ATTENTION : la source écrit l'heure de Paris suivie d'un décalage souvent faux (« 10:00+02:00 » en décembre).
// On lit donc la date et l'heure TELLES QU'ÉCRITES dans « occurrences » (vérifié le 04/12/2026 : 1 739 fiches sur 1 739
// conformes à l'horaire annoncé dans date_description ; l'ancienne conversion n'était juste que pour 257).
// Pour date_start / date_end (fiches sans séances), c'est l'heure UTC qui redonne le bon jour et la bonne heure.
const REC = require("./recurrence.js");
const MAX_PERIODES = 40;
function wall(s) { const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(String(s || "")); return m ? { date: m[1], time: m[2] } : null; }
function utcWall(s) { const d = new Date(s); if (isNaN(d)) return null; const x = d.toISOString(); return { date: x.slice(0, 10), time: x.slice(11, 16) }; }
function seancesOf(r) {
  const out = [], occ = String(r.occurrences || "");
  for (const part of occ ? occ.split(";") : []) {
    const [a, b] = part.split("_");
    const s = wall(a), e = wall(b || a);
    if (s && e) out.push({ d: s.date, t: s.time, ed: e.date < s.date ? s.date : e.date, et: e.time });
  }
  if (!out.length && !occ.includes("_")) {
    const s = utcWall(r.date_start), e = utcWall(r.date_end || r.date_start);
    if (s && e) out.push({ d: s.date, t: s.time, ed: e.date < s.date ? s.date : e.date, et: e.time });
  }
  for (const x of out) if (x.ed === REC.addDays(x.d, 1) && x.et <= "06:00") x.ed = x.d; // soirée qui finit après minuit : un seul jour
  return out.sort((x, y) => (x.d + x.t).localeCompare(y.d + y.t));
}
// dates, jours, horaires et prochain jour d'ouverture ; null si tout est passé ou trop loin
function schedule(r) {
  const fut = seancesOf(r).filter((x) => x.ed + "T" + x.et > NOW);
  if (!fut.length) return null;
  const days = new Set();
  for (const x of fut) {
    let d = x.d > TODAY ? x.d : TODAY;
    // séance du jour déjà finie à cette heure-ci (même jour) : ce jour ne compte plus
    for (let n = 0; d <= x.ed && n < 4000; n++, d = REC.addDays(d, 1)) days.add(d);
  }
  const dates = [...days].sort();
  const first = dates[0], last = dates[dates.length - 1];
  if (first > LIMIT) return null;
  const out = {};
  if (first !== last) {
    out.dateDebut = first; out.dateFin = last; out.dateEnd = last;
    const ranges = REC.compress(dates);
    const dows = [...new Set(dates.map(REC.dow))].sort((a, b) => a - b);
    let regular = false;
    if (dows.length < 7 && ranges.length > 1) {
      regular = true; // chaque jour de la période qui tombe sur un de ces jours de la semaine a bien une séance ?
      for (let d = first; d <= last; d = REC.addDays(d, 1)) if (dows.indexOf(REC.dow(d)) >= 0 && !days.has(d)) { regular = false; break; }
    }
    if (dows.length < 7) out.jours = dows;
    if (ranges.length > 1 && !regular && ranges.length <= MAX_PERIODES) out.periodes = ranges;
    // plus de 40 périodes irrégulières : on garde début, fin et jours (approximation, rare)
  }
  // horaires : seulement s'ils sont les mêmes pour toutes les séances à venir
  const hs = new Set(fut.map((x) => x.t + "-" + x.et));
  if (hs.size === 1 && fut[0].t !== "00:00" && fut[0].t >= "06:00") out.horaires = { debut: fut[0].t, fin: fut[0].et };
  const ev = Object.assign({ date: first }, out);
  const date = REC.nextOpening(ev, TODAY) || first;
  // heure : celle de la séance de ce jour-là (si elle commence ce jour-là, après 6 h)
  const s = fut.find((x) => x.d === date && x.ed + "T" + x.et > NOW);
  const time = s && s.t >= "06:00" ? s.t : "";
  return Object.assign(out, { date, time, multiTimes: hs.size > 1 });
}

function classify(r) {
  const tags = Array.isArray(r.tags) ? r.tags.join(" ") : String(r.tags || "");
  const t = fold(tags + " " + (r.title || "") + " " + (r.qfap_tags || "") + " " + (r.category || ""));
  if (/brocante|vide[- ]grenier|puces/.test(t)) return ["marche", "Brocante"];
  if (/\bmarche\b/.test(t)) return ["marche", "Marché"];
  if (/sport|course|marathon|football|rugby|tennis|natation|basket|cyclis|yoga|fitness/.test(t)) return ["sport", "Sport"];
  if (/\b(concerts?|musiques?|jazz|opera|rock|rap|hip-hop|dj set|electro|chansons?|orchestre|recital|symphoni)/.test(t)) return ["musique", "Musique"];
  if (/exposition|expo\b|musee|galerie|photograph|vernissage|art contemporain/.test(t)) return ["expo", "Expo"];
  if (/soiree|nightlife|club|bar\b|afterwork|fete\b/.test(t)) return ["village", "Soirée"];
  return ["festival", "Festival"];
}

function priceOf(r) {
  const type = fold(r.price_type), det = strip(r.price_detail);
  if (type.includes("gratuit")) return type.includes("condition") ? "Gratuit sous conditions" : "Gratuit";
  if (type.includes("payant")) return det ? ("Payant · " + det).slice(0, 80) : "Payant";
  return "Voir sur place";
}

function placeOf(r) {
  const bits = [r.address_name, r.address_street, [r.address_zipcode, r.address_city].filter(Boolean).join(" ")].map((x) => String(x || "").trim()).filter(Boolean);
  return bits.join(", ");
}
function latlon(r) {
  const ll = r.lat_lon;
  if (ll && typeof ll === "object" && ll.lat != null) return [Number(ll.lat), Number(ll.lon != null ? ll.lon : ll.lng)];
  if (typeof ll === "string" && ll.includes(",")) { const [a, b] = ll.split(",").map(Number); return [a, b]; }
  if (r.lat != null && r.lon != null) return [Number(r.lat), Number(r.lon)];
  return [NaN, NaN];
}

(async () => {
  // fichier de la veille : date d'ajout et anciens identifiants. Avant le lot 2C bis, l'identifiant contenait la date
  // (« pq-127145-2026-12-04 ») et changeait chaque jour ; il est maintenant stable (« pq-127145 »). Les anciens vont
  // dans « anciensIds » (favoris, « j'y suis allé », liens partagés, intérêts protégés).
  const prev = {}, prevOld = {};
  const stable = (id) => String(id).replace(/-\d{4}-\d{2}-\d{2}$/, "");
  try {
    for (const e of JSON.parse(fs.readFileSync(OUT, "utf8"))) {
      const k = stable(e.id);
      if (e.createdAt && (!prev[k] || e.createdAt < prev[k])) prev[k] = e.createdAt;
      const l = prevOld[k] || (prevOld[k] = []);
      for (const x of [String(e.id)].concat(Array.isArray(e.anciensIds) ? e.anciensIds : [])) if (x !== k && l.indexOf(x) < 0) l.push(x);
    }
  } catch (e) {}
  const where = `date_end >= date'${TODAY}' AND date_start <= date'${LIMIT}'`;
  const url = API + "?limit=-1&timezone=Europe%2FParis&where=" + encodeURIComponent(where);
  log("Date (Paris) :", NOW, "— fenêtre :", TODAY, "→", LIMIT);
  let rows;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "whazup-sync/1.0 (+https://whazup.fr)" } });
    log("HTTP", res.status);
    if (!res.ok) throw new Error("HTTP " + res.status);
    rows = await res.json();
  } catch (e) {
    log("ERREUR de téléchargement :", e.message, "— on garde l'ancien fichier");
    fs.writeFileSync(REPORT, report.join("\n") + "\n");
    return;
  }
  if (!Array.isArray(rows)) { log("Format inattendu"); fs.writeFileSync(REPORT, report.join("\n") + "\n"); return; }
  log("Lignes reçues :", rows.length);
  if (rows[0]) log("Champs :", Object.keys(rows[0]).join(", "));
  const stats = { sansPosition: 0, horsFenetre: 0, ok: 0, plusieursJours: 0, jours: 0, periodes: 0, horaires: 0, horairesVariables: 0, anciensIds: 0 };
  const out = [], seen = new Map();
  for (const r of rows) {
    const [lat, lng] = latlon(r);
    if (!isFinite(lat) || !isFinite(lng)) { stats.sansPosition++; continue; }
    const d = schedule(r);
    if (!d) { stats.horsFenetre++; continue; }
    const title = strip(r.title);
    if (!title) continue;
    const key = fold(title) + "|" + (d.dateDebut || d.date) + "|" + (d.dateFin || "") + "|" + lat.toFixed(3);
    const id = "pq-" + (r.id != null ? r.id : fold(title).replace(/[^a-z0-9]+/g, "-")); // stable : sans la date
    if (seen.has(id)) continue;
    if (seen.has(key)) { // même fiche publiée deux fois par la source : on garde la première, la seconde lui laisse ses identifiants
      const keep = seen.get(key), l = keep.anciensIds || [];
      for (const x of [id].concat(prevOld[id] || [])) if (x !== keep.id && l.indexOf(x) < 0) l.push(x);
      if (l.length) keep.anciensIds = l.slice(-20);
      seen.set(id, keep); continue;
    }
    const [scene, category] = classify(r);
    const ev = {
      id, scene, city: "paris", category, title, date: d.date, time: d.time,
      place: placeOf(r), lat, lng, price: priceOf(r), thumb: "", source: "paris-opendata",
      createdAt: prev[id] || Date.now(),
      description: strip(r.lead_text || r.description).slice(0, 400),
    };
    { const d1 = strip(r.description), l1 = strip(r.lead_text), plein = texteEntier(d1.length > l1.length ? d1 : l1);
      if (plein.length > ev.description.length + 40) { const b = paquet(id); (textes[b] = textes[b] || {})[id] = plein; ev.texte = "paris/" + b; } }
    // plusieurs jours : dateDebut, dateFin (+ dateEnd, ancien champ), jours, periodes, horaires (voir recurrence.js)
    for (const k of ["dateDebut", "dateFin", "dateEnd", "jours", "periodes", "horaires"]) if (d[k]) ev[k] = d[k];
    if (prevOld[id] && prevOld[id].length) { ev.anciensIds = prevOld[id].slice(-20); stats.anciensIds++; }
    if (d.dateFin) stats.plusieursJours++; if (d.jours) stats.jours++; if (d.periodes) stats.periodes++; if (d.horaires) stats.horaires++; if (d.multiTimes) stats.horairesVariables++;
    if (r.url) ev.link = r.url;
    if (r.cover_url) { ev.photo = r.cover_url; if (r.cover_credit) ev.photoCredit = strip(r.cover_credit).slice(0, 80); }
    seen.set(key, ev); seen.set(id, ev);
    out.push(ev); stats.ok++;
  }
  out.sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  log("Résultat :", JSON.stringify(stats));
  const by = {}; for (const e of out) by[e.category] = (by[e.category] || 0) + 1;
  log("Par catégorie :", JSON.stringify(by));
  log("Gratuits :", out.filter((e) => /^Gratuit/.test(e.price)).length, "— avec photo :", out.filter((e) => e.photo).length);
  if (out.length < 50) { log("Trop peu d'événements : on garde l'ancien fichier"); fs.writeFileSync(REPORT, report.join("\n") + "\n"); return; }
  // source à moitié en panne : on garde l'ancien fichier, complet (voir representations.js)
  if (require("./representations.js").tropPauvre(OUT, out, 0.8, log)) { fs.writeFileSync(REPORT, report.join("\n") + "\n"); return; }
  fs.writeFileSync(OUT, JSON.stringify(out));
  // textes entiers, chargés seulement à l'ouverture d'une fiche (tous les paquets sont réécrits : pas de texte périmé)
  fs.mkdirSync(TEXTES_DIR, { recursive: true });
  let nb = 0; for (let i = 0; i < TEXTES_N; i++) { const b = String(i).padStart(2, "0"), t = textes[b] || {}; nb += Object.keys(t).length; fs.writeFileSync(TEXTES_DIR + "/" + b + ".json", JSON.stringify(t)); }
  log("Textes entiers rangés à part :", nb, "dans", TEXTES_N, "fichiers de", TEXTES_DIR);
  fs.writeFileSync(REPORT, report.join("\n") + "\n");
})();
