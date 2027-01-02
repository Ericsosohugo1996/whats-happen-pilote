// Sorties OpenAgenda DÉJÀ COMMENCÉES et qui continuent (expos, pièces, marchés de Noël…).
// Avant : openagenda-sync.js ne lisait que les sorties dont la PREMIÈRE date est à venir ; une expo de trois semaines
// disparaissait donc du site dès le lendemain de son premier jour.
// Maintenant : on lit aussi celles dont la première date est passée et la dernière à venir, avec leurs vrais jours
// d'ouverture (modèle de recurrence.js, déjà compris par split-data.js et par l'appli).
// L'identifiant reste celui du premier jour (oa-<uid>-<premier jour>) : un favori posé le premier jour est retrouvé.
// Pour annuler : retirer la ligne fetchEnCours dans openagenda-sync.js.
"use strict";
const fs = require("fs");
const { prixConditions } = require("./prix.js"); // « Gratuit pour les -12 ans, 8 € » n'est pas « Gratuit »
const FICHE = require("./openagenda-fiche.js"); // prix écrit dans le texte complet, lien de la billetterie
const { droitsOuverts } = require("./textes-organisateur.js"); // source et licence des textes repris
const { etat } = require("./openagenda-etat.js"); // « Complet » et « Annulé » cochés par l'organisateur
const REC = require("./recurrence.js");
const { fuseauVille, parts } = require("./fuseaux.js"); // outre-mer : heure du lieu
const { etaler, joursDe } = require("./representations.js");
const ODS = "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda/records";
const JOUR = 86400000;
const MAX_DUREE = 400;      // jours entre la première et la dernière date : au-delà, c'est une activité permanente
const MAX_SANS_MAJ = 400;   // jours sans mise à jour de la fiche : trop vieux pour être sûr
const MAX_PERIODES = 40;
// cours à l'année, appels à candidature, dons du sang, fiches d'essai : pas des sorties
const PAS_UNE_SORTIE = /^tests?\b|\btest expo|\bcours (de|d|du|a|en|hebdo|collectif)|sans engagement|appel a (creation|candidature|projet|participation|benevole)|\bdons? (de|du) sang|\binscriptions?\b|\breunion|\bpermanences?\b|que choisir|\bvirtuel(le)?s?\b|aide aux devoirs|soutien scolaire|ecrivain public|acces aux droits|parler francais/;

function lireSeances(r) {
  try { const t = typeof r.timings === "string" ? JSON.parse(r.timings) : r.timings; return Array.isArray(t) ? t : []; } catch (e) { return []; }
}
// « Marché de Patay - Mardi » : la source l'annonce ouvert tous les jours ; on croit le jour écrit dans le titre
const SEMAINE = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
function joursDuTitre(t) { return /\bmarche\b/.test(t) ? SEMAINE.map((n, i) => (new RegExp("\\b" + n + "s?\\b").test(t) ? i : -1)).filter((i) => i >= 0) : []; }

// ---- la même sortie, déjà donnée par un autre robot (Ticketmaster, tourisme, Paris…) ----
const VIDES = new Set("le la les de des du d l un une et a au aux en sur pour par avec the of spectacle concert exposition expo marche theatre comedie soiree visite atelier festival tournee paris".split(" "));
const mots = (fold, x) => fold(x).split(/[^a-z0-9]+/).filter(Boolean);
// « Big Mother - Théâtre des Béliers Parisiens, Paris » -> « Big Mother » : la fin est retirée si c'est le nom du lieu
function motsDuTitre(fold, titre, lieu) {
  const l = new Set(mots(fold, lieu)), parts = String(titre).split(/\s[-–—|]\s/);
  while (parts.length > 1 && mots(fold, parts[parts.length - 1]).every((w) => l.has(w) || VIDES.has(w))) parts.pop();
  const tous = mots(fold, parts.join(" ")), forts = tous.filter((w) => !VIDES.has(w));
  const m = new Set(forts.length ? forts : tous);
  m.seul = parts.length === 1; m.debut = mots(fold, parts[0]).join(" "); // « Le Schpountz » / « Le Schpountz - de Marcel Pagnol »
  return m;
}
function memeTitre(a, b) {
  if (!a.size || !b.size) return false;
  if ((a.seul || b.seul) && a.debut === b.debut) return true;
  let n = 0; for (const w of a) if (b.has(w)) n++;
  return n / (a.size + b.size - n) >= 0.7 || (n >= 2 && n === Math.min(a.size, b.size));
}
const FICHIERS = ["ticketmaster-events.json", "datatourisme-events.json", "paris-events.json", "shotgun-events.json", "noel-opendata.json"];
function voisins(fold, dejaPris, lire) {
  const cases = new Map(), pas = 0.01;
  const ajoute = (e) => {
    const la = +e.lat, ln = +e.lng; if (!isFinite(la) || !isFinite(ln) || !e.title) return;
    const k = Math.round(la / pas) + "|" + Math.round(ln / pas); if (!cases.has(k)) cases.set(k, []);
    cases.get(k).push({ e, la, ln, m: motsDuTitre(fold, e.title, e.place || "") });
  };
  dejaPris.forEach(ajoute);
  for (const f of FICHIERS) { let l = lire(f); if (l && !Array.isArray(l)) l = l.events; if (Array.isArray(l)) l.forEach(ajoute); }
  const cherche = (o) => {
    const m = motsDuTitre(fold, o.title, o.place), a = Math.round(o.lat / pas), b = Math.round(o.lng / pas), out = [];
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const x of cases.get((a + i) + "|" + (b + j)) || [])
      if (Math.abs(x.la - o.lat) < 0.004 && Math.abs(x.ln - o.lng) < 0.006 && memeTitre(m, x.m)) out.push(x.e);
    return out;
  };
  cherche.ajoute = ajoute;
  return cherche;
}

// dates, jours, horaires et prochain jour d'ouverture ; null si tout est passé ou trop loin
// opt.semaine : seulement ces jours-là ; opt.couvert(jour) : vrai si un autre robot montre déjà la sortie ce jour-là
function calendrier(seances, nowIso, limite, parisParts, opt) {
  opt = opt || {};
  const maintenant = Date.parse(nowIso), auj = parisParts(nowIso).date;
  const fut = [];
  for (const t of seances) {
    if (!t || !t.begin || !(Date.parse(t.end || t.begin) > maintenant)) continue;
    const a = parisParts(t.begin), b = parisParts(t.end || t.begin); if (!a || !b) continue;
    const x = { d: a.date, t: a.time, ed: b.date < a.date ? a.date : b.date, et: b.time };
    if (x.ed === REC.addDays(x.d, 1) && x.et <= "06:00") x.ed = x.d; // soirée qui finit après minuit : un seul jour
    fut.push(x);
  }
  if (!fut.length) return null;
  fut.sort((x, y) => (x.d + x.t).localeCompare(y.d + y.t));
  const jours = new Set();
  // une nuit commencée hier et encore en cours garde son jour de départ, déjà passé : on ne la compte pas
  for (const x of fut) for (let d = x.d > auj ? x.d : auj, n = 0; d <= x.ed && n < 500; n++, d = REC.addDays(d, 1)) jours.add(d);
  if (opt.semaine && opt.semaine.length) for (const d of [...jours]) if (!opt.semaine.includes(REC.dow(d))) jours.delete(d);
  if (opt.couvert) {
    const proches = [...jours].filter((d) => d <= limite), pris = proches.filter(opt.couvert);
    // expo ou marché surtout montré ailleurs : les jours d'ouverture diffèrent un peu selon les sources, on ne répète pas.
    // Spectacle, concert : ses autres dates sont de vraies séances, on les garde toutes (corrigé le 22/12/2026).
    if (!opt.garderReste && pris.length && pris.length * 2 >= proches.length) return null;
    for (const d of pris) jours.delete(d);
  }
  if (!jours.size) return null;
  const dates = [...jours].sort(), premier = dates[0], dernier = dates[dates.length - 1];
  if (premier > limite) return null;
  const out = { date: premier };
  if (premier !== dernier) {
    out.dateDebut = premier; out.dateFin = dernier; out.dateEnd = dernier;
    const periodes = REC.compress(dates), sem = [...new Set(dates.map(REC.dow))].sort((a, b) => a - b);
    let regulier = sem.length < 7 && periodes.length > 1;
    for (let d = premier; regulier && d <= dernier; d = REC.addDays(d, 1)) if (sem.includes(REC.dow(d)) && !jours.has(d)) regulier = false;
    if (sem.length < 7) out.jours = sem;
    // trop de périodes : on garde les prochaines seulement (dates exactes), plutôt qu'une période approximative
    if (periodes.length > 1 && !regulier) {
      out.periodes = periodes.slice(0, MAX_PERIODES);
      out.dateFin = out.dateEnd = out.periodes[out.periodes.length - 1][1];
    }
  }
  const hs = new Set(fut.map((x) => x.t + "-" + x.et));
  if (hs.size === 1 && fut[0].t >= "06:00" && fut[0].et < "23:55" && fut[0].ed === fut[0].d) out.horaires = { debut: fut[0].t, fin: fut[0].et };
  const s = fut.find((x) => x.d === premier);
  out.time = s && s.t >= "06:00" ? s.t : "";
  return out;
}

// une fiche du jeu de données -> un événement du site ; sinon le nom de la raison
function convertir(r, ctx) {
  const { cities, km, strip, fold, parisParts, classifyAll, texteEntier, maxKm, joursAvance, nowIso, prev, ailleurs } = ctx;
  const title = strip(r.title_fr || ""); if (!title) return "sans titre";
  const et = etat(r.status, r.originagenda_uid); if (et === "retirer") return "annulée ou reportée";
  if (PAS_UNE_SORTIE.test(fold(title).replace(/['’]/g, " "))) return "pas une sortie";
  const now = Date.parse(nowIso);
  if ((Date.parse(r.lastdate_end) - Date.parse(r.firstdate_begin)) / JOUR > MAX_DUREE) return "permanente";
  if (r.updatedat && (now - Date.parse(r.updatedat)) / JOUR > MAX_SANS_MAJ) return "fiche ancienne";
  const co = r.location_coordinates || {}, lat = +(co.lat != null ? co.lat : NaN), lng = +(co.lon != null ? co.lon : NaN);
  if (!isFinite(lat) || !isFinite(lng) || (!lat && !lng)) return "hors villes";
  let best = null;
  for (const c of cities) { const d = km(c.lat, c.lng, lat, lng); if (!best || d < best.d) best = { c, d }; }
  if (!best || best.d > maxKm) return "hors villes";
  const kw = Array.isArray(r.keywords_fr) ? r.keywords_fr : String(r.keywords_fr || "").split(/[,;|]/);
  const cl = classifyAll(title, kw); if (!cl) return "bruit";
  const place = [r.location_name, r.location_address].map((x) => String(x || "").trim()).filter(Boolean).join(", ");
  const seances = lireSeances(r), limite = parisParts(new Date(now + joursAvance * JOUR)).date, tz = fuseauVille(best.c.key);
  const local = tz ? (x) => parts(x, tz) : parisParts;
  const opt = { semaine: joursDuTitre(fold(title)), garderReste: !/^(Expo|Marché|Brocante|Festival)$/.test(cl[1]) };
  if (!calendrier(seances, nowIso, limite, local, opt)) return "pas dans la période";
  const memes = ailleurs ? ailleurs({ title, lat, lng, place: place + " " + (r.location_city || "") }) : [];
  if (memes.length) opt.couvert = (d) => memes.some((e) => REC.isOpenOn(e, d));
  const cal = calendrier(seances, nowIso, limite, local, opt);
  if (!cal) return "déjà montrée par un autre robot";
  const debut = parisParts(r.firstdate_begin); if (!debut) return "sans date";
  const id = "oa-" + r.uid + "-" + debut.date, cond = strip(r.conditions_fr || "");
  const { date, time, ...recurrence } = cal;
  const o = Object.assign({
    id, scene: cl[0], city: best.c.key, category: cl[1], title, date, time,
    place,
    lat, lng, price: prixConditions(cond),
    thumb: "", source: "openagenda", createdAt: prev[id] || Date.parse(r.firstdate_begin),
    description: texteEntier(strip(r.description_fr || "")) || "Sortie près de chez vous",
  }, recurrence);
  if (tz) o.heureLocale = true; // déjà à l'heure du lieu : fiabilite.js ne la convertit pas une seconde fois
  if (r.canonicalurl) o.link = r.canonicalurl;
  if (et) o.etat = et;
  FICHE.completer(o, r.longdescription_fr, r.registration, droitsOuverts(r));
  const im = typeof r.image === "string" ? r.image : (r.image && r.image.url) || ""; if (im) { o.photo = im; o.photoCredit = "OpenAgenda"; }
  return o;
}

// l'horaire change selon le jour (samedi 17 h 45, dimanche 16 h) : une fiche par horaire, pour que l'heure affichée soit
// toujours vraie. Avant, l'heure de la prochaine séance était montrée pour tous les autres jours (corrigé le 22/12/2026).
function deplier(o, r, ctx) {
  if (!o.dateFin) return [o];
  const tz = fuseauVille(o.city), local = tz ? (x) => parts(x, tz) : ctx.parisParts, now = Date.parse(ctx.nowIso);
  const jours = new Set(joursDe(o)), l = [];
  for (const s of lireSeances(r)) {
    if (!s || !s.begin || !(Date.parse(s.end || s.begin) > now)) continue;
    const a = local(s.begin), b = local(s.end || s.begin); if (a && b && jours.has(a.date)) l.push({ d: a.date, t: a.time, et: b.time });
  }
  const connus = new Set(l.map((x) => x.d));
  if (connus.size < jours.size) return [Object.assign({}, o, o.horaires ? {} : { time: "" })]; // une seule longue séance : pas d'heure sûre
  return etaler(o, l);
}

async function lirePage(where, offset, sleep) {
  const q = new URLSearchParams({ where, limit: "100", offset: String(offset), order_by: "uid" });
  for (let k = 0; k < 3; k++) {
    try {
      const res = await fetch(ODS + "?" + q, { headers: { "User-Agent": "whazup-sync/1.0 (+https://whazup.fr)" }, signal: AbortSignal.timeout(20000) });
      if (res.ok) return await res.json();
    } catch (e) {}
    await sleep(1500);
  }
  return null;
}
// dejaPris : événements déjà gardés par le reste du robot (une même fiche OpenAgenda n'est jamais ajoutée deux fois)
async function fetchEnCours(ctx, dejaPris, seen) {
  const { log, sleep, fold, nowIso, parisParts } = ctx;
  const auj = parisParts(nowIso).date, uid = (id) => (/^oa-(.+)-\d{4}-\d{2}-\d{2}$/.exec(String(id)) || [])[1];
  const uids = new Set(dejaPris.map((e) => uid(e.id)).filter(Boolean));
  const lire = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } };
  ctx = Object.assign({}, ctx, { ailleurs: voisins(fold, dejaPris, ctx.lire || lire) });
  const where = "firstdate_begin < date'" + auj + "' AND lastdate_end >= date'" + auj + "'";
  const out = [], raisons = {}; let lus = 0, total = 0, erreurs = 0;
  for (let offset = 0; offset < 9900; offset += 100) {
    const j = await lirePage(where, offset, sleep);
    if (!j) { erreurs++; if (erreurs > 2) break; continue; }
    total = j.total_count || total;
    const list = j.results || [];
    for (const r of list) {
      lus++;
      let o = uids.has(String(r.uid)) ? "déjà présente" : convertir(r, ctx);
      if (typeof o !== "string") {
        const k = fold(o.title) + "|" + o.date + "|" + o.lat.toFixed(3);
        if (seen.has(k)) o = "déjà présente"; else { seen.add(k); uids.add(String(r.uid)); for (const x of deplier(o, r, ctx)) { out.push(x); ctx.ailleurs.ajoute(x); } continue; }
      }
      raisons[o] = (raisons[o] || 0) + 1;
    }
    if (list.length < 100 || offset + 100 >= total) break;
    await sleep(150);
  }
  log("Sorties en cours — trouvées :", total, "— lues :", lus, "— gardées :", out.length, "— pages en erreur :", erreurs, "— écartées :", JSON.stringify(raisons));
  return out;
}
module.exports = { fetchEnCours, convertir, deplier, calendrier, voisins, lireSeances, joursDuTitre, PAS_UNE_SORTIE, MAX_DUREE };
