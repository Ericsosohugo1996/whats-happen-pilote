// Robot « Photos vérifiées des lieux touristiques »
// Pour chaque lieu touristique (monument, château, église, musée, place, plage, jardin, site naturel…), cherche une VRAIE
// photo libre de droits de CE lieu, et la garde seulement si elle est vérifiée :
//   1. étiquettes OpenStreetMap du lieu lui-même (wikimedia_commons, wikidata → image P18, image sur Commons) ;
//   2. Wikidata : élément géolocalisé à moins de 300 m (2 km pour les lieux dont la position est approximative)
//      avec une image (P18) et un nom qui correspond ;
//   3. Wikimedia Commons : photo géolocalisée à moins de 100 m (300 m pour les grands sites : plages, parcs…)
//      dont le titre ou la description contient un mot distinctif du nom du lieu ;
//   4. photo DATAtourisme déjà connue (dt-photos.json) ;
//   5. en dernier recours, Mapillary (CC BY-SA), si une clé MAPILLARY_TOKEN est fournie : photo à 8-60 m, orientée vers le lieu.
// Contrôles : jamais une photo d'une autre ville (distance), jamais la même photo pour deux lieux différents (sauf même site).
// Pour chaque photo : source, auteur, licence, lien. Résultat : data/photos-verifiees/<ville>.json (fichiers NOUVEAUX ;
// aucun fichier de données des autres robots n'est modifié). Rapport lisible : data/photos-verifiees/_rapport.txt
//
// Variables : VILLES=ram,paris (sinon : lot suivant de toute la France, LOT villes par passage), LOT=6,
//             DUREE_MAX_MIN=40, MAPILLARY_TOKEN (facultatif).
// Limites respectées : 1 requête à la fois, ~4 par seconde au plus vers Wikimedia (et maxlag), 1 par seconde vers
// le service de requêtes Wikidata, 1 requête Overpass par ville avec une pause ; arrêt propre avant la limite de temps.
const fs = require("fs");
const path = require("path");
const R = require("./photo-regles.js");

const OUT_DIR = "data/photos-verifiees";
const UA = "WhazupPhotoBot/2.0 (https://whazup.fr; photos verifiees des lieux)";
const COMMONS = "https://commons.wikimedia.org/w/api.php";
const WIKIDATA = "https://www.wikidata.org/w/api.php";
const SPARQL = "https://query.wikidata.org/sparql";
const OVERPASS = (process.env.OVERPASS || "https://overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter,https://overpass.private.coffee/api/interpreter").split(",");
const LOT = parseInt(process.env.LOT || "6", 10);
const T0 = Date.now(), MAX_MS = parseFloat(process.env.DUREE_MAX_MIN || "40") * 60000;
const TIME_UP = () => Date.now() - T0 > MAX_MS;
const RETRY_DAYS = 60;
const TODAY = new Date().toISOString().slice(0, 10);
const BAD_FILE = /\b(logo|blason|armoiries|coat of arms|drapeau|flag|carte|map|plan|locator|icon|plaque|panneau|sign|schema|diagram|affiche|poster|timbre|stamp|billet|ticket|cadastre|gravure|engraving|lithograph|tableau|painting|dessin|drawing|postcard|carte postale)\b/i;

// ---------- outils ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = {};
async function polite(host, gap) { const t = Date.now() - (last[host] || 0); if (t < gap) await sleep(gap - t); last[host] = Date.now(); }
async function getJson(url, opts, host, gap) {
  for (let i = 0; i < 4; i++) {
    await polite(host, gap);
    try {
      const r = await fetch(url, Object.assign({ headers: { "User-Agent": UA, "Api-User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(25000) }, opts || {}));
      if (r.status === 429 || r.status === 503) { await sleep(5000 * (i + 1)); continue; }
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      if (j && j.error && j.error.code === "maxlag") { await sleep(5000 * (i + 1)); continue; }
      return j;
    } catch (e) { if (i === 3) throw e; await sleep(1500 * 2 ** i); }
  }
  return null;
}
const wm = (params) => getJson(COMMONS + "?" + params + "&format=json&formatversion=2&maxlag=5", null, "commons", 250);
const wd = (params) => getJson(WIKIDATA + "?" + params + "&format=json&formatversion=2&maxlag=5", null, "wikidata", 250);
const sparql = (q) => getJson(SPARQL + "?format=json&query=" + encodeURIComponent(q), { headers: { "User-Agent": UA, Accept: "application/sparql-results+json" }, signal: AbortSignal.timeout(25000) }, "sparql", 1100);
let WD_DOWN = false;   // Wikidata en erreur pendant ce lieu : ne pas le marquer « rien trouvé »
let LOG = [];   // journal détaillé du lieu en cours (affiché dans le journal du robot)
const note = (s) => LOG.push(s);

function haversineM(a, b, c, d) {
  const r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2);
  return 12742000 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y));
}
function bearing(a, b, c, d) {
  const r = Math.PI / 180, y = Math.sin((d - b) * r) * Math.cos(c * r);
  const x = Math.cos(a * r) * Math.sin(c * r) - Math.sin(a * r) * Math.cos(c * r) * Math.cos((d - b) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
const strip = (h) => String(h || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim();
const fileName = (t) => String(t || "").replace(/^File:/i, "").replace(/^Fichier:/i, "");

// ---------- villes et lieux ----------
function readCities() {
  const src = fs.readFileSync("app.js", "utf8");
  const start = src.indexOf("const CITIES = {"), end = src.indexOf("\n};", start);
  const out = {}, re = /^\s*(\w+):\s*\{\s*name:\s*"([^"]+)",\s*lat:\s*(-?[\d.]+),\s*lng:\s*(-?[\d.]+)/gm; let m;
  while ((m = re.exec(src.slice(start, end)))) out[m[1]] = { name: m[2], lat: +m[3], lng: +m[4] };
  return out;
}
// lieux écrits dans le code (musées, monuments…) : une ligne = un lieu ; position saisie à la main (approximative)
function codePlaces() {
  const out = [];
  for (const f of ["app.js", "bar-places.js", "museum-places.js", "museum-places-restaure.js"]) {
    let src = ""; try { src = fs.readFileSync(f, "utf8"); } catch (e) { continue; }
    for (const line of src.split("\n")) {
      if (line.indexOf("isPlace: true") < 0) continue;
      const g = (k) => { const m = line.match(new RegExp("\\b" + k + ':\\s*"((?:[^"\\\\]|\\\\.)*)"')); return m ? m[1].replace(/\\"/g, '"') : ""; };
      const n = (k) => { const m = line.match(new RegExp("\\b" + k + ":\\s*(-?[\\d.]+)")); return m ? +m[1] : NaN; };
      const p = { id: g("id"), isPlace: true, city: g("city"), category: g("category"), title: g("title"), lat: n("lat"), lng: n("lng"), approx: true };
      if (p.id && p.city && p.title && isFinite(p.lat) && isFinite(p.lng)) out.push(p);
    }
  }
  return out;
}
// lieux emblématiques de la fiche ville (« Plage de Pampelonne », « Cap Camarat »…) : pas de position précise
function landmarkPlaces() {
  const src = fs.readFileSync("app.js", "utf8"), out = [];
  const re = /^  (\w+): \{\n\s+population:[^\n]*\n\s+desc:[^\n]*\n\s+tags: \[([^\]]*)\]/gm; let m;
  while ((m = re.exec(src))) {
    const tags = (m[2].match(/"([^"]+)"/g) || []).map((s) => s.slice(1, -1));
    tags.forEach((t, i) => out.push({ id: "place-" + m[1] + "-" + i, isPlace: true, city: m[1], category: "À voir", title: t, noGeo: true }));
  }
  return out;
}
function dataPlaces(city) {
  try { return JSON.parse(fs.readFileSync("data/places/" + city + ".json", "utf8")).filter((p) => p && p.isPlace); } catch (e) { return []; }
}

// ---------- sources ----------
async function commonsFile(title) {
  if (REFUS.has(R.fold(fileName(title)))) { note("photo refusée au contrôle humain : " + fileName(title)); return null; }
  const j = await wm("action=query&prop=imageinfo&iiprop=url|extmetadata|mime|size&iiurlwidth=960&titles=" + encodeURIComponent("File:" + fileName(title)));
  const pg = j && j.query && j.query.pages && j.query.pages[0];
  return pg && pg.imageinfo ? infoOf(pg.title, pg.imageinfo[0]) : null;
}
function infoOf(title, ii) {
  if (!ii || !/^image\/(jpeg|png|webp)$/.test(ii.mime || "") || (ii.width && ii.width < 400)) return null;
  const md = ii.extmetadata || {}, v = (k) => (md[k] && md[k].value) || "";
  const lic = strip(v("LicenseShortName"));
  if (!lic || /fair use|non-free|copyright/i.test(lic)) return null;
  return {
    file: fileName(title), u: ii.thumburl || ii.url, page: ii.descriptionurl || ("https://commons.wikimedia.org/wiki/" + encodeURIComponent(title)),
    auteur: strip(v("Artist")).slice(0, 80) || "auteur inconnu", licence: lic, licenceUrl: v("LicenseUrl") || "",
    objet: strip(v("ObjectName")).slice(0, 120),
  };
}
let CITY_WORDS = new Set();
// objets, œuvres, détails, événements : ce n'est pas une photo du LIEU
const DETAIL = /\b(statue|statues|sculpture|bust|buste|painting|peinture|tableau|portrait|vase|detail|objet|object|collection|exposition|exhibition|exhibit|fete|festival|concert|clock|horloge|machine|memoire|specimen|herbier|fossile|skeleton|squelette|momie|mummy|masque|mask|armure|armor|costume|toile|fresque|fresco|vitrail|stained|tapisserie|tapestry|manuscrit|manuscript|medaille|bijou|jewel|ceramique|porcelaine|mobilier|furniture|salle|room|interieur|interior|inside|salon|plafond|ceiling|escalier|staircase|eagle|aigle|lion|plant|fleur|flower|rose|roses|garden|bench|banc|lampadaire|voiture|car|bus|velo|bicycle|people|personnes|manifestation|parade|defile)\b/;
const INSIDE = /\b(au|aux|at the|in the|dans le|dans la) (musee|museum|chateau|eglise|palais)\b/;
// mots d'un texte (le nom d'un fichier : sans ce qui est entre parenthèses, souvent « (musée du Louvre) » pour une œuvre)
function textWords(t, isFile) {
  let x = R.fold(t);
  if (isFile) x = x.replace(/\.(jpe?g|png|webp|tiff?)$/, "").replace(/\([^)]*\)/g, " ");
  return x.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
}
function stem(w) { return w.length >= 5 ? w.replace(/(es|s|x|e)$/, "") : w; }
function same(a, b) { return a === b || stem(a) === stem(b); }
// combien de mots distinctifs du lieu se retrouvent dans le texte
function hits(pw, cw) { let n = 0; for (const x of pw) if (cw.some((y) => same(x, y))) n++; return n; }
// le type du lieu (musée, château, moulin…) se retrouve-t-il dans le texte ? (avec les mots anglais courants)
const EN = { musee: "museum", eglise: "church", chateau: "castle", chapelle: "chapel", jardin: "garden", pont: "bridge", tour: "tower", plage: "beach", place: "square", cathedrale: "cathedral", abbaye: "abbey", porte: "gate", moulin: "mill", phare: "lighthouse", palais: "palace", theatre: "theater", fontaine: "fountain", parc: "park" };
function typeHit(title, cw) {
  return R.fold(title).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && R.COMMON.has(w)).some((t) => cw.some((y) => same(t, y) || (EN[t] && same(EN[t], y))));
}
// le nom correspond-il ? 2 mots distinctifs, ou 1 mot distinctif + le type du lieu (« Musée Picasso », « Moulin Rouge »),
// ou le seul mot distinctif d'un nom qui n'a que lui (« Dolmen de la Briande »… avec « dolmen » : type présent)
function nameOk(place, cityName, text, opts) {
  opts = opts || {};
  // un élément Wikidata qui est une rue, une station, une école, un cinéma… n'est pas le lieu (« rue Valentin-Haüy »)
  if (opts.entity) { const k = R.fold(text).match(/^(rue|avenue|boulevard|impasse|allee|quai|station|arret|gare|lycee|ecole|college|cinema)\b/); if (k && !R.fold(place.title).startsWith(k[1])) return false; }
  const pw = R.words(place.title, cityName, CITY_WORDS), cw = textWords(text, opts.file);
  const h = hits(pw, cw), ty = typeHit(place.title, cw);
  if (pw.length) {
    if (h >= 2 || (h >= 1 && pw.length === 1 && (ty || (opts.entity && opts.dist != null && opts.dist <= 150))) || (h >= 1 && pw.length === 2 && ty)) return true;
    return h >= 1 && ty && opts.entity;   // élément Wikidata : 1 mot + le type suffit
  }
  // nom sans mot distinctif (« Église Notre-Dame ») : seulement l'image officielle d'un élément Wikidata
  // du même type de lieu, tout près (50 m, 150 m pour un grand site)
  if (!opts.entity || opts.dist == null || opts.dist > (R.isLarge(place.title) ? 150 : 50)) return false;
  return ty || R.fold(place.title).split(/[^a-z0-9]+/).filter((w) => w.length >= 4).some((x) => cw.some((y) => same(x, y)));
}
// Contrôle humain : photos vues et refusées (autre lieu, autre ville…), dans photos-refusees.json
const REFUS = (() => {
  try { return new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, "photos-refusees.json"), "utf8")).fichiers || {}).map((f) => R.fold(f.replace(/^File:/i, "").replace(/_/g, " ")))); }
  catch (e) { return new Set(); }
})();
// Image officielle (P18) d'un élément Wikidata : refusée si c'est visiblement autre chose que le lieu
// (arrêt de bus, maquette, affiche d'expo, gravure ancienne, personne, rue ou avenue, autre jardin ou pavillon…)
const WD_BAD = /\b(arret|bus|station|maquette|baby|bebe|expo|exposition|exhibition|telescope|mme|cpa)\b|\b1[0-8]\d\d\b/;
const OTHER_PLACE = /\b(jardin|parc|square|pavillon|pont|gare|place)\b/;
function wdBad(f, place, cityName) {
  const t = R.fold(f.file.replace(/\.\w+$/, ""));
  if (BAD_FILE.test(f.file) || WD_BAD.test(t)) return true;
  if (/^(avenue|boulevard)\b/.test(t.replace(/^(paris|p\d+)\s+/, ""))) return true;
  const pw = R.words(place.title, cityName || "", CITY_WORDS);
  if (!hits(pw, textWords(f.file, true))) { const m = t.match(OTHER_PLACE); if (m && !R.fold(place.title).includes(m[1])) return true; }
  return false;
}
function badFile(f) { const t = R.fold(f.file + " " + (f.objet || "")); return BAD_FILE.test(f.file) || DETAIL.test(t) || INSIDE.test(t); }
const FACADE = /\b(facade|exterieur|exterior|entree|entrance|vue|view|batiment|building|general|ensemble|panorama|aerial|aerienne)\b/;

async function viaOsm(place, tags, cityName) {
  if (!tags) return null;
  if (tags.wikimedia_commons && /^File:/i.test(tags.wikimedia_commons)) {
    const f = await commonsFile(tags.wikimedia_commons);
    if (f && !badFile(f)) return Object.assign(f, { how: "OpenStreetMap (wikimedia_commons)" });
  }
  if (tags.wikidata && /^Q\d+$/.test(tags.wikidata)) {
    const r = await viaWikidataId(place, tags.wikidata, 1000, cityName);
    if (r) return Object.assign(r, { how: "OpenStreetMap → Wikidata " + tags.wikidata });
  }
  const im = String(tags.image || "");
  const m = im.match(/commons\.wikimedia\.org\/wiki\/(File:[^?#]+)/i) || im.match(/^(File:.+)$/i);
  if (m) {
    const f = await commonsFile(decodeURIComponent(m[1]));
    if (f && !badFile(f)) return Object.assign(f, { how: "OpenStreetMap (image)" });
  }
  return null;
}
async function viaWikidataId(place, q, maxM, cityName) {
  const j = await wd("action=wbgetentities&props=claims|labels&languages=fr|en&ids=" + q);
  const e = j && j.entities && j.entities[q];
  if (!e || !e.claims || !e.claims.P18) return null;
  const c = e.claims.P625 && e.claims.P625[0].mainsnak.datavalue && e.claims.P625[0].mainsnak.datavalue.value;
  if (c && place.lat != null && haversineM(place.lat, place.lng, c.latitude, c.longitude) > maxM) return null;
  const f = await commonsFile(e.claims.P18[0].mainsnak.datavalue.value);
  if (!f || wdBad(f, place, cityName)) { note("Wikidata " + q + " : image refusée" + (f ? " (" + f.file + ")" : "")); return null; }
  return Object.assign(f, { wikidata: q, d: c && place.lat != null ? Math.round(haversineM(place.lat, place.lng, c.latitude, c.longitude)) : null });
}
// Wikidata : éléments géolocalisés autour du lieu, avec une image, au nom qui correspond
async function viaWikidataGeo(place, cityName, radiusKm) {
  const q = 'SELECT ?item ?itemLabel ?img ?loc WHERE { SERVICE wikibase:around { ?item wdt:P625 ?loc . bd:serviceParam wikibase:center "Point(' +
    place.lng + " " + place.lat + ')"^^geo:wktLiteral . bd:serviceParam wikibase:radius "' + radiusKm + '" } ?item wdt:P18 ?img . ' +
    'SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en" } } LIMIT 40';
  const j = await sparql(q);
  const rows = (j && j.results && j.results.bindings) || [];
  let best = null;
  for (const b of rows) {
    const m = String(b.loc.value).match(/Point\(([-\d.]+) ([-\d.]+)\)/); if (!m) continue;
    const d = haversineM(place.lat, place.lng, +m[2], +m[1]);
    if (!nameOk(place, cityName, b.itemLabel.value, { entity: true, dist: d })) continue;
    if (!best || d < best.d) best = { d, q: b.item.value.split("/").pop(), img: decodeURIComponent(b.img.value.split("/").pop()) };
  }
  note("Wikidata autour (" + radiusKm + " km) : " + rows.length + " éléments, " + (best ? "retenu " + best.q : "aucun au même nom"));
  if (!best) return null;
  const f = await commonsFile(best.img);
  if (!f || wdBad(f, place, cityName)) { note("  image de " + best.q + " refusée"); return null; }
  return Object.assign(f, { how: "Wikidata " + best.q + " (à " + Math.round(best.d) + " m)", wikidata: best.q, d: Math.round(best.d) });
}
// Wikidata : recherche par le nom, pour les lieux sans position précise (lieux de la fiche ville)
async function viaWikidataName(place, city) {
  const q = "action=wbsearchentities&language=fr&uselang=fr&type=item&limit=8&search=" + encodeURIComponent(place.title);
  let j = await wd(q);
  if (!j || j.error || !(j.search || []).length) { note("Wikidata par le nom : réponse vide" + (j && j.error ? " (" + j.error.code + ")" : "") + ", nouvel essai"); await sleep(4000); j = await wd(q); }
  if (j && j.error) { WD_DOWN = true; note("  erreur Wikidata " + j.error.code); }
  const ids = ((j && j.search) || []).map((s) => s.id);
  note("Wikidata par le nom : " + ids.length + " résultat(s)" + (j ? "" : " (pas de réponse)"));
  if (!ids.length) return null;
  const e = await wd("action=wbgetentities&props=claims|labels&languages=fr|en&ids=" + ids.join("|"));
  let best = null;
  for (const id of ids) {
    const x = e && e.entities && e.entities[id]; if (!x || !x.claims || !x.claims.P18 || !x.claims.P625) continue;
    const c = x.claims.P625[0].mainsnak.datavalue && x.claims.P625[0].mainsnak.datavalue.value; if (!c) continue;
    const d = haversineM(city.lat, city.lng, c.latitude, c.longitude);
    const label = (x.labels.fr || x.labels.en || {}).value || "";
    if (d > 12000) { note("  " + id + " « " + label + " » trop loin (" + Math.round(d / 1000) + " km)"); continue; } // pas une autre ville
    if (!nameOk(place, city.name, label, {}) && R.fold(label) !== R.fold(place.title)) { note("  " + id + " « " + label + " » nom différent"); continue; }
    if (!best || d < best.d) best = { d, q: id, img: x.claims.P18[0].mainsnak.datavalue.value };
  }
  if (!best) return null;
  const f = await commonsFile(best.img);
  if (!f || wdBad(f, place, city.name)) { note("  image de " + best.q + " refusée" + (f ? " (" + f.file + ")" : "")); return null; }
  return Object.assign(f, { how: "Wikidata " + best.q + " (même nom, à " + (best.d / 1000).toFixed(1) + " km du centre)", wikidata: best.q });
}
// Wikimedia Commons : photos géolocalisées autour du lieu, au titre ou à la description qui correspond
async function viaCommonsGeo(place, cityName, radiusM) {
  const j = await wm("action=query&generator=geosearch&ggsnamespace=6&ggslimit=40&ggsradius=" + radiusM + "&ggscoord=" + place.lat + "|" + place.lng +
    "&prop=imageinfo|coordinates&iiprop=url|extmetadata|mime|size&iiurlwidth=960");
  const pages = (j && j.query && j.query.pages) || [];
  let best = null;
  for (const pg of pages) {
    const ii = pg.imageinfo && pg.imageinfo[0], c = pg.coordinates && pg.coordinates[0];
    if (!ii || !c) continue;
    const f = infoOf(pg.title, ii); if (!f || badFile(f)) continue;
    const d = haversineM(place.lat, place.lng, c.lat, c.lon);
    if (d > radiusM || !nameOk(place, cityName, f.file + " " + f.objet, { file: true })) continue;
    const sc = d - (FACADE.test(R.fold(f.file)) ? 40 : 0);
    if (!best || sc < best.sc) best = Object.assign(f, { d: Math.round(d), sc });
  }
  note("Commons autour (" + radiusM + " m) : " + pages.length + " photos, " + (best ? "retenue « " + best.file + " »" : "aucune au même nom"));
  if (best) delete best.sc;
  return best ? Object.assign(best, { how: "Wikimedia Commons (photo à " + best.d + " m, nom vérifié)" }) : null;
}
let DT = null;
function viaDatatourisme(place) {
  if (!/^dt-place-/.test(place.id)) return null;
  if (DT === null) { try { DT = JSON.parse(fs.readFileSync("dt-photos.json", "utf8")); } catch (e) { DT = {}; } }
  const r = DT[place.id.slice(9)];
  if (!r || !r.u) return null;
  return { u: r.u, page: "", auteur: r.s || "office de tourisme", licence: "DATAtourisme (Licence Ouverte)", licenceUrl: "https://www.etalab.gouv.fr/licence-ouverte-open-licence", how: "DATAtourisme", file: r.u };
}
async function viaMapillary(place) {
  const tok = process.env.MAPILLARY_TOKEN; if (!tok || place.approx || place.noGeo) return null;
  const dLat = 0.0006, dLng = 0.0006 / Math.cos(place.lat * Math.PI / 180);
  const url = "https://graph.mapillary.com/images?access_token=" + encodeURIComponent(tok) + "&fields=id,thumb_1024_url,computed_geometry,compass_angle,creator&limit=60&bbox=" +
    [place.lng - dLng, place.lat - dLat, place.lng + dLng, place.lat + dLat].join(",");
  const j = await getJson(url, null, "mapillary", 300);
  let best = null;
  for (const im of (j && j.data) || []) {
    const g = im.computed_geometry && im.computed_geometry.coordinates; if (!g || im.compass_angle == null || !im.thumb_1024_url) continue;
    const d = haversineM(g[1], g[0], place.lat, place.lng);
    if (d < 8 || d > 60) continue;
    let diff = Math.abs(bearing(g[1], g[0], place.lat, place.lng) - im.compass_angle) % 360; if (diff > 180) diff = 360 - diff;
    if (diff > 30) continue; // la photo ne regarde pas vers le lieu
    if (!best || d + diff < best.s) best = { s: d + diff, d: Math.round(d), im };
  }
  if (!best) return null;
  return { u: best.im.thumb_1024_url, page: "https://www.mapillary.com/app/?pKey=" + best.im.id, auteur: (best.im.creator && best.im.creator.username) || "contributeur Mapillary",
    licence: "CC BY-SA 4.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/", how: "Mapillary (à " + best.d + " m, orientée vers le lieu)", file: "mapillary:" + best.im.id, d: best.d };
}
async function osmTags(places) {
  const ids = { node: [], way: [], relation: [] };
  for (const p of places) { const m = String(p.id).match(/^osm-place-(node|way|relation)-(\d+)$/); if (m) ids[m[1]].push(m[2]); }
  const parts = Object.keys(ids).filter((k) => ids[k].length).map((k) => k + "(id:" + ids[k].join(",") + ");");
  if (!parts.length) return {};
  const body = "data=" + encodeURIComponent("[out:json][timeout:90];(" + parts.join("") + ");out tags;");
  for (let tour = 0; tour < 3; tour++) for (const ep of OVERPASS) {
    await polite("overpass", tour ? 30000 : 5000);
    try {
      const r = await fetch(ep, { method: "POST", headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" }, body, signal: AbortSignal.timeout(120000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json(), out = {};
      for (const el of j.elements || []) out["osm-place-" + el.type + "-" + el.id] = el.tags || {};
      console.log("   OpenStreetMap (" + ep.split("/")[2] + ") : étiquettes de " + Object.keys(out).length + " lieux");
      return out;
    } catch (e) { console.log("   Overpass " + ep.split("/")[2] + " indisponible :", e.message); }
  }
  console.log("   OpenStreetMap indisponible : ses lieux seront réessayés au prochain passage");
  return null;
}

// ---------- une ville ----------
async function doCity(key, city) {
  const file = path.join(OUT_DIR, key + ".json");
  let old = { items: {}, miss: {} };
  try { old = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) {}
  const all = dataPlaces(key).concat(CODE.filter((p) => p.city === key), LANDMARKS.filter((p) => p.city === key));
  const seen = new Set(), places = all.filter((p) => R.isTourist(p) && !seen.has(p.id) && seen.add(p.id));
  const tags = await osmTags(places.filter((p) => !old.items[p.id]));
  const osmDown = tags === null;
  const items = Object.assign({}, old.items), miss = Object.assign({}, old.miss);
  let tried = 0;
  for (const p of places) {
    if (items[p.id]) continue;
    if (miss[p.id] && (Date.now() - Date.parse(miss[p.id])) / 86400000 < RETRY_DAYS) continue;
    if (TIME_UP()) break;
    tried++;
    let r = null; LOG = []; WD_DOWN = false; const t0 = Date.now();
    try {
      const large = R.isLarge(p.title) || p.approx;
      if (!r && !p.noGeo) r = await viaOsm(p, tags && tags[p.id], city.name);
      if (!r && (p.approx || p.noGeo)) r = await viaWikidataName(p, city);
      if (!r && !p.noGeo) r = await viaWikidataGeo(p, city.name, p.approx ? 0.5 : large ? 0.3 : 0.15);
      if (!r && !p.noGeo) r = await viaCommonsGeo(p, city.name, large ? 300 : 100);
      if (!r) r = viaDatatourisme(p);
      if (!r && !p.noGeo) r = await viaMapillary(p);
    } catch (e) { console.log("   erreur pour", p.title, ":", e.message); continue; }
    console.log("   " + (r ? "✓ " : "✗ ") + p.title + " — " + (r ? r.how + " « " + r.file + " »" : "rien") + " (" + Math.round((Date.now() - t0) / 1000) + " s)" + (LOG.length ? "\n        " + LOG.join("\n        ") : ""));
    if (r) { delete r.objet; items[p.id] = Object.assign(r, { titre: p.title, lat: p.lat, lng: p.lng, vu: TODAY }); delete miss[p.id]; }
    else if (!(osmDown && /^osm-place-/.test(p.id)) && !WD_DOWN) miss[p.id] = TODAY;
  }
  // contrôle : une même photo pour deux lieux différents → on la garde seulement pour le même site
  const byFile = {};
  for (const id of Object.keys(items)) (byFile[items[id].file] = byFile[items[id].file] || []).push(id);
  let dropped = 0;
  for (const f of Object.keys(byFile)) {
    const ids = byFile[f]; if (ids.length < 2) continue;
    const ws = ids.map((id) => R.words(items[id].titre, city.name, CITY_WORDS));
    const same = ids.every((id, i) => i === 0 || R.shareWord(ws[0], ws[i]) ||
      (items[id].lat != null && items[ids[0]].lat != null && haversineM(items[id].lat, items[id].lng, items[ids[0]].lat, items[ids[0]].lng) < 150));
    if (same) continue;
    ids.sort((a, b) => (items[a].d == null ? 9999 : items[a].d) - (items[b].d == null ? 9999 : items[b].d));
    for (const id of ids.slice(1)) { delete items[id]; miss[id] = TODAY; dropped++; }
  }
  const found = places.filter((p) => items[p.id]).length;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ _v: 1, ville: city.name, maj: TODAY, items, miss }, null, 1));
  return { key, name: city.name, total: places.length, found, tried, dropped, list: places.map((p) => [p.title, items[p.id] ? items[p.id].how : "—"]) };
}

// ---------- programme ----------
let CODE = [], LANDMARKS = [];
module.exports = { wdBad, nameOk, badFile, textWords, codePlaces, landmarkPlaces, readCities, setCityWords: (s) => { CITY_WORDS = s; } };
if (require.main === module) (async () => {
  const cities = readCities();
  CODE = codePlaces(); LANDMARKS = landmarkPlaces();
  for (const k of Object.keys(cities)) for (const w of R.fold(cities[k].name).split(/[^a-z0-9]+/)) if (w.length >= 4) CITY_WORDS.add(w);
  let keys;
  if (process.env.VILLES) keys = process.env.VILLES.split(",").map((s) => s.trim()).filter((k) => cities[k]);
  else {
    // toute la France, par lots : on reprend là où le passage précédent s'est arrêté
    const withPlaces = new Set(CODE.concat(LANDMARKS).map((p) => p.city));
    try { for (const f of fs.readdirSync("data/places")) if (f.endsWith(".json")) withPlaces.add(f.slice(0, -5)); } catch (e) {}
    const order = Object.keys(cities).filter((k) => withPlaces.has(k)).sort();
    let st = { prochain: 0 }; try { st = JSON.parse(fs.readFileSync(path.join(OUT_DIR, "_etat.json"), "utf8")); } catch (e) {}
    const start = (st.prochain || 0) % Math.max(1, order.length);
    keys = order.slice(start, start + LOT); if (keys.length < LOT) keys = keys.concat(order.slice(0, LOT - keys.length));
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(OUT_DIR, "_etat.json"), JSON.stringify({ prochain: (start + keys.length) % order.length, total: order.length, maj: TODAY }, null, 1));
  }
  const lines = ["Photos vérifiées des lieux touristiques — " + new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC", ""];
  let T = 0, F = 0;
  for (const k of keys) {
    if (TIME_UP()) { lines.push("(temps écoulé : arrêt avant " + k + ")"); break; }
    const r = await doCity(k, cities[k]);
    T += r.total; F += r.found;
    lines.push(r.name + " : " + r.found + " lieux touristiques avec vraie photo / " + (r.total - r.found) + " sans (sur " + r.total + ")" + (r.dropped ? " · " + r.dropped + " photo(s) en double retirée(s)" : ""));
    for (const [t, how] of r.list) lines.push("   " + (how === "—" ? "✗ " : "✓ ") + t + (how === "—" ? "" : "  ← " + how));
    lines.push("");
    console.log(lines.slice(-r.list.length - 2).join("\n"));
  }
  lines.splice(1, 0, "TOTAL : " + F + " avec vraie photo / " + (T - F) + " sans (sur " + T + ")");
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "_rapport.txt"), lines.join("\n") + "\n");
  console.log(lines[1]);
})();
