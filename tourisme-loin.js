// Whazup — sorties officielles DATAtourisme loin de nos villes (Royan, Montluçon, Chamonix, Bergerac, Saint-Quentin…).
// Le robot Cloudflare (datatourisme-sync-worker.next.js) ne garde que les sorties à 30 km au plus d'une ville Whazup. Le même fichier
// officiel, déjà téléchargé chaque nuit (licence ouverte), en contient des milliers d'autres : ce robot-ci garde celles-là.
// Lancé chaque jour par .github/workflows/tourisme-loin.yml ; écrit tourisme-loin.json, rangé ensuite par split-data.js dans data/events-loin/.
// Elles ne servent qu'à la recherche par commune et à « autour de moi » (data-loader.js) : les pages des villes ne s'alourdissent pas.
// Les règles de lecture (périodes, rubriques, identifiants) sont celles du robot Cloudflare, relues dans son fichier : une seule version.
// POUR ANNULER : supprimer tourisme-loin.json, puis lancer « Découper les données par ville ».
"use strict";
const fs = require("fs"), path = require("path");
const OUT = "tourisme-loin.json";
const PO = require("./prix-officiels.js");   // prix écrits en toutes lettres, pour toutes les sorties officielles
const URL_FMA = "https://www.data.gouv.fr/api/1/datasets/r/2c6023f2-ffce-4c1a-9728-bdc020e463b5";
const MIN_KM = 30;       // en dessous, le robot Cloudflare s'en occupe (RAYON_LARGE_KM)
const JOURS = 60;        // comme OpenAgenda
const MAX_DEMANDES = 700;   // demandes à l'API officielle (1 000 par heure au plus, tous robots réunis)
const MAX_MINUTES = 40;      // l'API met 2 à 3 secondes par page ; cette lecture se fait à part, sans bloquer les autres robots
const MIN_LIGNES = 100000;   // le fichier normal en a plus de 150 000 : en dessous, il est incomplet
const PART_MIN = 0.6;        // moins de 60 % de la veille : panne d'un fournisseur, on garde le fichier de la veille

function reglesDuRobot() {
  const src = fs.readFileSync(path.join(__dirname, "datatourisme-sync-worker.next.js"), "utf8").replace("export default {", "const __robot = {");
  return new Function(src + "\nreturn { parseCsvRecord, parsePeriods, applyPeriods, sceneFor, categoryFor, idFromUri, addDays, parisIso, haversineKm, CITIES_COORDS, TICKET_RE, API_BASE, recurrenceFromApi, nextOpening, pickTime, priceFromApi, pickPhoto, pickLink, RAYON_LARGE_KM, MAX_DESCRIPTION_LEN };")();
}

// « nom#https://site<>https://facebook… | … » : la billetterie d'abord, puis le site, puis un réseau social
function lienDe(contacts, TICKET_RE) {
  const l = String(contacts || "").split(/<>|\||#/).map((x) => x.trim()).filter((x) => /^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+$/i.test(x));
  const social = (x) => /facebook\.|instagram\.|twitter\.|\/\/(www\.)?x\.com|tiktok\.|youtube\.|linkedin\./i.test(x);
  const lien = l.find((x) => TICKET_RE.test(x) && !social(x)) || l.find((x) => !social(x)) || l[0] || "";
  return { lien: lien.replace(/^http:\/\//i, "https://").slice(0, 300), billet: !!lien && !social(lien) && TICKET_RE.test(lien) };
}
function couper(t, n) {
  t = String(t || "").replace(/\s+/g, " ").trim(); if (t.length <= n) return t;
  const c = t.slice(0, n), p = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? "));
  return (p >= n * 0.6 ? c.slice(0, p + 1) : c.slice(0, c.lastIndexOf(" "))) + " …";
}

// une ligne du fichier officiel -> une fiche, ou null (trop près, passée, trop lointaine, sans position)
function fiche(f, R, auj, veille) {
  const title = (f[0] || "").trim(), lat = parseFloat(f[2]), lng = parseFloat(f[3]), uri = f[14] || "";
  if (!title || !uri || !isFinite(lat) || !isFinite(lng) || (!lat && !lng)) return null;
  const periods = R.parsePeriods(f[6], auj); if (!periods.length || periods[0][0] > R.addDays(auj, JOURS)) return null;
  let best = null;
  for (const k in R.CITIES_COORDS) { const c = R.CITIES_COORDS[k], d = R.haversineKm(lat, lng, c.lat, c.lng); if (!best || d < best.d) best = { k, d }; }
  if (best.d <= MIN_KM) return null;
  const commune = ((f[5] || "").split("#")[1] || "").trim(); if (!commune) return null;   // sans commune, on ne saurait pas dire où c'est
  const adresse = (f[4] || "").trim(), description = couper(f[13], R.MAX_DESCRIPTION_LEN), id = R.idFromUri(uri), avant = veille.get(id);
  const ev = {
    id, scene: R.sceneFor(title, description, f[1]), city: best.k, category: R.categoryFor(title, description, f[1]), title, date: periods[0][0], time: "",
    place: adresse ? adresse + ", " + commune : commune, lat, lng, price: "Voir sur place", thumb: "", source: "datatourisme",
    createdAt: (avant && avant.createdAt) || Date.parse(f[10]) || Date.now(),
    description: description || "Événement importé depuis DataTourisme (licence ouverte, ADN Tourisme).", loin: 1,
  };
  if (!R.applyPeriods(ev, periods, auj)) return null;
  const { lien, billet } = lienDe(f[11], R.TICKET_RE); if (lien) { ev.link = lien; if (billet) ev.ticket = true; }
  return ev;
}

// lit le fichier au fil de l'eau (plus de 100 Mo) ; un retour à la ligne entre guillemets fait partie du texte
async function lire(flux, surLigne) {
  const dec = new TextDecoder("utf-8"); let reste = "";
  const vider = (fin) => {
    let debut = 0, de = 0, impair = false, nl;
    while ((nl = reste.indexOf("\n", de)) >= 0) {
      for (let i = reste.indexOf('"', de); i >= 0 && i < nl; i = reste.indexOf('"', i + 1)) impair = !impair;
      de = nl + 1;
      if (!impair) { surLigne(reste.slice(debut, nl).replace(/\r$/, "")); debut = de; }
    }
    reste = reste.slice(debut);
    if (fin && reste.trim()) surLigne(reste);
  };
  for await (const m of flux) { reste += dec.decode(m, { stream: true }); vider(false); }
  reste += dec.decode(); vider(true);
}

async function extraire(flux, auj, veille) {
  const R = reglesDuRobot(), vus = new Set(), out = []; let n = -1;
  await lire(flux, (l) => {
    if (!l || ++n === 0) return;
    const f = R.parseCsvRecord(l); if (vus.has(f[14])) return;
    const e = fiche(f, R, auj, veille); if (e) { vus.add(f[14]); out.push(e); }
  });
  return { lignes: Math.max(0, n), fiches: out.sort((a, b) => (a.id < b.id ? -1 : 1)) };   // ordre stable : seules les vraies nouveautés changent le fichier
}

// ce que l'API avait donné la veille (heure, jours, prix, photo) : gardé, au cas où elle ne réponde pas aujourd'hui
function reprendre(e, avant, R, auj) {
  if (!avant) return;
  for (const k of ["photo", "photoCredit", "phone"]) if (avant[k] && !e[k]) e[k] = avant[k];
  if (avant.price && avant.price !== "Voir sur place") e.price = avant.price;
  if (avant.horaires) e.horaires = avant.horaires;
  if (avant.jours && !e.jours) { e.jours = avant.jours; const n = R.nextOpening(e, auj); if (n) e.date = n; }
  if (e.horaires && e.horaires.debut) e.time = e.horaires.debut; else if (avant.time && avant.date === e.date) e.time = avant.time;
}

// complète une fiche avec la réponse de l'API officielle : jours et heures d'ouverture, prix, photo créditée, téléphone (mêmes règles que le robot Cloudflare)
function completer(e, o, R, auj) {
  if (Array.isArray(o.takesPlaceAt)) {
    const rec = R.recurrenceFromApi(o.takesPlaceAt, auj);
    if (rec) {
      if (rec.jours) e.jours = rec.jours; else delete e.jours;
      if (rec.horaires) e.horaires = rec.horaires; else delete e.horaires;
      const avant = e.date, n = R.nextOpening(e, auj); if (n) e.date = n;
      if (e.date !== avant) e.time = "";   // l'heure d'un autre jour n'est pas sûre
      if (e.horaires && e.horaires.debut) e.time = e.horaires.debut;
    }
    if (!e.time) e.time = R.pickTime(o.takesPlaceAt, e.date, auj) || "";
  }
  e.price = R.priceFromApi(o) || PO.prixOffres(o, auj) || "Voir sur place";
  const ph = R.pickPhoto(o); if (ph) { e.photo = ph.url; if (ph.credit) e.photoCredit = ph.credit; else delete e.photoCredit; }
  const c = R.pickLink(o); if (c.phone) e.phone = c.phone;
  if (!e.link && c.link) { e.link = c.link; if (c.ticket) e.ticket = true; }
}

// la fiche d'un objet de l'API : nos identifiants viennent de la fin de l'adresse « uri » (comme dans dt-photos.js), pas du champ « uuid »
function ficheDe(o, par) {
  for (const v of [o.uri, o.uuid, o.id, o["@id"]]) { const e = par.get(String(v || "").split("/").pop().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60)); if (e) return e; }
  return null;
}

// lit toutes les sorties à venir de l'API (100 par page, environ 450 demandes sur les 1 000 permises par heure). Sans clé ou en cas de panne : rien ne change.
async function parApi(fiches, R, auj, cle, aller = fetch, attendre = (ms) => new Promise((r) => setTimeout(r, ms)), ecrits = {}) {
  const n = { demandes: 0, completees: 0, echecs: 0 }, par = new Map(fiches.map((e) => [e.id.slice(3), e])); if (!cle) return n;
  const debut = Date.now(), base = R.API_BASE + "?page_size=100&fields=uri,uuid,id,label,takesPlaceAt,hasMainRepresentation,hasContact,offers&filters=type[eq]=EntertainmentAndEvent AND takesPlaceAt.endDate[gt]=" + R.addDays(auj, -1);
  for (let p = 1, total = 1; p <= total && n.demandes < MAX_DEMANDES && n.echecs < 6 && Date.now() - debut < MAX_MINUTES * 60000;) {
    n.demandes++;
    let j = null; try { const r = await aller(base + (p > 1 ? "&page=" + p : ""), { headers: { "X-API-Key": cle, Accept: "application/json" } }); if (r.ok) j = await r.json(); else n.erreur = "HTTP " + r.status; } catch (e) { n.erreur = e.message; }
    if (!j) { n.echecs++; await attendre(5000); continue; }
    total = (j.meta && j.meta.total_pages) || 1; n.pages = p + " sur " + total; p++;
    for (const o of j.objects || []) {
      if (o && !n.exemple) n.exemple = { uri: o.uri, uuid: o.uuid, id: o.id };   // rien que des identifiants, pour le journal
      const e = o && ficheDe(o, par), ecrit = o && PO.prixOffres(o, auj);
      if (ecrit && o.uri) ecrits[String(o.uri).split("/").pop()] = ecrit;   // nos identifiants viennent de la fin de « uri »
      if (e) { completer(e, o, R, auj); n.completees++; }
    }
    await attendre(120);
  }
  return n;
}

// l'API répond (plus de 10 pages) mais rien ne correspond : les identifiants ont changé, il faut le savoir
function muette(n) { return n.demandes - n.echecs > 10 && !n.completees; }

// pourquoi ne pas publier ce résultat (chaîne vide : tout va bien)
function refus(r, avant) {
  if (r.lignes < MIN_LIGNES) return "fichier officiel incomplet (" + r.lignes + " lignes)";
  if (avant && r.fiches.length < avant * PART_MIN) return "beaucoup moins de sorties que la veille (" + r.fiches.length + " au lieu de " + avant + ")";
  return "";
}

async function main() {
  let prec = []; try { prec = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch (e) {}
  const auj = reglesDuRobot().parisIso(0), local = process.argv[2];   // un fichier déjà téléchargé peut être donné, pour les essais
  let flux;
  if (local) flux = fs.createReadStream(local);
  else { const r = await fetch(URL_FMA, { headers: { "User-Agent": "whazup-sync/1.0 (+https://whazup.fr)" } }); if (!r.ok) throw new Error("HTTP " + r.status); flux = r.body; }
  const r = await extraire(flux, auj, new Map(prec.map((e) => [e.id, e])));
  const non = refus(r, prec.filter((e) => (e.dateFin || e.date) >= auj).length);
  if (non) { console.error("Rien n'est changé :", non); process.exitCode = 1; return; }
  const R = reglesDuRobot(), avant = new Map(prec.map((e) => [e.id, e]));
  for (const e of r.fiches) reprendre(e, avant.get(e.id), R, auj);
  const ecrits = {}, api = await parApi(r.fiches, R, auj, process.env.DATATOURISME_API_KEY, undefined, undefined, ecrits), avec = (f) => r.fiches.filter(f).length;
  console.log("API officielle :", JSON.stringify(api), "| avec une heure :", avec((e) => e.time), "| un prix :", avec((e) => e.price !== "Voir sur place"), "| une photo :", avec((e) => e.photo));
  // lecture coupée en route : les prix de la veille complètent ceux du jour
  const complet = api.demandes > 10 && !api.echecs && /^(\d+) sur \1$/.test(api.pages || ""), prix = complet ? ecrits : { ...PO.charger(), ...ecrits };
  fs.writeFileSync(PO.FICHIER, JSON.stringify(prix, Object.keys(prix).sort(), 0).replace(/","/g, '",\n"') + "\n");
  console.log("prix écrits en toutes lettres :", Object.keys(ecrits).length, complet ? "" : "(lecture incomplète, ceux de la veille gardés)");
  fs.writeFileSync(OUT, "[" + r.fiches.map((e) => JSON.stringify(e)).join(",\n") + "]\n");
  console.log("lignes lues :", r.lignes, "| sorties à plus de", MIN_KM, "km de nos villes, dans les", JOURS, "jours :", r.fiches.length, "| communes :", new Set(r.fiches.map((e) => e.place.split(", ").pop())).size);
  if (muette(api)) { console.error("::error::L'API officielle répond, mais aucune fiche n'est reconnue : voir « exemple » ci-dessus."); process.exitCode = 1; }   // les sorties sont écrites quand même ; le passage est marqué en échec
}
module.exports = { reglesDuRobot, lienDe, fiche, extraire, reprendre, completer, parApi, muette, refus, MIN_KM, JOURS };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
