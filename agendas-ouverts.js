// Whazup — petits agendas en données ouvertes, absents de nos autres sources (déc. 2026). Licence Ouverte 2.0 pour les deux, source citée sur la fiche.
//  1) Localrun.fr : courses à pied, trails et marches de toute la France. https://www.data.gouv.fr/datasets/6b11c838d5a7449889c99ffc
//  2) Ville de Clermont-Ferrand : agenda officiel, avec heures, tarifs et affiches créditées. https://www.data.gouv.fr/datasets/6a46fe3f5417274350b55a32
// Lancé chaque jour par .github/workflows/tourisme-loin.yml ; écrit agendas-ouverts.json. split-data.js appelle ajouter() : une sortie que
// nous avons déjà n'est pas montrée deux fois, elle est seulement complétée (heure, prix, affiche) quand il lui manque quelque chose.
// Règle : une date qu'on ne sait pas lire sans doute (« sauf… », plusieurs séances) n'est pas publiée.
// POUR ANNULER : supprimer agendas-ouverts.json, puis lancer « Découper les données par ville ».
"use strict";
const fs = require("fs"), REC = require("./recurrence.js");
const OUT = "agendas-ouverts.json", LOIN_KM = 30, PART_MIN = 0.5;
const SOURCES = {
  localrun: { url: "https://localrun.fr/donnees/courses-a-venir.json", lire: lireCourses },
  clermont: { url: "https://opendata.clermontmetropole.eu/api/explore/v2.1/catalog/datasets/agenda-vcf/exports/json", lire: lireClermont },
};
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const propre = (s) => String(s || "").replace(/\s+/g, " ").trim();
const https = (u) => (/^https?:\/\/[^\s"'<>]+$/i.test(String(u || "").trim()) ? String(u).trim().replace(/^http:\/\//i, "https://").slice(0, 300) : "");

function lireCourses(j, auj) {
  const out = [];
  for (const c of (j && j.courses) || []) {
    const d = String(c.date_debut || ""), f = String(c.date_fin || d);
    if (!c.id || !propre(c.nom) || !propre(c.commune) || !ISO.test(d) || !ISO.test(f) || f < d || f < auj || !isFinite(c.latitude) || !isFinite(c.longitude) || (!c.latitude && !c.longitude)) continue;
    const parcours = [...new Set((c.parcours || []).filter((p) => p && p.activite).map((p) => p.activite + (p.distance_km ? " " + String(p.distance_km).replace(".", ",") + " km" : "")))];
    const e = { id: "lr-" + c.id, scene: "sport", category: "Sport", title: propre(c.nom), date: d, time: "", place: propre(c.commune), lat: +c.latitude, lng: +c.longitude, price: "Voir sur place", thumb: "", source: "localrun",
      description: (parcours.length ? "Au programme : " + parcours.join(", ") + ". " : "") + "Horaires, tarifs et inscription : voir la page de la course.", link: https(c.url) };
    if (f > d) { e.dateDebut = d; e.dateFin = e.dateEnd = f; if (d < auj) e.date = auj; }
    out.push(e);
  }
  return out;
}

const RUBRIQUES = [[/concert|recital/, "musique", "Musique"], [/one man|theatre|spectacle|cirque|opera|danse|performance|humour|magie|conte/, "spectacle", "Spectacles"], [/exposition/, "expo", "Expo"], [/visite/, "expo", "Expo"],
  [/festival/, "festival", "Festival"], [/sporti|match|competition/, "sport", "Sport"], [/brocante|vide grenier|braderie/, "marche", "Brocante"], [/marche/, "marche", "Marché"]];
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
function lireClermont(j, auj) {
  const out = [], liste = Array.isArray(j) ? j : [];
  for (const o of liste) {
    const p = o.geo_point_2d || {}, d = String(o.ouverture_datedebut || "").slice(0, 10), f = String(o.ouverture_datefin || d).slice(0, 10), clair = propre(o.ouverture_periodeenclair_libellefr);
    if (!o.id || !propre(o.nom) || o.state !== "PUBLISHED" || !ISO.test(d) || !ISO.test(f) || f < d || f < auj || !isFinite(p.lat) || !isFinite(p.lon) || (!p.lat && !p.lon)) continue;
    // plusieurs jours : seulement une vraie période « du… au… », sans exception ni séances isolées
    if (f > d && (!/^(du|jusqu)/i.test(clair) || /\bsauf\b|variables?|supplementaire|exceptionnel/i.test(fold(clair)) || !/tous les jours|semaine/i.test(o.ouverture_type || ""))) continue;
    const lieu = propre(o.localisation_adresse_nomdulieu), commune = propre(o.localisation_adresse_commune_nom), cat = fold([].concat(o.informationsfeteetmanifestation_categories_item_libellefr || "").join(" "));
    const r = RUBRIQUES.find((x) => x[0].test(cat)) || [0, "festif", "Divers"], h = (x) => (/^\d\d:\d\d/.test(x || "") && !/^00:00/.test(x) ? x.slice(0, 5) : "");
    const debut = h(o.ouverture_horaireouverture), fin = h(o.ouverture_horairefermeture), tarif = propre(o.descriptiontarif_tarifsenclair_libellefr), im = o.illustrations_item_traductionfichiers_item_url || {};
    const e = { id: "cf-" + o.id, scene: r[1], category: r[2], title: propre(o.nom).replace(/\s*\|\s*[^|]+$/, ""), date: d, time: debut, place: [lieu, propre(o.localisation_adresse_adresse1), commune].filter(Boolean).join(", "), lat: +p.lat, lng: +p.lon,
      price: require("./prix.js").prixConditions(tarif), thumb: "", source: "clermont-ferrand", description: propre(o.presentation) || "Voir le site de l'organisateur.",
      link: https([].concat(o.billetterie || [])[0]) || https([].concat(o.informations_moyenscommunication_siteweb || [])[0]) };
    if (f > d) {
      e.dateDebut = d; e.dateFin = e.dateEnd = f; if (d < auj) e.date = auj;
      const js = [].concat(o.ouverture_periodesouvertures_item_ouverturesjournalieres_jour || []).map((x) => JOURS.indexOf(fold(x))).filter((x) => x >= 0);
      if (js.length) e.jours = [...new Set(js)].sort(); else if (/semaine/i.test(o.ouverture_type || "")) continue;   // certains jours seulement, mais lesquels ?
      const n = REC.nextOpening(e, auj); if (!n) continue; e.date = n;
    }
    if (debut && fin && fin > debut) e.horaires = { debut, fin };
    const u = typeof im === "string" ? im : im.url, credit = propre([].concat(o.illustrations_item_copyright_libellefr || [])[0]).slice(0, 60);
    if (https(u) && credit) { e.photo = https(u); e.photoCredit = "Photo : " + credit + " · Ville de Clermont-Ferrand"; }   // sans nom d'auteur, pas de photo
    if (!e.link) delete e.link;
    out.push(e);
  }
  return out;
}

// ---- ajout aux sorties déjà connues (split-data.js) ----
const VIDES = new Set("de du des la le les l d a au aux en et un une sur pour par avec trail course courses marche corrida foulees edition eme spectacle concert".split(" "));
const COURSE = /\b(trail|corrida|courses?( a pied| nature)?|foulees|cross|marathon|semi|10 ?km|urban trail|duathlon|triathlon|backyard|raid|ronde)\b/;
const mots = (t, sans) => new Set(fold(t).split(" ").filter((w) => w.length > 1 && !VIDES.has(w) && !sans.has(w) && !/^20\d\d$/.test(w)));
function memeSortie(e, x) {
  const d = km(+e.lat, +e.lng, +x.lat, +x.lng), course = e.source === "localrun"; if (!(d <= (course ? 8 : 1.5))) return false;
  if (course && x.category !== "Sport" && !COURSE.test(fold(x.title))) return false;
  const sans = new Set(fold(e.place).split(" ")), A = mots(e.title, sans), B = mots(x.title, sans);
  if (!A.size || !B.size) return course ? COURSE.test(fold(x.title)) && d <= 5 : fold(e.title) === fold(x.title);   // « Corrida de Royan » : il ne reste que le genre
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size) >= 0.6;
}
const sansPrix = (p) => !p || /^voir sur place$/i.test(p);
function completerFiche(x, e) {
  let n = 0;
  if (sansPrix(x.price) && !sansPrix(e.price)) { x.price = e.price; n++; }
  if (!x.time && e.time && x.date === e.date && !x.dateFin && !e.dateFin) { x.time = e.time; n++; }
  if (!x.photo && e.photo) { x.photo = e.photo; x.photoCredit = e.photoCredit; n++; }
  if (!x.link && e.link) { x.link = e.link; n++; }
  return n;
}
function ajouter(items, fiches, centres, auj) {
  const n = { ajoutees: 0, dejaLa: 0, completees: 0 }, par = new Map(), cle = (a, o) => Math.floor(a * 5) + "|" + Math.floor(o * 5);
  for (const x of items) if (isFinite(+x.lat) && isFinite(+x.lng) && !/^(Bar|À voir)$/.test(x.category)) { const k = cle(+x.lat, +x.lng); if (!par.has(k)) par.set(k, []); par.get(k).push(x); }
  const ouvert = (x, d) => (REC.hasRecurrence(x) ? !!REC.isOpenOn(x, d) : x.date === d);
  for (const f of fiches || []) {
    if ((f.dateFin || f.date) < auj) continue;
    const e = Object.assign({ createdAt: Date.now() }, f); let best = null;
    for (const k in centres) { const d = km(e.lat, e.lng, centres[k][0], centres[k][1]); if (!best || d < best.d) best = { k, d }; }
    if (!best) continue;
    const a = Math.floor(e.lat * 5), o = Math.floor(e.lng * 5); let deja = null;
    for (let i = -1; i <= 1 && !deja; i++) for (let j = -1; j <= 1 && !deja; j++) deja = (par.get((a + i) + "|" + (o + j)) || []).find((x) => x.source !== e.source && ouvert(x, e.date) && memeSortie(e, x)) || null;
    if (deja) { n.dejaLa++; if (completerFiche(deja, e)) n.completees++; continue; }
    e.city = best.k; if (best.d > LOIN_KM) e.loin = 1;   // rangée comme les sorties loin de nos villes (tourisme-loin.js)
    items.push(e); n.ajoutees++;
  }
  return n;
}

async function main() {
  let prec = {}; try { prec = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch (e) {}
  const auj = REC.parisToday(0), neuf = {}; let pannes = 0;
  for (const [nom, s] of Object.entries(SOURCES)) {
    const avant = (prec[nom] || []).filter((e) => (e.dateFin || e.date) >= auj), vus = new Map(avant.map((e) => [e.id, e.createdAt])); let l = null, err = "";
    try { const r = await fetch(s.url, { headers: { "User-Agent": "whazup-sync/1.0 (+https://whazup.fr)" }, signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error("HTTP " + r.status); l = s.lire(await r.json(), auj); } catch (e) { err = e.message; }
    if (l && !l.length) err = "aucune sortie lue"; else if (l && l.length < avant.length * PART_MIN) err = l.length + " sorties au lieu de " + avant.length;
    if (err) { pannes++; console.error(nom, ": on garde la veille (" + avant.length + ") —", err); neuf[nom] = avant; continue; }   // une source en panne ne vide pas le site
    neuf[nom] = l.map((e) => Object.assign(e, { createdAt: vus.get(e.id) || Date.now() })); console.log(nom, ":", l.length, "sorties");
  }
  fs.writeFileSync(OUT, JSON.stringify(neuf, null, 0) + "\n");
  if (pannes === Object.keys(SOURCES).length) process.exitCode = 1;
}
module.exports = { lireCourses, lireClermont, memeSortie, ajouter };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
