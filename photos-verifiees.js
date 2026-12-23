// Robot « Photos vérifiées des lieux touristiques »
// Pour chaque lieu touristique (monument, château, église, musée, place, plage, jardin, site naturel…), cherche une VRAIE
// photo libre de droits de CE lieu, et la garde seulement si elle est vérifiée.
// 1re étape, reconnaître le lieu : étiquette wikidata d'OpenStreetMap, sinon Wikidata par le nom (lieux sans position
//   précise) ou autour du lieu (même nom), et la notice de la base Mérimée (POP, ministère de la Culture).
// 2e étape, la photo, dans cet ordre :
//   1. photos libres de Commons rattachées à la notice Mérimée du monument (les photos de POP elles-mêmes sont
//      « reproduction soumise à autorisation » : on ne les reprend pas) ;
//   2. photo principale de l'article Wikipédia (fr puis en), seulement si elle est libre (sur Commons) ;
//   3. image P18 de Wikidata ;
//   4. photo DATAtourisme (données ouvertes des offices de tourisme, publiées sur data.gouv.fr) ;
//   5. catégorie Commons du lieu, puis photos Commons géolocalisées à moins de 100 m (300 m grands sites) au même nom ;
//   6. en dernier recours, Mapillary (CC BY-SA), si une clé MAPILLARY_TOKEN est fournie : photo à 8-60 m, orientée vers le lieu.
// Lieux au nom reconnu nulle part (ni Wikidata, ni Mérimée, ni photo au même nom) : signalés dans le rapport, sans photo.
// Contrôles : jamais une photo d'une autre ville (distance), jamais la même photo pour deux lieux différents (sauf même site).
// Pour chaque photo : source, auteur, licence, lien. Résultat : data/photos-verifiees/<ville>.json (fichiers NOUVEAUX ;
// aucun fichier de données des autres robots n'est modifié). Rapport lisible : data/photos-verifiees/_rapport.txt
//
// Passages : une ville par passage (LOT=1), 20 minutes au plus ; une ville non terminée est reprise au passage suivant
// (état dans data/photos-verifiees/_etat.json) ; une photo validée est gardée. Délai court par requête (DELAI_S=10).
// Variables : VILLES=ram,paris (sinon : toute la France dans l'ordre alphabétique), LOT=1,
//             DUREE_MAX_MIN=20, DELAI_S=10, MAPILLARY_TOKEN (facultatif).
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
const OVERPASS = (process.env.OVERPASS || "https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter,https://overpass.osm.jp/api/interpreter,https://overpass.kumi.systems/api/interpreter").split(",");
const LOT = parseInt(process.env.LOT || "1", 10);
const T0 = Date.now(), MAX_MS = parseFloat(process.env.DUREE_MAX_MIN || "20") * 60000;
const TIME_UP = () => Date.now() - T0 > MAX_MS;
const RETRY_DAYS = 60;
// REESSAYER=<mot> (ex. sources-v3) : les lieux « sans photo » d'une ville sont réessayés UNE fois pour ce mot (nouvelles sources)
const REESSAYER = String(process.env.REESSAYER || "").trim();
const TODAY = new Date().toISOString().slice(0, 10);
const BAD_FILE = /\b(logo|blason|armoiries|coat of arms|drapeau|flag|carte|map|plan|locator|icon|plaque|panneau|sign|schema|diagram|affiche|poster|timbre|stamp|billet|ticket|cadastre|gravure|engraving|lithograph|tableau|painting|dessin|drawing|postcard|carte postale|skate|skateboard|skateur)\b/i;

// ---------- outils ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = {};
async function polite(host, gap) { const t = Date.now() - (last[host] || 0); if (t < gap) await sleep(gap - t); last[host] = Date.now(); }
// délai par requête (secondes) : court, pour qu'un service lent ne coûte pas 50 s par lieu
const DELAI_MS = parseFloat(process.env.DELAI_S || "10") * 1000;
// statistiques par service : requêtes, durée totale, délais dépassés, erreurs (affichées à la fin du passage)
const STATS = {};
const stat = (h) => (STATS[h] = STATS[h] || { requetes: 0, ms: 0, delaisDepasses: 0, erreurs: 0, maxMs: 0, coupe: 0 });
// coupe-circuit : après 4 délais dépassés de suite, le service est mis de côté 5 minutes (le lieu sera réessayé plus tard)
const DOWN = {}, STREAK = {};
async function getJson(url, opts, host, gap) {
  if (DOWN[host] && Date.now() < DOWN[host]) { stat(host).coupe++; if (/wikidata|commons/.test(host)) WD_DOWN = true; return null; }
  for (let i = 0; i < 3; i++) {
    await polite(host, gap);
    const t0 = Date.now(), st = stat(host); st.requetes++;
    try {
      const o = Object.assign({ headers: { "User-Agent": UA, "Api-User-Agent": UA, Accept: "application/json" } }, opts || {});
      o.signal = AbortSignal.timeout(DELAI_MS);
      const r = await fetch(url, o);
      const ms = Date.now() - t0; st.ms += ms; if (ms > st.maxMs) st.maxMs = ms; STREAK[host] = 0;
      if (r.status === 429 || r.status === 503) { await sleep(5000 * (i + 1)); continue; }
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      if (j && j.error && j.error.code === "maxlag") { await sleep(5000 * (i + 1)); continue; }
      return j;
    } catch (e) {
      const ms = Date.now() - t0; st.ms += ms; if (ms > st.maxMs) st.maxMs = ms;
      if (e && e.name === "TimeoutError") {
        st.delaisDepasses++; STREAK[host] = (STREAK[host] || 0) + 1;
        if (STREAK[host] >= 4) { DOWN[host] = Date.now() + 300000; console.log("   ⚠ " + host + " ne répond plus (4 délais dépassés de suite) : mis de côté 5 min"); }
        if (/wikidata|commons/.test(host)) WD_DOWN = true;
        throw e;   // pas de nouvel essai après un délai dépassé : on passe à la source suivante
      }
      st.erreurs++;
      if (i === 2) throw e;
      await sleep(1500 * 2 ** i);
    }
  }
  return null;
}
const wm = (params) => getJson(COMMONS + "?" + params + "&format=json&formatversion=2&maxlag=5", null, "commons", 250);
const wd = (params) => getJson(WIKIDATA + "?" + params + "&format=json&formatversion=2&maxlag=5", null, "wikidata", 250);
const sparql = (q) => getJson(SPARQL + "?format=json&query=" + encodeURIComponent(q), { headers: { "User-Agent": UA, Accept: "application/sparql-results+json" } }, "sparql", 1100);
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
  const j = await wm("action=query&prop=imageinfo|categories|coordinates&clshow=!hidden&cllimit=max&iiprop=url|extmetadata|mime|size&iiurlwidth=960&titles=" + encodeURIComponent("File:" + fileName(title)));
  const pg = j && j.query && j.query.pages && j.query.pages[0];
  return pg && pg.imageinfo ? meta(infoOf(pg.title, pg.imageinfo[0]), pg) : null;
}
// catégories et coordonnées du fichier (pour vérifier le nom ET l'endroit)
function meta(f, pg) {
  if (!f) return f;
  f.cats = ((pg && pg.categories) || []).map((c) => String(c.title || "").replace(/^(Category|Catégorie):/i, ""));
  const c = pg && pg.coordinates && pg.coordinates[0]; if (c) f.coord = { lat: c.lat, lon: c.lon };
  return f;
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
  // « Vue depuis les jardins de la Berbie », « View from the Palais de Tokyo » : vue prise DEPUIS le lieu, qui ne le montre pas (14 déc. 2026)
  if (opts.file && /\b(vue|vues|view|views|panorama|blick) (depuis|prise depuis|from|von|vom)\b/.test(R.fold(text))) return false;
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
// refus pour un lieu précis seulement (la photo peut convenir à un autre lieu) : « lieux » : { "fichier": ["titre du lieu", …] }
const REFUS_LIEU = (() => {
  const out = new Set();
  try { for (const [f, ts] of Object.entries(JSON.parse(fs.readFileSync(path.join(__dirname, "photos-refusees.json"), "utf8")).lieux || {})) for (const t of [].concat(ts)) out.add(R.fold(f.replace(/^File:/i, "").replace(/_/g, " ")) + "|" + R.fold(t)); }
  catch (e) {}
  return out;
})();
const refused = (file, title) => REFUS.has(R.fold(file)) || REFUS_LIEU.has(R.fold(file) + "|" + R.fold(title));
// le nom du lieu dans le NOM ou la DESCRIPTION du fichier (pas seulement dans sa catégorie) : 2 mots du nom,
// ou, pour un nom d'un seul mot, ce mot exact et le type du lieu (« Plage croisette » pour « Plage de la Croisette »)
function nameInFile(f, place, cityName) {
  const pw = R.words(place.title, cityName, CITY_WORDS); if (!pw.length) return false;
  const cw = textWords(f.file.replace(/\.\w+$/, "") + " " + (f.objet || ""), true);
  if (pw.length >= 2) return hits(pw, cw) >= 2;
  return cw.includes(pw[0]) && typeHit(place.title, cw);
}
// Image officielle (P18) d'un élément Wikidata : refusée si c'est visiblement autre chose que le lieu
// (arrêt de bus, maquette, affiche d'expo, gravure ancienne, personne, rue ou avenue, autre jardin ou pavillon…)
const WD_BAD = /\b(arret|bus|station|maquette|baby|bebe|expo|exposition|exhibition|telescope|mme|cpa)\b|\b1[0-8]\d\d\b/;
const OTHER_PLACE = /\b(jardin|parc|square|pavillon|pont|gare|place)\b/;
function wdBad(f, place, cityName) {
  const t = R.fold(f.file.replace(/\.\w+$/, ""));
  if (BAD_FILE.test(f.file) || WD_BAD.test(t) || artFile(f)) return true;
  if (/^(avenue|boulevard)\b/.test(t.replace(/^(paris|p\d+)\s+/, ""))) return true;
  const pw = R.words(place.title, cityName || "", CITY_WORDS);
  if (!hits(pw, textWords(f.file, true))) { const m = t.match(OTHER_PLACE); if (m && !R.fold(place.title).includes(m[1])) return true; }
  return false;
}
// œuvre d'art, carte postale ou photo ancienne : ce n'est pas une vraie photo actuelle du lieu
const ART = /\b(peinture|painting|paintings|tableau|toile|huile sur|oil on|gravure|engraving|engravings|lithograph\w*|estampe|aquarelle|watercolou?rs?|dessin|drawing|drawings|croquis|sketch|carte postale|cartes postales|postcards?|affiche|poster|illustration|enluminure|vers 1[0-9]\d\d|circa 1[0-9]\d\d)\b|\b1[0-8]\d\d\b|\b19[0-4]\d\b/;
const ART_CAT = /\b(paintings|painting|drawings|engravings|prints|postcards|works by|oeuvres de|lithographs|illustrations|watercolou?rs|musee de l'annonciade collection)\b/;
function artFile(f) { return ART.test(R.fold(f.file.replace(/\.\w+$/, "") + " " + (f.objet || ""))) || (f.cats || []).some((c) => ART_CAT.test(R.fold(c))); }
// tirage photographique ancien (« Imprimerie photographique Berthaud », XIXe s.) : pas une photo actuelle du lieu (14 déc. 2026)
function badFile(f) { const t = R.fold(f.file + " " + (f.objet || "")); return BAD_FILE.test(f.file) || DETAIL.test(t) || INSIDE.test(t) || artFile(f) || /imprimerie photographique/i.test(f.auteur || ""); }
const FACADE = /\b(facade|exterieur|exterior|entree|entrance|vue|view|batiment|building|general|ensemble|panorama|aerial|aerienne)\b/;

// ---------- 1re étape : reconnaître le lieu (Wikidata, base Mérimée/POP) ----------
const claim = (e, p) => { const c = e && e.claims && e.claims[p] && e.claims[p][0]; return c && c.mainsnak && c.mainsnak.datavalue ? c.mainsnak.datavalue.value : null; };
// éléments Wikidata lus par le service de requêtes (query.wikidata.org) : l'API www.wikidata.org ne répondait plus
// depuis GitHub (13 déc. 2026). Même forme que wbgetentities : claims.P18/P380/P373/P625, labels, sitelinks.
async function entities(ids) {
  ids = ids.filter((x) => /^Q\d+$/.test(x)); if (!ids.length) return {};
  const q = "SELECT ?item ?p18 ?p380 ?p373 ?coord ?frT ?enT ?deT ?itT ?esT ?labFr ?labEn WHERE { VALUES ?item { " + ids.map((x) => "wd:" + x).join(" ") + " } " +
    "OPTIONAL { ?item wdt:P18 ?p18 } OPTIONAL { ?item wdt:P380 ?p380 } OPTIONAL { ?item wdt:P373 ?p373 } OPTIONAL { ?item wdt:P625 ?coord } " +
    "OPTIONAL { ?fr schema:about ?item ; schema:isPartOf <https://fr.wikipedia.org/> ; schema:name ?frT } " +
    "OPTIONAL { ?en schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?enT } " +
    "OPTIONAL { ?de schema:about ?item ; schema:isPartOf <https://de.wikipedia.org/> ; schema:name ?deT } " +
    "OPTIONAL { ?it schema:about ?item ; schema:isPartOf <https://it.wikipedia.org/> ; schema:name ?itT } " +
    "OPTIONAL { ?es schema:about ?item ; schema:isPartOf <https://es.wikipedia.org/> ; schema:name ?esT } " +
    "OPTIONAL { ?item rdfs:label ?labFr FILTER(lang(?labFr) = 'fr') } OPTIONAL { ?item rdfs:label ?labEn FILTER(lang(?labEn) = 'en') } }";
  let j = null; try { j = await sparql(q); } catch (e) { j = null; }
  if (!j || !j.results) { WD_DOWN = true; return {}; }
  const out = {}, snak = (v) => [{ mainsnak: { datavalue: { value: v } } }];
  for (const b of j.results.bindings) {
    const id = b.item.value.split("/").pop(), e = out[id] = out[id] || { claims: {}, labels: {}, sitelinks: {} };
    if (b.p18 && !e.claims.P18) e.claims.P18 = snak(decodeURIComponent(b.p18.value.split("/").pop()));
    if (b.p380 && !e.claims.P380) e.claims.P380 = snak(b.p380.value);
    if (b.p373 && !e.claims.P373) e.claims.P373 = snak(b.p373.value);
    if (b.coord && !e.claims.P625) { const m = b.coord.value.match(/Point\(([-\d.eE]+) ([-\d.eE]+)\)/); if (m) e.claims.P625 = snak({ latitude: +m[2], longitude: +m[1] }); }
    if (b.frT) e.sitelinks.frwiki = { title: b.frT.value };
    if (b.enT) e.sitelinks.enwiki = { title: b.enT.value };
    for (const l of ["de", "it", "es"]) if (b[l + "T"]) e.sitelinks[l + "wiki"] = { title: b[l + "T"].value };
    if (b.labFr) e.labels.fr = { value: b.labFr.value };
    if (b.labEn) e.labels.en = { value: b.labEn.value };
  }
  return out;
}
// recherche par le nom, aussi par le service de requêtes (recherche Wikidata faite côté Wikimedia)
async function searchIds(text) {
  const q = 'SELECT ?item WHERE { SERVICE wikibase:mwapi { bd:serviceParam wikibase:api "EntitySearch" ; wikibase:endpoint "www.wikidata.org" ; ' +
    'mwapi:search "' + String(text).replace(/["\\]/g, " ") + '" ; mwapi:language "fr" . ?item wikibase:apiOutputItem mwapi:item . } } LIMIT 8';
  let j = null; try { j = await sparql(q); } catch (e) { j = null; }
  if (!j || !j.results) return null;
  return j.results.bindings.map((b) => b.item.value.split("/").pop()).filter((x) => /^Q\d+$/.test(x));
}
const labelOf = (e) => ((e.labels && (e.labels.fr || e.labels.en)) || {}).value || "";
// a) étiquette wikidata de l'objet OpenStreetMap lui-même
async function entityFromOsm(place, tags) {
  if (!tags || !/^Q\d+$/.test(tags.wikidata || "")) return null;
  const e = (await entities([tags.wikidata]))[tags.wikidata]; if (!e) return null;
  const c = claim(e, "P625"), d = c && place.lat != null ? haversineM(place.lat, place.lng, c.latitude, c.longitude) : null;
  if (d != null && d > 1000) { note("Wikidata " + tags.wikidata + " de l'étiquette OSM trop loin (" + Math.round(d) + " m)"); return null; }
  return { q: tags.wikidata, e, d, how: "OpenStreetMap → Wikidata " + tags.wikidata };
}
// b) recherche par le nom (lieux sans position précise) : même nom, à moins de 12 km du centre de la ville
async function entityByName(place, city) {
  let ids = await searchIds(place.title);
  if (ids === null) { note("Wikidata par le nom : pas de réponse, nouvel essai"); await sleep(3000); ids = await searchIds(place.title); }
  if (ids === null) { WD_DOWN = true; return null; }
  note("Wikidata par le nom : " + ids.length + " résultat(s)");
  if (!ids.length) return null;
  const es = await entities(ids);
  let best = null;
  for (const id of ids) {
    const e = es[id], c = claim(e, "P625"); if (!e || !c) continue;
    const d = haversineM(city.lat, city.lng, c.latitude, c.longitude), label = labelOf(e);
    if (d > 12000) { note("  " + id + " « " + label + " » trop loin (" + Math.round(d / 1000) + " km)"); continue; }
    if (!nameOk(place, city.name, label, {}) && R.fold(label) !== R.fold(place.title)) { note("  " + id + " « " + label + " » nom différent"); continue; }
    if (!best || d < best.dc) best = { q: id, e, dc: d, how: "Wikidata " + id + " (même nom, à " + (d / 1000).toFixed(1) + " km du centre)" };
  }
  return best;
}
// c) éléments Wikidata autour du lieu (avec photo, notice Mérimée ou article Wikipédia), au nom qui correspond
async function entityAround(place, cityName, radiusKm) {
  const q = 'SELECT ?item ?itemLabel ?dist WHERE { SERVICE wikibase:around { ?item wdt:P625 ?loc . bd:serviceParam wikibase:center "Point(' +
    place.lng + " " + place.lat + ')"^^geo:wktLiteral . bd:serviceParam wikibase:radius "' + radiusKm + '" . bd:serviceParam wikibase:distance ?dist } ' +
    '{ ?item wdt:P18 [] } UNION { ?item wdt:P380 [] } UNION { ?art schema:about ?item ; schema:isPartOf <https://fr.wikipedia.org/> } ' +
    'SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en" } } ORDER BY ?dist LIMIT 120';
  const j = await sparql(q);
  const rows = (j && j.results && j.results.bindings) || [];
  let best = null;
  for (const b of rows) {
    const d = parseFloat(b.dist.value) * 1000, id = b.item.value.split("/").pop();
    if (best && best.q === id) continue;
    if (!nameOk(place, cityName, b.itemLabel.value, { entity: true, dist: d })) continue;
    if (!best || d < best.d) best = { q: id, d };
  }
  note("Wikidata autour (" + radiusKm + " km) : " + rows.length + " éléments, " + (best ? "retenu " + best.q : "aucun au même nom"));
  if (!best) return null;
  const e = (await entities([best.q]))[best.q]; if (!e) return null;
  return { q: best.q, e, d: Math.round(best.d), how: "Wikidata " + best.q + " (à " + Math.round(best.d) + " m)" };
}
// d) base Mérimée (POP, ministère de la Culture) : notice au même nom, au même endroit
const POP = "https://api.pop.culture.gouv.fr";
async function popNotice(place, city) {
  const j = await getJson(POP + "/search/export-simple?bases%5B%5D=merimee&size=10&text=" + encodeURIComponent(place.title + " " + city.name), null, "pop", 1000).catch(() => null);
  const hits = (j && j.hits) || [];
  for (const h of hits) {
    const s = h._source || {}; if (!s.REF || !s.TICO) continue;
    if (!nameOk(place, city.name, s.TICO, {}) && R.fold(s.TICO) !== R.fold(place.title)) continue;
    const pt = s.POP_COORDINATES_POINT && s.POP_COORDINATES_POINT.coordinates;
    const ref = place.lat != null ? [place.lat, place.lng] : [city.lat, city.lng];
    if (pt && pt.length === 2) {
      // POP range parfois [lat, lng], parfois [lng, lat] : l'ordre faux tombe à des milliers de km, on garde le plus proche
      const d = Math.min(haversineM(ref[0], ref[1], pt[1], pt[0]), haversineM(ref[0], ref[1], pt[0], pt[1]));
      if (d > (place.lat != null && !place.approx ? 400 : 12000)) { note("  POP " + s.REF + " « " + s.TICO + " » trop loin (" + Math.round(d) + " m)"); continue; }
    } else if (![].concat(s.COM || [], s.WCOM || []).some((c) => R.fold(c) === R.fold(city.name))) continue;
    note("POP/Mérimée : notice " + s.REF + " « " + s.TICO + " »");
    return { ref: s.REF, titre: s.TICO };
  }
  note("POP/Mérimée : " + hits.length + " notice(s), aucune au même nom et au même endroit");
  return null;
}

// ---------- 2e étape : la photo, dans l'ordre demandé ----------
function pickFiles(pages, place, cityName, needName, evidence, src) {
  let best = null;
  for (const pg of pages || []) {
    const ii = pg.imageinfo && pg.imageinfo[0]; if (!ii) continue;
    const f = meta(infoOf(pg.title, ii), pg); if (!f || badFile(f) || wdBad(f, place, cityName) || refused(f.file, place.title)) continue;
    if (!strictGate(f, place, evidence, src || "Commons")) continue;
    const t = R.fold(f.file), cw = textWords(f.file + " " + f.objet, true);
    if (/\b(vue|vues|view|views|panorama|blick) (depuis|prise depuis|from|von|vom)\b/.test(t)) continue;   // vue prise depuis le lieu
    const named = hits(R.words(place.title, cityName, CITY_WORDS), cw) > 0 || typeHit(place.title, cw);
    if (needName && !named) continue;
    const sc = (FACADE.test(t) ? 0 : 2) + (named ? 0 : 1) + (pg.index || 0) / 100;
    if (!best || sc < best.sc) best = Object.assign(f, { sc });
  }
  if (best) delete best.sc;
  return best;
}
const II = "&prop=imageinfo|categories|coordinates&clshow=!hidden&cllimit=max&iiprop=url|extmetadata|mime|size&iiurlwidth=960";
// 1) photos libres de Commons rattachées à la notice Mérimée du monument (modèle {{Mérimée|PA…}})
async function viaMerimee(place, pop, cityName) {
  if (!pop) return null;
  const j = await wm("action=query&generator=search&gsrnamespace=6&gsrlimit=40&gsrsearch=" + encodeURIComponent('"' + pop.ref + '"') + II);
  const pages = (j && j.query && j.query.pages) || [];
  const f = pickFiles(pages, place, cityName, false, true, "Mérimée " + pop.ref);
  note("Commons « " + pop.ref + " » : " + pages.length + " photos, " + (f ? "retenue « " + f.file + " »" : "aucune utilisable"));
  return f ? Object.assign(f, { how: "Monument historique " + pop.ref + " (base Mérimée) → photo libre de Commons" }) : null;
}
// 2) photo principale de l'article Wikipédia du lieu (fr puis en) ; seulement si elle est sur Commons (donc libre)
async function viaWikipedia(place, ent, cityName, langs) {
  if (!ent || !ent.e.sitelinks) return null;
  for (const lang of langs || ["fr", "en"]) {
    const sl = ent.e.sitelinks[lang + "wiki"]; if (!sl) continue;
    const j = await getJson("https://" + lang + ".wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=name&format=json&formatversion=2&titles=" + encodeURIComponent(sl.title), null, "wp" + lang, 250).catch(() => null);
    const pg = j && j.query && j.query.pages && j.query.pages[0], im = pg && pg.pageimage;
    if (!im) { note("Wikipédia " + lang + " « " + sl.title + " » : pas de photo principale"); continue; }
    const f = await commonsFile(im);
    if (!f) { note("Wikipédia " + lang + " : « " + im + " » n'est pas une photo libre de Commons"); continue; }
    // pour un musée, la photo principale est parfois une œuvre : on veut le bâtiment (nom, type ou façade dans le fichier)
    const cw = textWords(f.file, true), t = R.fold(f.file);
    const museum = /\b(musee|museum|fondation|galerie|collection)\b/.test(R.fold(place.title));
    if (badFile(f) || wdBad(f, place, cityName) || (museum && !(hits(R.words(place.title, cityName, CITY_WORDS), cw) || typeHit(place.title, cw) || FACADE.test(t)))) {
      note("Wikipédia " + lang + " : « " + f.file + " » refusée (pas le lieu lui-même)"); continue;
    }
    if (!strictGate(f, place, true, "Wikipédia " + lang)) continue;
    return Object.assign(f, { how: "Wikipédia (" + lang + ") « " + sl.title + " » → photo principale", wikidata: ent.q, d: ent.d });
  }
  return null;
}
// 3) image P18 de Wikidata
async function viaP18(place, ent, cityName) {
  const im = ent && claim(ent.e, "P18"); if (!im) return null;
  const f = await commonsFile(im);
  if (!f || wdBad(f, place, cityName)) { note("Wikidata " + ent.q + " : image refusée" + (f ? " (" + f.file + ")" : "")); return null; }
  if (!strictGate(f, place, true, "Wikidata " + ent.q)) return null;
  if (ent.osmAutour && !nameOk(place, cityName, f.file + " " + (f.objet || ""), { file: true })) { note("Wikidata " + ent.q + " (via OpenStreetMap) : « " + f.file + " » écartée, nom du lieu absent du titre et de la description"); return null; }
  return Object.assign(f, { how: ent.how + " → image", wikidata: ent.q, d: ent.d });
}
// 5) catégorie Commons du lieu (Wikidata P373 ou étiquette OSM), puis fichier/étiquette image d'OSM
async function viaCommonsCategory(place, ent, tags, cityName) {
  let cat = ent && claim(ent.e, "P373");
  if (!cat && tags && /^Category:/i.test(tags.wikimedia_commons || "")) cat = tags.wikimedia_commons.replace(/^Category:/i, "");
  if (cat) {
    const j = await wm("action=query&generator=categorymembers&gcmtype=file&gcmlimit=50&gcmtitle=" + encodeURIComponent("Category:" + cat) + II);
    const pages = (j && j.query && j.query.pages) || [];
    const f = pickFiles(pages, place, cityName, true, !!ent, "Catégorie « " + cat + " »");
    note("Catégorie Commons « " + cat + " » : " + pages.length + " photos, " + (f ? "retenue « " + f.file + " »" : "aucune avec le nom du lieu"));
    if (f) return Object.assign(f, { how: "Catégorie Commons « " + cat + " »", wikidata: ent && ent.q });
  }
  if (tags) {
    const im = String(tags.image || ""), wc = String(tags.wikimedia_commons || "");
    const m = (/^File:/i.test(wc) && [0, wc]) || im.match(/commons\.wikimedia\.org\/wiki\/(File:[^?#]+)/i) || im.match(/^(File:.+)$/i);
    if (m) {
      const f = await commonsFile(decodeURIComponent(m[1]));
      // le nom du lieu doit figurer dans le titre ou la description du fichier (règle du 14 déc. 2026)
      if (f && !badFile(f) && !refused(f.file, place.title) && nameOk(place, cityName, f.file + " " + (f.objet || ""), { file: true }) && strictGate(f, place, true, "OSM")) return Object.assign(f, { how: "OpenStreetMap (photo du lieu sur Commons)" });
      if (f) note("OpenStreetMap : photo « " + f.file + " » écartée (nom du lieu absent du titre et de la description, ou refusée)");
    }
  }
  return null;
}
// Wikimedia Commons : photos géolocalisées autour du lieu, au titre ou à la description qui correspond
async function viaCommonsGeo(place, cityName, radiusM) {
  const j = await wm("action=query&generator=geosearch&ggsnamespace=6&ggslimit=" + (radiusM > 300 ? 150 : 40) + "&ggsradius=" + radiusM + "&ggscoord=" + place.lat + "|" + place.lng +
    "&prop=imageinfo|coordinates|categories&clshow=!hidden&cllimit=max&iiprop=url|extmetadata|mime|size&iiurlwidth=960");
  const pages = (j && j.query && j.query.pages) || [];
  let best = null;
  for (const pg of pages) {
    const ii = pg.imageinfo && pg.imageinfo[0], c = pg.coordinates && pg.coordinates[0];
    if (!ii || !c) continue;
    const f = meta(infoOf(pg.title, ii), pg); if (!f || badFile(f) || refused(f.file, place.title)) continue;
    const d = haversineM(place.lat, place.lng, c.lat, c.lon);
    if (d > radiusM || !nameOk(place, cityName, f.file + " " + f.objet + (isHomonymProne(place) ? " " + f.cats.join(" ") : ""), { file: true })) continue;
    // « Théâtre de la Porte Saint-Martin », « Musée de la Poste » : une photo prise autour doit nommer le théâtre / le musée, pas seulement la porte (14 déc. 2026)
    { const w0 = (R.fold(place.title).match(/^(theatre|musee|eglise|chapelle|cinema|galerie|maison|fondation|palais|hotel)\b/) || [])[1];
      if (w0 && !textWords(f.file + " " + f.objet, true).some((y) => same(w0, y) || (EN[w0] && same(EN[w0], y)))) continue; }
    if (!strictGate(f, place, false, "Commons autour")) continue;
    const sc = d - (FACADE.test(R.fold(f.file)) ? 40 : 0);
    if (!best || sc < best.sc) best = Object.assign(f, { d: Math.round(d), sc });
  }
  note("Commons autour (" + radiusM + " m) : " + pages.length + " photos, " + (best ? "retenue « " + best.file + " »" : "aucune au même nom"));
  if (best) delete best.sc;
  return best ? Object.assign(best, { how: "Wikimedia Commons (photo à " + best.d + " m, nom vérifié)" }) : null;
}
// ---------- sources supplémentaires pour les lieux encore sans photo (plages, monuments, nature) ----------
// A) DATAtourisme : fiche officielle la plus proche portant le même nom, puis sa photo (crédit et licence gardés).
//    Liste des fiches : export national « Lieux » de DATAtourisme sur data.gouv.fr (nom, position, identifiant).
//    Photo : API officielle DATAtourisme (clé personnelle dans le secret GitHub DATATOURISME_API_KEY).
const DT_CSV = "https://www.data.gouv.fr/api/1/datasets/r/cf247ad9-5bcd-4c8a-8f4d-f49f0803bca1";
const DT_API = "https://api.datatourisme.fr", DT_KEY = process.env.DATATOURISME_API_KEY || "";
const DT_DIR = path.join(OUT_DIR, "_datatourisme");
// Listes de travail compressées : en clair, elles occupaient 110 Mo sur le site (1 Go au plus chez GitHub), contre moins de 10.
const zlib = require("zlib");
function dtLire(file) { return JSON.parse(fs.existsSync(file + ".gz") ? zlib.gunzipSync(fs.readFileSync(file + ".gz")) : fs.readFileSync(file, "utf8")); }
function dtEcrire(file, o) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".gz", zlib.gzipSync(JSON.stringify(o), { level: 9 }));
  if (fs.existsSync(file)) fs.unlinkSync(file);   // ancienne liste en clair
}
// node photos-verifiees.js --compresser : range les listes déjà enregistrées, sans rien télécharger
function dtCompresser() {
  let n = 0;
  for (const f of fs.readdirSync(DT_DIR)) if (/\.json$/.test(f)) { const p = path.join(DT_DIR, f); dtEcrire(p, JSON.parse(fs.readFileSync(p, "utf8"))); n++; }
  console.log(n + " listes DATAtourisme compressées"); return n;
}
let DT_ROWS = null, DT_FORM = null, DT_REQ = 0;
async function dtRows(key, city) {
  if (DT_ROWS) return DT_ROWS;
  const file = path.join(DT_DIR, key + ".json");
  try { const c = dtLire(file); if ((Date.now() - Date.parse(c.maj)) / 86400000 < 30) { console.log("   DATAtourisme : " + c.rows.length + " fiches autour (liste du " + c.maj + ")"); return (DT_ROWS = c.rows); } } catch (e) {}
  const t0 = Date.now(), st = stat("datatourisme-liste"); st.requetes++;
  const rows = [];
  try {
    const r = await fetch(DT_CSV, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(240000) });
    if (!r.ok || !r.body) throw new Error("HTTP " + r.status);
    const dec = new TextDecoder("utf-8"); let rec = [], field = "", q = false, header = null, n = 0;
    const dLat = 15 / 111, dLng = 15 / (111 * Math.cos(city.lat * Math.PI / 180));
    const endRec = () => {
      rec.push(field); field = "";
      if (!header) { header = rec; }
      else {
        n++;
        const lat = parseFloat(rec[2]), lng = parseFloat(rec[3]);
        if (isFinite(lat) && Math.abs(lat - city.lat) < dLat && Math.abs(lng - city.lng) < dLng && rec[0])
          rows.push({ n: rec[0].trim(), la: lat, lo: lng, c: String(rec[1] || "").slice(0, 200), u: String(rec[rec.length - 1] || "").trim() });
      }
      rec = [];
    };
    for await (const chunk of r.body) {
      const s = dec.decode(chunk, { stream: true });
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (q) { if (ch === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch; }
        else if (ch === '"') q = true;
        else if (ch === ",") { rec.push(field); field = ""; }
        else if (ch === "\n") endRec();
        else if (ch !== "\r") field += ch;
      }
    }
    if (field || rec.length) endRec();
    console.log("   DATAtourisme : export national lu (" + n + " fiches), " + rows.length + " à moins de 15 km (" + Math.round((Date.now() - t0) / 1000) + " s) ; colonnes : " + (header || []).slice(0, 4).join(", ") + " … " + (header || []).slice(-1));
  } catch (e) { st.erreurs++; console.log("   DATAtourisme : export national indisponible (" + e.message + ")"); return (DT_ROWS = []); }
  finally { st.ms += Date.now() - t0; }
  dtEcrire(file, { maj: TODAY, rows });
  return (DT_ROWS = rows);
}
function dtFirstText(v) {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) { for (const x of v) { const t = dtFirstText(x); if (t) return t; } return ""; }
  if (typeof v === "object") { for (const k of ["@value", "fr", "value", "legalName", "name", "label"]) if (k in v) { const t = dtFirstText(v[k]); if (t) return t; } for (const x of Object.values(v)) { const t = dtFirstText(x); if (t) return t; } }
  return "";
}
function dtImage(rep) {
  let out = "";
  (function walk(v, key) {
    if (out || v == null) return;
    if (typeof v === "string") { if (/^https:\/\//i.test(v) && (/locator|url|contentUrl|source/i.test(key || "") || /\.(jpe?g|png|webp)(\?|$)/i.test(v))) out = v; return; }
    if (Array.isArray(v)) { for (const x of v) walk(x, key); return; }
    if (typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
  })(rep, "");
  return out;
}
function dtRights(rep) {
  let h = "";
  (function walk(v) {
    if (h || v == null || typeof v !== "object") return;
    if (Array.isArray(v)) { for (const x of v) walk(x); return; }
    for (const [k, x] of Object.entries(v)) { if (/rightsHolder|copyright|credit|author|photographer|creator/i.test(k)) { const t = dtFirstText(x); if (t) { h = t; return; } } walk(x); }
  })(rep);
  return h.replace(/\s+/g, " ").trim().slice(0, 80);
}
// une fiche par son identifiant : l'API n'est pas documentée ici, on essaie plusieurs formes et on garde celle qui marche
const DT_FORMS = [
  (u, n) => DT_API + "/v1/placeOfInterest/" + u + "?lang=fr",
  (u, n) => DT_API + "/v1/catalog/" + u + "?lang=fr",
  (u, n) => DT_API + "/v1/placeOfInterest?uuid=" + u + "&lang=fr",
  (u, n) => DT_API + "/v1/catalog?uuid=" + u + "&lang=fr",
  (u, n) => DT_API + "/v1/placeOfInterest?filters=uuid%5Beq%5D%3D" + u + "&lang=fr",
  (u, n) => DT_API + "/v1/placeOfInterest?page_size=100&lang=fr&fields=uri,uuid,label,hasMainRepresentation,hasRepresentation,hasBeenCreatedBy&search=" + encodeURIComponent(n),
  (u, n) => DT_API + "/v1/placeOfInterest?page_size=100&lang=fr&q=" + encodeURIComponent(n),
  (u, n) => DT_API + "/v1/placeOfInterest?page_size=100&lang=fr&label=" + encodeURIComponent(n),
  (u, n) => DT_API + "/v1/placeOfInterest?page_size=100&lang=fr&name=" + encodeURIComponent(n),
  (u, n) => DT_API + "/v1/catalog?page_size=100&lang=fr&search=" + encodeURIComponent(n),
];
let DT_SHOWN = false;
async function dtObject(uri, name) {
  const u = String(uri).split("/").pop().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!u || !DT_KEY || DT_REQ > 300 || DT_FORM === -1) return null;
  const forms = DT_FORM != null ? [DT_FORM] : DT_FORMS.map((_, i) => i);
  for (const i of forms) {
    DT_REQ++;
    const t0 = Date.now(), st = stat("datatourisme"); st.requetes++;
    let j = null;
    try {
      const r = await fetch(DT_FORMS[i](u, name || ""), { headers: { "X-API-Key": DT_KEY, Accept: "application/json" }, signal: AbortSignal.timeout(DELAI_MS) });
      if (r.ok) j = await r.json(); else { st.erreurs++; if (DT_FORM == null) console.log("   DATAtourisme : forme " + i + " → HTTP " + r.status); }
    } catch (e) { st.erreurs++; }
    st.ms += Date.now() - t0;
    if (!j) continue;
    const objs = [].concat(j.objects || j.results || (j.uri || j["@id"] ? [j] : []));
    if (!DT_SHOWN && objs.length) { DT_SHOWN = true; console.log("   DATAtourisme : réponse = clés " + Object.keys(j).join(",") + " ; meta " + JSON.stringify(j.meta || {}).slice(0, 300) + " ; objet = " + Object.keys(objs[0]).slice(0, 25).join(",") + " ; uri " + String(objs[0].uri || objs[0]["@id"] || "").slice(0, 80) + " ; uuid " + objs[0].uuid); }
    const o = objs.find((x) => String(x.uri || x["@id"] || "").split("/").pop() === u || x.uuid === u);
    if (o && !o.hasMainRepresentation && !o.hasRepresentation) note("DATAtourisme : la fiche est rendue sans champ photo (clés : " + Object.keys(o).join(",") + ")");
    if (o) { if (DT_FORM == null) { DT_FORM = i; console.log("   DATAtourisme : fiche par identifiant = forme " + i); } return o; }
    if (DT_FORM == null) console.log("   DATAtourisme : forme " + i + " → réponse sans la fiche (" + objs.length + " objets)");
  }
  if (DT_FORM == null) { DT_FORM = -1; console.log("   DATAtourisme : aucune forme de l'API ne rend une fiche par identifiant, source mise de côté pour ce passage"); }
  return null;
}
const HEBERGEMENT = /\b(hotel|b ?& ?b|b and b|residence|camping|gite|chambres? d.hotes?|auberge|appartement|restaurant|brasserie)\b/;
async function viaDatatourismeApi(place, key, city) {
  if (place.lat == null || place.noGeo) return null;
  const rows = await dtRows(key, city);
  const max = isBeachLike(place) ? 1500 : R.isLarge(place.title) ? 600 : 300;
  const pw = R.words(place.title, city.name, CITY_WORDS);
  let best = null;
  for (const x of rows) {
    const d = haversineM(place.lat, place.lng, x.la, x.lo); if (d > max) continue;
    const same = R.fold(x.n) === R.fold(place.title), cw = textWords(x.n, false), h = hits(pw, cw);
    if (!(same || (pw.length && h >= Math.min(2, pw.length) && (pw.length > 1 || typeHit(place.title, cw))))) continue;
    // fiche d'hébergement ou de restaurant qui porte le nom du lieu (« B&B Hôtel Marseille Parc Chanot ») : ce n'est pas le lieu
    if (HEBERGEMENT.test(R.fold(x.n)) && !HEBERGEMENT.test(R.fold(place.title))) continue;
    if (refused("datatourisme:" + String(x.u).split("/").pop(), place.title)) continue;   // photo refusée au contrôle humain
    if (!best || d < best.d) best = { x, d };
  }
  if (!best) { note("DATAtourisme : aucune fiche au même nom à moins de " + max + " m (" + rows.length + " fiches autour)"); return null; }
  note("DATAtourisme : fiche « " + best.x.n + " » à " + Math.round(best.d) + " m");
  if (!DT_KEY) { note("DATAtourisme : clé API absente, photo non récupérée"); return null; }
  const o = await dtObject(best.x.u, best.x.n); if (!o) return null;
  const rep = o.hasMainRepresentation || o.hasRepresentation;
  const img = dtImage(rep); if (!img) { note("DATAtourisme : la fiche n'a pas de photo"); return null; }
  const creator = dtFirstText(o.hasBeenCreatedBy || o.createdBy).slice(0, 60);
  const credit = dtRights(rep);
  return { u: img, page: String(best.x.u || ""), auteur: credit || creator || "office de tourisme", source: creator, licence: "DATAtourisme (Licence Ouverte Etalab 2.0)",
    licenceUrl: "https://www.etalab.gouv.fr/licence-ouverte-open-licence", file: "datatourisme:" + String(best.x.u).split("/").pop(), d: Math.round(best.d),
    how: "DATAtourisme : fiche « " + best.x.n + " » à " + Math.round(best.d) + " m" + (creator ? " (" + creator + ")" : "") };
}
// C) catégories Commons de la commune (« Beaches of Ramatuelle », « Churches in Gassin »…) et leurs sous-catégories
const COMMUNE = {}, TREE = {};
async function communeCat(place) {
  const k = place.lat.toFixed(2) + "," + place.lng.toFixed(2); if (k in COMMUNE) return COMMUNE[k];
  const q = 'SELECT ?c ?cat ?d WHERE { SERVICE wikibase:around { ?c wdt:P625 ?loc . bd:serviceParam wikibase:center "Point(' + place.lng + " " + place.lat + ')"^^geo:wktLiteral . bd:serviceParam wikibase:radius "6" . bd:serviceParam wikibase:distance ?d . }' +
    " ?c wdt:P31 wd:Q484170 ; wdt:P373 ?cat . } ORDER BY ?d LIMIT 1";
  let j = null; try { j = await sparql(q); } catch (e) { j = null; }
  const b = j && j.results && j.results.bindings[0];
  return (COMMUNE[k] = b ? b.cat.value : null);
}
const THEME_CAT = /\b(beach|beaches|plage|plages|coast|coasts|coastline|coastlines|calanques?|coves?|bays?|capes?|church|churches|chapel|chapels|eglise|chapelle|religious|monument|monuments|heritage|historique|castle|castles|chateau|fort|forts|fortification|tower|towers|lighthouse|lighthouses|phare|museum|museums|musee|mill|mills|moulin|villa|villas|dolmen|archaeolog\w*|building|buildings|landmark\w*|park|parks|garden|gardens|nature|natural|cape|peninsula|hill|hills|forest|vineyard\w*|tourism|tourist|attraction\w*)\b/;
async function catTree(cat) {
  if (TREE[cat]) return TREE[cat];
  const out = [], seen = new Set([cat]); let level = [cat];
  for (let depth = 0; depth < 2 && level.length; depth++) {
    const next = [];
    for (const c of level.slice(0, 25)) {
      const j = await wm("action=query&list=categorymembers&cmtype=subcat&cmlimit=200&cmtitle=" + encodeURIComponent("Category:" + c));
      for (const m of (j && j.query && j.query.categorymembers) || []) {
        const t = m.title.replace(/^Category:/, ""); if (seen.has(t)) continue; seen.add(t);
        out.push(t);
        if (THEME_CAT.test(R.fold(t))) next.push(t);
      }
    }
    level = next;
  }
  return (TREE[cat] = out);
}
const pageObjet = (pg) => { const m = pg.imageinfo && pg.imageinfo[0] && pg.imageinfo[0].extmetadata; return m && m.ImageDescription ? String(m.ImageDescription.value).replace(/<[^>]+>/g, " ").slice(0, 400) : ""; };
async function viaCommuneCategories(place, cityName) {
  if (place.lat == null || place.noGeo) return null;
  const cc = await communeCat(place); if (!cc) { note("Commune : pas de catégorie Commons trouvée"); return null; }
  const subs = await catTree(cc);
  const pw = R.words(place.title, cityName, CITY_WORDS);
  // 1) une sous-catégorie au nom du lieu (« Plage de l'Escalet ») : ses photos montrent le lieu
  const beachCat = (t) => /\b(beach|beaches|plage|plages|calanque|cove|crique)\b/.test(R.fold(t));
  const own = subs.filter((t) => { const cw = textWords(t, false); return pw.length ? hits(pw, cw) >= Math.min(2, pw.length) && (pw.length > 1 || typeHit(place.title, cw) || (isBeachLike(place) && beachCat(t))) : false; });
  for (const c of own.slice(0, 3)) {
    const j = await wm("action=query&generator=categorymembers&gcmtype=file&gcmlimit=50&gcmtitle=" + encodeURIComponent("Category:" + c) + II);
    const f = pickFiles(((j && j.query && j.query.pages) || []).filter((pg) => nameInFile({ file: pg.title.replace(/^File:/, ""), objet: pageObjet(pg) }, place, cityName) || FACADE.test(R.fold(pg.title))), place, cityName, false, true, "Catégorie « " + c + " »");
    note("Catégorie de la commune « " + c + " » : " + (f ? "retenue « " + f.file + " »" : "aucune photo utilisable"));
    if (f) return Object.assign(f, { how: "Catégorie Commons « " + c + " » (commune : " + cc + ")" });
  }
  // 2) les catégories thématiques de la commune (« Beaches of Ramatuelle ») : seulement un fichier au nom du lieu
  const beach = isBeachLike(place);
  const themed = subs.filter((t) => { const f = R.fold(t); return beach ? /\b(beach|beaches|plage|plages|coast|coasts|coastline|calanques?|coves?|bays?)\b/.test(f) : THEME_CAT.test(f) && !/\b(beach|beaches|plage|plages)\b/.test(f); });
  for (const c of [cc].concat(themed).slice(0, 6)) {
    const j = await wm("action=query&generator=categorymembers&gcmtype=file&gcmlimit=100&gcmtitle=" + encodeURIComponent("Category:" + c) + II);
    const f = pickFiles(((j && j.query && j.query.pages) || []).filter((pg) => nameInFile({ file: pg.title.replace(/^File:/, ""), objet: pageObjet(pg) }, place, cityName)), place, cityName, true, true, "Catégorie « " + c + " »");
    if (f) { note("Catégorie de la commune « " + c + " » : retenue « " + f.file + " »"); return Object.assign(f, { how: "Catégorie Commons « " + c + " » (fichier au nom du lieu)" }); }
  }
  note("Catégories de la commune « " + cc + " » (" + subs.length + " sous-catégories) : aucune photo au nom du lieu");
  return null;
}
let DT = null;
function viaDatatourisme(place) {
  if (!/^dt-place-/.test(place.id)) return null;
  if (DT === null) { try { DT = JSON.parse(fs.readFileSync("dt-photos.json", "utf8")); } catch (e) { DT = {}; } }
  const r = DT[place.id.slice(9)];
  if (!r || !r.u) return null;
  return { u: r.u, page: "", auteur: r.s || "office de tourisme", licence: "DATAtourisme (Licence Ouverte)", licenceUrl: "https://www.etalab.gouv.fr/licence-ouverte-open-licence", how: "DATAtourisme", file: r.u };
}
// ---------- photothèque du patrimoine de la Région Île-de-France (Licence Ouverte 2.0) — 14 déc. 2026 ----------
// Jeu de données « photos-patrimoine » (data.iledefrance.fr, aussi sur data.gouv.fr « Le patrimoine francilien en images »).
// Les noms des champs sont lus dans le schéma du jeu de données au 1er appel (ils ne sont pas documentés de façon stable).
// Une photo n'est gardée que si sa légende ou son titre porte le nom du lieu, prise à moins de 300 m, et pas un détail ni un plan.
const IDF_API = "https://data.iledefrance.fr/api/explore/v2.1/catalog/datasets/photos-patrimoine";
let IDF = null;
const enIdf = (c) => c && c.lat > 48.1 && c.lat < 49.25 && c.lng > 1.4 && c.lng < 3.6;
async function idfSchema() {
  if (IDF !== null) return IDF;
  const j = await getJson(IDF_API, null, "idf", 1000).catch(() => null);
  const f = (j && j.fields) || [];
  const geo = f.find((x) => x.type === "geo_point_2d"), noms = (re) => f.filter((x) => re.test(x.name + " " + (x.label || ""))).map((x) => x.name);
  IDF = geo ? { geo: geo.name, texte: noms(/titre|l.gende|legende|description|d.nomination|denomination|intitul|sujet|title|caption|appellation/i),
    auteur: noms(/photograph|auteur|author|cr.dit|credit/i), image: f.filter((x) => x.type === "file").map((x) => x.name), tous: f.map((x) => x.name) } : false;
  console.log("   Île-de-France (photothèque) : " + (IDF ? "champs " + JSON.stringify(IDF) : "schéma illisible, source mise de côté"));
  return IDF;
}
function idfImage(rec, sc) {
  for (const k of sc.image) { const v = rec[k]; if (v && v.url) return v.url; }
  for (const k of sc.tous) { const v = rec[k]; if (typeof v === "string" && /^https?:\/\/\S+\.(jpe?g|png|webp)(\?|$)/i.test(v)) return v; }
  return null;
}
async function viaIdf(place, city) {
  if (place.lat == null || place.noGeo || !enIdf(city)) return null;
  // une photo de la photothèque déjà refusée pour ce lieu (non vue au contrôle) : on ne passe pas à la suivante de la même série
  const tf = "|" + R.fold(place.title); for (const k of REFUS_LIEU) if (k.startsWith("idf:") && k.endsWith(tf)) { note("Île-de-France (photothèque) : déjà refusée pour ce lieu, à contrôler à la main"); return null; }
  const sc = await idfSchema(); if (!sc) return null;
  const q = IDF_API + "/records?limit=60&where=" + encodeURIComponent("within_distance(" + sc.geo + ", geom'POINT(" + place.lng + " " + place.lat + ")', 300m)");
  const j = await getJson(q, null, "idf", 1000).catch(() => null);
  const recs = (j && j.results) || [];
  let best = null;
  for (const rec of recs) {
    const texte = sc.texte.map((k) => rec[k]).filter((v) => typeof v === "string").join(" — ");
    if (!texte || !nameOk(place, city.name, texte, {})) continue;
    if (/\b(detail|vitrail|vitraux|plan|dessin|carte|releve|coupe|elevation|tableau|statue|objet|mobilier|inscription|blason|serrure|chapiteau)\b/.test(R.fold(texte))) continue;
    const u = idfImage(rec, sc); if (!u) continue;
    const g = rec[sc.geo], d = g && g.lat != null ? haversineM(place.lat, place.lng, g.lat, g.lon) : 300;
    const file = "idf:" + (rec.recordid || rec.id || rec[sc.tous[0]] || u.split("/").pop());
    if (refused(file, place.title)) continue;
    const sc2 = d - (/\b(vue d.ensemble|facade|exterieur|vue generale|entree)\b/.test(R.fold(texte)) ? 150 : 0);
    if (!best || sc2 < best.sc) best = { sc: sc2, u, d: Math.round(d), file, texte, auteur: sc.auteur.map((k) => rec[k]).filter((v) => typeof v === "string" && v).join(", ") };
  }
  note("Île-de-France (photothèque) : " + recs.length + " photos à moins de 300 m, " + (best ? "retenue « " + best.texte.slice(0, 90) + " »" : "aucune au nom du lieu"));
  if (!best) return null;
  return { u: best.u, page: "https://phototheque-patrimoine.iledefrance.fr/", auteur: (best.auteur || "Région Île-de-France, Inventaire général du patrimoine culturel").slice(0, 80),
    source: "Région Île-de-France", licence: "Licence Ouverte 2.0", licenceUrl: "https://www.etalab.gouv.fr/licence-ouverte-open-licence", file: best.file, d: best.d,
    how: "Photothèque du patrimoine de la Région Île-de-France : « " + best.texte.slice(0, 120) + " » à " + best.d + " m" };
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
  for (let tour = 0; tour < 2; tour++) for (const ep of OVERPASS) {
    await polite("overpass", tour ? 15000 : 3000);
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

// ---------- lieux essentiels : plages, places, lieux emblématiques, sites naturels (13 déc. 2026) ----------
// Whazup n'avait presque aucune plage ni place : le robot les collecte dans OpenStreetMap (avec un nom) et les écrit dans
// data/lieux-essentiels/<ville>.json (fichiers NOUVEAUX). L'affichage (photo-verifiee.js) les ajoute comme lieux « À voir ».
const ESS_DIR = "data/lieux-essentiels";
const ESS_MAX = 90;   // lieux essentiels au plus par ville (les plus notables d'abord)
// genre de lieu essentiel, d'après les étiquettes OSM (ordre = priorité)
const KINDS = [
  ["plage", (t) => t.natural === "beach" || /^(beach_resort|bathing_place)$/.test(t.leisure || "") || (t.natural === "bay" && /^(calanque|crique|anse)/i.test(t.name))],
  ["lac", (t) => t.natural === "water" && /^(lake|reservoir|lagoon|pond)$/.test(t.water || "")],
  ["place", (t) => t.place === "square" || (t.highway === "pedestrian" && /^(place|parvis|esplanade)/i.test(t.name))],
  ["port", (t) => /vieux[- ]port/i.test(t.name) || t.harbour === "yes" || t.leisure === "marina"],
  ["front de mer", (t) => /front de mer|promenade des|promenade du/i.test(t.name)],
  ["halles", (t) => /halles?/i.test(t.name) && (t.amenity === "marketplace" || /^(market|retail|yes)$/.test(t.building || ""))],
  ["phare", (t) => t.man_made === "lighthouse"],
  ["remparts", (t) => t.historic === "city_walls"],
  ["parc", (t) => /^(park|garden)$/.test(t.leisure || "")],
  ["forêt", (t) => t.natural === "wood" || t.landuse === "forest"],
  ["belvédère", (t) => t.tourism === "viewpoint"],
  ["cascade", (t) => t.waterway === "waterfall"],
  ["grotte", (t) => t.natural === "cave_entrance"],
  ["falaise", (t) => t.natural === "cliff"],
  ["gorges", (t) => t.natural === "gorge" || (t.natural === "valley" && /gorges?/i.test(t.name))],
  ["sommet", (t) => t.natural === "peak"],
  ["sentier", (t) => t.route === "hiking"],
  ["pont", (t) => t.bridge === "yes" || t.man_made === "bridge"],
  ["fontaine", (t) => t.amenity === "fountain"],
  ["quai", (t) => /^quai/i.test(t.name) && !!t.highway],
  ["quartier", (t) => /^(quarter|neighbourhood)$/.test(t.place || "")],
  ["rue", (t) => !!t.highway],
  ["église", (t) => t.amenity === "place_of_worship" || /^(cathedral|church|chapel)$/.test(t.building || "")],
];
function essQuery(c) {
  const A = (r) => "(around:" + r + "," + c.lat + "," + c.lng + ")", far = A(12000), mid = A(5000), near = A(2500);
  // 3 petites requêtes plutôt qu'une grosse (les serveurs OpenStreetMap refusaient la grosse) :
  // 1) plages et baignade, 2) places et lieux emblématiques du centre, 3) nature, patrimoine et rues emblématiques
  const W = (body) => "[out:json][timeout:90];(" + body + ");out center tags;";
  return [W(
    'nwr["natural"="beach"]["name"]' + far + ';nwr["leisure"~"^(beach_resort|bathing_place)$"]["name"]' + far + ";" +
    'nwr["natural"="bay"]["name"~"^(calanque|crique|anse)",i]' + far + ';nwr["natural"="water"]["water"~"^(lake|reservoir|lagoon)$"]["name"]["wikidata"]' + far + ";"), W(
    'nwr["place"="square"]["name"]' + near + ';way["highway"="pedestrian"]["area"="yes"]["name"~"^(place|parvis|esplanade)",i]' + near + ";" +
    'nwr["name"~"halles?",i]["amenity"="marketplace"]' + near + ';nwr["name"~"^(les )?halles?",i]["building"]' + near + ";" +
    'nwr["name"~"vieux[- ]port|front de mer|promenade d",i]' + mid + ';nwr["harbour"="yes"]["name"]' + mid + ';nwr["leisure"="marina"]["name"]' + mid + ";"), W(
    'nwr["man_made"="lighthouse"]["name"]' + far + ';nwr["historic"="city_walls"]["name"]' + mid + ";" +
    'nwr["leisure"~"^(park|garden)$"]["name"]["wikidata"]' + mid + ';nwr["natural"="wood"]["name"]["wikidata"]' + far + ';nwr["landuse"="forest"]["name"]["wikidata"]' + far + ";" +
    'nwr["tourism"="viewpoint"]["name"]' + far + ';nwr["waterway"="waterfall"]["name"]' + far + ';nwr["natural"~"^(cave_entrance|cliff|gorge|peak)$"]["name"]["wikidata"]' + far + ";" +
    'relation["route"="hiking"]["name"]["wikidata"]' + far + ';way["bridge"="yes"]["name"]["wikidata"]' + mid + ';nwr["man_made"="bridge"]["name"]["wikidata"]' + mid + ";" +
    'nwr["amenity"="fountain"]["name"]["wikidata"]' + mid + ';nwr["place"~"^(quarter|neighbourhood)$"]["name"]["wikidata"]' + mid + ";" +
    'way["highway"]["name"~"^(quai|rue|cours|promenade|allee|allées|avenue|boulevard)",i]["wikidata"]' + mid + ";" +
    'nwr["amenity"="place_of_worship"]["name"]["wikidata"]' + mid + ";")];
}
const OVP_BUDGET_MS = +(process.env.OVERPASS_MAX_S || 180) * 1000;   // au plus 3 min d'OpenStreetMap par passage : le reste au passage suivant
// secours quand OpenStreetMap ne répond pas : les mêmes types de lieux, pris dans Wikidata (service de requêtes, qui répond depuis GitHub)
const WD_KIND = [
  { r: 12, c: { Q40080: { natural: "beach" }, Q31615: { natural: "beach" }, Q23397: { natural: "water", water: "lake" }, Q131681: { natural: "water", water: "lake" }, Q187223: { natural: "water", water: "lagoon" } } },
  { r: 3, c: { Q174782: { place: "square" }, Q283202: { harbour: "yes" }, Q721207: { harbour: "yes" }, Q44782: { harbour: "yes" } } },
  { r: 8, c: { Q39715: { man_made: "lighthouse" }, Q16748868: { historic: "city_walls" }, Q22698: { leisure: "park" }, Q1107656: { leisure: "garden" }, Q4421: { natural: "wood" },
    Q6017969: { tourism: "viewpoint" }, Q34038: { waterway: "waterfall" }, Q35509: { natural: "cave_entrance" }, Q107679: { natural: "cliff" }, Q150784: { natural: "gorge" },
    Q12280: { bridge: "yes" }, Q483453: { amenity: "fountain" }, Q15243209: { place: "quarter" }, Q2977: { amenity: "place_of_worship" } } },
];
async function essFromWikidata(c, part) {
  // grande ville (Paris…) : trop d'éléments dans le rayon, la requête dépasse le délai → on réessaie sur un rayon 3 fois plus petit
  return (await essFromWikidataR(c, part, WD_KIND[part].r)) || essFromWikidataR(c, part, Math.round(WD_KIND[part].r / 3 * 10) / 10);
}
async function essFromWikidataR(c, part, radius) {
  const k = WD_KIND[part];
  const q = 'SELECT ?i ?l ?c ?cls WHERE { SERVICE wikibase:around { ?i wdt:P625 ?c . bd:serviceParam wikibase:center "Point(' + c.lng + " " + c.lat + ')"^^geo:wktLiteral . bd:serviceParam wikibase:radius "' + radius + '". }' +
    " VALUES ?cls { " + Object.keys(k.c).map((x) => "wd:" + x).join(" ") + " } ?i wdt:P31 ?cls. ?i rdfs:label ?l FILTER(lang(?l) = \"fr\") } LIMIT 400";
  let j = null; try { j = await sparql(q); } catch (e) { j = null; }
  if (!j || !j.results) return null;
  const out = [], seen = new Set();
  for (const b of j.results.bindings) {
    const id = b.i.value.split("/").pop(), m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.c.value); if (!m || seen.has(id)) continue; seen.add(id);
    out.push({ type: "wd", id, lat: +m[2], lon: +m[1], tags: Object.assign({ name: b.l.value, wikidata: id }, k.c[b.cls.value.split("/").pop()]) });
  }
  return { elements: out };
}
async function overpassQuery(q) {
  const body = "data=" + encodeURIComponent(q);
  for (let tour = 0; tour < 2; tour++) for (const ep of OVERPASS) {
    if (stat("overpass").ms > OVP_BUDGET_MS) { if (!stat("overpass").coupe++) console.log("   Overpass : " + Math.round(OVP_BUDGET_MS / 60000) + " min dépassées dans ce passage, on n'insiste plus (reprise au prochain)"); return null; }
    await polite("overpass", tour ? 15000 : 3000);
    try {
      const t0 = Date.now(), st = stat("overpass"); st.requetes++;
      const r = await fetch(ep, { method: "POST", headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" }, body, signal: AbortSignal.timeout(60000) }).finally(() => { const ms = Date.now() - t0; st.ms += ms; if (ms > st.maxMs) st.maxMs = ms; });
      if (!r.ok) { st.erreurs++; throw new Error("HTTP " + r.status); }
      return await r.json();
    } catch (e) { console.log("   Overpass " + ep.split("/")[2] + " indisponible :", e.message); }
  }
  return null;
}
const KIND_LABEL = { plage: "Plage", lac: "Lac", place: "Place", port: "Port", "front de mer": "Front de mer", halles: "Halles", phare: "Phare", remparts: "Remparts", parc: "Parc ou jardin", "forêt": "Forêt", "belvédère": "Point de vue", cascade: "Cascade", grotte: "Grotte", falaise: "Falaise", gorges: "Gorges", sommet: "Sommet", sentier: "Sentier", pont: "Pont", fontaine: "Fontaine", quai: "Quai", quartier: "Quartier", rue: "Rue emblématique", "église": "Église" };
// Corrections humaines (lieux-corrections.json) : renommer un lieu essentiel, le rattacher à sa vraie ville ou le retirer
const CORR = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "lieux-corrections.json"), "utf8")).lieux || {}; } catch (e) { return {}; } })();
function corriger(list, key) {
  const out = [];
  for (const p of list) {
    const c = CORR[p.id]; if (!c) { out.push(p); continue; }
    if (c.ville !== key) { console.log("   correction humaine : « " + p.title + " » retiré de cette ville (" + (c.raison || "") + ")"); continue; }
    out.push(Object.assign({}, p, c.titre ? { title: c.titre } : {}, c.place ? { place: c.place } : {}));
  }
  for (const [id, c] of Object.entries(CORR)) {
    if (c.ville !== key || !c.titre || c.lat == null || out.some((p) => p.id === id)) continue;
    const mots = R.words(c.titre, "").filter((w) => !R.words(c.place || "", "").includes(w));
    if (out.some((p) => p.lat != null && haversineM(p.lat, p.lng, c.lat, c.lng) < 400 && R.words(p.title, "").some((w) => mots.includes(w)))) continue;   // déjà présent sous un autre identifiant
    const k = c.essentiel || "plage";
    out.push({ id, isPlace: true, essentiel: k, scene: k === "plage" ? "plage" : "village", city: key, category: "À voir", title: c.titre, date: null, time: "", place: c.place || "",
      lat: c.lat, lng: c.lng, price: "Accès libre", thumb: "", source: "openstreetmap", description: (KIND_LABEL[k] || "Lieu") + " référencé" + (/^(plage|place)$/.test(k) ? "e" : "") + " sur OpenStreetMap (© contributeurs OpenStreetMap, ODbL)." });
    console.log("   correction humaine : « " + c.titre + " » rattaché à cette ville");
  }
  return out;
}
async function essentials(key, city, existing) {
  const file = path.join(ESS_DIR, key + ".json"), majFile = path.join(ESS_DIR, "_maj.json");
  let old = []; try { old = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) {}
  let maj = {}; try { maj = JSON.parse(fs.readFileSync(majFile, "utf8")); } catch (e) {}
  const m = maj[key], mDate = typeof m === "string" ? m : m && m.date, fresh = mDate && (Date.now() - Date.parse(mDate)) / 86400000 < 30;
  const PLAGE = new Set(["plage", "lac"]), PLACE = new Set(["place", "port", "front de mer", "halles", "quai"]);
  const inferred = [old.some((p) => PLAGE.has(p.essentiel)), old.some((p) => PLACE.has(p.essentiel)), old.some((p) => !PLAGE.has(p.essentiel) && !PLACE.has(p.essentiel))];
  const done = fresh ? (typeof m === "string" ? inferred : m.ok || []) : [];   // listes d'avant la v2 : on juge sur leur contenu   // parties déjà obtenues (plages / places / nature)
  if (old.length && fresh && done.every(Boolean) && done.length === 3) {
    console.log("   lieux essentiels : liste du " + maj[key] + " reprise (" + old.length + ")");
    const cl = corriger(old, key); if (JSON.stringify(cl) !== JSON.stringify(old)) fs.writeFileSync(file, JSON.stringify(cl));
    const tags = {}; for (const p of cl) tags[p.id] = { wikidata: p.wikidata, name: p.title };
    return { list: cl, tags, missing: 0 };
  }
  const els = [], ok = [0, 1, 2].map((i) => !!done[i]); let got = 0;
  const qs = essQuery(city);
  for (let i = 0; i < qs.length; i++) {
    if (ok[i]) continue;
    let r = await overpassQuery(qs[i]);
    if (!r) { r = await essFromWikidata(city, i); if (r) console.log("   lieux essentiels : « " + ["plages", "places et ports", "nature et patrimoine"][i] + " » pris dans Wikidata (OpenStreetMap ne répond pas) : " + r.elements.length); }
    if (r) { ok[i] = true; got++; for (const e of r.elements || []) els.push(e); }
  }
  const PART = ["plages", "places et ports", "nature et patrimoine"];
  if (!ok.every(Boolean)) console.log("   lieux essentiels : manque encore « " + PART.filter((_, i) => !ok[i]).join(" », « ") + " » (OpenStreetMap), redemandé au prochain passage");
  if (!got) { if (old.length) console.log("   lieux essentiels : liste précédente gardée (" + old.length + ")"); const cl = corriger(old, key); if (cl.length && JSON.stringify(cl) !== JSON.stringify(old)) { fs.mkdirSync(ESS_DIR, { recursive: true }); fs.writeFileSync(file, JSON.stringify(cl)); } const tags = {}; for (const p of cl) tags[p.id] = { wikidata: p.wikidata, name: p.title }; return { list: cl, tags, missing: ok.filter((x) => !x).length }; }
  const j = { elements: els };
  const have = new Set(existing.concat(old).map((p) => R.fold(p.title)));
  const byName = {}, tags = {};
  for (const el of j.elements || []) {
    const t = el.tags || {}, name = String(t["name:fr"] || t.name || "").trim(); if (name.length < 3) continue;
    t.name = name;
    const ki = KINDS.findIndex(([, f]) => f(t)); if (ki < 0) continue;
    const lat = el.lat != null ? el.lat : el.center && el.center.lat, lng = el.lon != null ? el.lon : el.center && el.center.lon; if (lat == null) continue;
    const k = R.fold(name); if (have.has(k)) continue;   // déjà une fiche Whazup de ce nom dans la ville
    const d = haversineM(city.lat, city.lng, lat, lng);
    const score = ki * 1000 + (t.wikidata ? 0 : 400) + (t.wikipedia ? 0 : 100) + d / 100;
    const cur = byName[k];
    if (!cur || score < cur.score) byName[k] = { score, kind: KINDS[ki][0], el, t, lat, lng };
  }
  const pick = Object.values(byName).sort((a, b) => a.score - b.score).slice(0, Math.max(0, ESS_MAX - old.length));
  const list = old.concat(pick.map((x) => {
    const id = "ess-" + x.el.type + "-" + x.el.id;
    tags[id] = x.t;
    return { id, isPlace: true, essentiel: x.kind, scene: x.kind === "plage" ? "plage" : "village", city: key, category: "À voir", title: x.t.name,
      date: null, time: "", place: city.name, lat: +x.lat.toFixed(6), lng: +x.lng.toFixed(6), price: "Accès libre", thumb: "", source: "openstreetmap",
      description: KIND_LABEL[x.kind] + " référencé" + (/^(plage|place|forêt|grotte|falaise|cascade|fontaine|église|rue)$/.test(x.kind) ? "e" : "") + " sur OpenStreetMap (© contributeurs OpenStreetMap, ODbL).",
      wikidata: x.t.wikidata || undefined };
  }));
  for (const p of old) tags[p.id] = tags[p.id] || { wikidata: p.wikidata, name: p.title };
  const fixed = corriger(list, key); list.length = 0; for (const p of fixed) { list.push(p); tags[p.id] = tags[p.id] || { wikidata: p.wikidata, name: p.title }; }
  fs.mkdirSync(ESS_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(list));
  maj._v = 3; maj[key] = { date: ok.every(Boolean) ? TODAY : fresh ? mDate : TODAY, ok }; fs.writeFileSync(majFile, JSON.stringify(maj, null, 1));
  const n = {}; for (const p of list) n[p.essentiel] = (n[p.essentiel] || 0) + 1;
  console.log("   lieux essentiels : " + list.length + " (" + Object.entries(n).map(([k, v]) => v + " " + k).join(", ") + ")");
  return { list, tags, missing: ok.filter((x) => !x).length };
}

// ---------- contrôle strict pour les lieux homonymes (plages, places, quais, parcs…) ----------
// « Place de la République », « Place de la Mairie », « Grande Plage » existent dans des centaines de villes : la photo doit
// porter le nom du lieu ET une preuve de lieu (coordonnées du fichier tout près, ou nom de la ville, ou élément Wikidata
// dont la position a été vérifiée). Jamais une photo qui cite une autre ville lointaine ou une autre plage / place.
const HOMONYM_RE = /\b(plage|place|square|parvis|esplanade|quai|port|promenade|front de mer|halles?|jardin|parc|fontaine|pont|rue|cours|allee|avenue|boulevard|lac|crique|calanque|anse|cascade|belvedere|foret|bois|falaise|grotte|gorges?|sentier|quartier|marche|mairie|hotel de ville)\b/;
const isHomonymProne = (p) => !!p.essentiel || HOMONYM_RE.test(R.fold(p.title));
const isBeachLike = (p) => p.essentiel === "plage" || p.essentiel === "lac" || /\b(plage|crique|calanque|anse|lac|baie)\b/.test(R.fold(p.title));
let CITY_POS = {};   // mot distinctif d'un nom de ville → position (pour repérer une photo d'une autre ville)
const GENERIC_CITY_WORD = new Set(["saint", "sainte", "port", "mont", "ville", "bains", "plage", "grand", "grande", "vieux", "vieille", "nouvelle", "pont", "fort", "mer", "sur", "les", "lac", "bourg", "chateau", "cap", "baie", "ile", "iles", "pays", "val", "vallee", "haute", "haut", "basse", "bas"]);
let CUR_CITY = null;
function strictOk(f, place, evidence) {
  const city = CUR_CITY, text = [f.file, f.objet || "", (f.cats || []).join(" ")].join(" ");
  const tw = textWords(text.replace(/\.(jpe?g|png|webp|tiff?)\b/gi, " "), false), ft = " " + tw.join(" ") + " ";   // parenthèses comprises : « (Paris) »
  const own = new Set(R.fold(place.title + " " + city.name).split(/[^a-z0-9]+/));
  // 1) coordonnées du fichier : tout près du lieu
  let near = false;
  if (f.coord && place.lat != null) {
    const d = haversineM(place.lat, place.lng, f.coord.lat, f.coord.lon), max = isBeachLike(place) ? 2500 : R.isLarge(place.title) ? 1200 : 400;
    if (d > max) return "photo prise à " + Math.round(d) + " m du lieu";
    near = true;
  }
  // 2) une autre ville, lointaine, citée dans le fichier ou ses catégories
  for (const w of new Set(tw)) {
    const c = CITY_POS[w]; if (!c || own.has(w)) continue;
    if (haversineM(city.lat, city.lng, c.lat, c.lng) > 15000) return "cite une autre ville (« " + w + " »)";
  }
  // 3) le nom du lieu
  const pw = R.words(place.title, city.name, CITY_WORDS);
  if (pw.length) { if (hits(pw, tw) < Math.min(2, pw.length)) return "nom du lieu absent"; }
  else if (!ft.includes(" " + R.fold(place.title).split(/[^a-z0-9]+/).filter(Boolean).join(" ") + " ") &&
    // ou chaque mot du nom présent, en français ou en anglais (« Saint-Tropez Jetée Nord Lighthouse » pour « phare de Saint-Tropez »)
    !R.fold(place.title).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !/^(de|du|des|la|le|les|et|au|aux)$/.test(w)).every((w) => ft.includes(" " + w + " ") || (EN[w] && ft.includes(" " + EN[w] + " ")))) return "nom générique absent";
  // 4) une autre plage / place / … nommée dans le titre du fichier
  const fname = R.fold(f.file + " " + (f.objet || "")), re = /\b(plage|place|crique|calanque|anse|lac|jardin|parc|pont|quai|fontaine|square)\s+(?:(?:de|du|des|la|le|les|l|d)\s+)*([a-z]{4,})/g; let m;
  while ((m = re.exec(fname))) if (!R.COMMON.has(m[2]) && !pw.some((x) => same(x, m[2])) && !own.has(m[2])) return "nomme un autre lieu (« " + m[0] + " »)";
  // 5) preuve de lieu : coordonnées proches, nom de la ville (ou d'une voisine), ou élément Wikidata vérifié par sa position
  const cityHit = [...own].some((w) => w.length >= 4 && !GENERIC_CITY_WORD.has(w) && CITY_WORDS.has(w) && ft.includes(" " + w + " ")) ||
    tw.some((w) => CITY_POS[w] && haversineM(city.lat, city.lng, CITY_POS[w].lat, CITY_POS[w].lng) <= 15000);
  if (!near && !cityHit && !evidence) return "aucune preuve que c'est dans cette ville";
  return "";
}
function strictGate(f, place, evidence, src) {
  if (!f || !isHomonymProne(place)) return f;
  const why = strictOk(f, place, evidence);
  if (why) { note(src + " : « " + f.file + " » refusée (" + why + ")"); return null; }
  return f;
}

// groupe de lieu pour les décomptes
function groupOf(p) {
  const t = R.fold(p.title), k = p.essentiel || "";
  // « Plages et baignade » : seulement les lieux où l'on se baigne (14 déc. 2026, demande d'Eric). Les lacs, étangs, bassins et
  // réservoirs (lac Dziani, réservoirs de Montmartre ou de Montsouris, lac du parc de Bercy…) vont dans « Nature, parcs et points de vue »,
  // sauf si leur nom annonce une baignade.
  if (k === "plage" || /\b(plage|crique|calanque|anse|baignade|lido)\b/.test(t)) return "Plages et baignade";
  if (k === "lac" || /\b(lac|etang|bassin|reservoirs?|lagune)\b/.test(t)) return "Nature, parcs et points de vue";
  if (/^(place|port|front de mer|halles|quai|rue|quartier)$/.test(k) || /\b(place|parvis|esplanade|vieux[- ]port|front de mer|halles?|quai|mairie|hotel de ville)\b/.test(t)) return "Places et lieux emblématiques";
  if (/^(parc|forêt|belvédère|cascade|grotte|falaise|gorges|sommet|sentier)$/.test(k) || /\b(jardin|parc|foret|bois|belvedere|point de vue|cascade|grotte|falaise|gorges?|sentier|cap|mont|pointe)\b/.test(t)) return "Nature, parcs et points de vue";
  return "Monuments et musées";
}
// ---------- OpenStreetMap autour de la ville (14 déc. 2026) ----------
// Beaucoup de lieux Whazup (fiches des robots, lieux du code) n'ont pas d'identifiant OpenStreetMap. On cherche dans OSM l'objet
// du même nom, tout près, et on lit ses étiquettes « wikidata », « wikimedia_commons » et « image » : elles mènent à la photo ou à la
// catégorie Commons du lieu. La photo passe ensuite les mêmes contrôles qu'avant (nom du lieu dans le titre ou la description).
const OSM_STOP = new Set(["le", "la", "les", "de", "du", "des", "et", "au", "aux", "en", "sur", "l", "d", "the", "of"]);
const osmMots = (s) => { const v = new Set(R.fold((CUR_CITY && CUR_CITY.name) || "").split(/[^a-z0-9]+/)); return R.fold(s).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !OSM_STOP.has(w) && !v.has(w)); };
function memeNom(a, b) {
  if (R.fold(a) === R.fold(b)) return true;
  const x = osmMots(a), y = osmMots(b); if (!x.length || !y.length) return false;
  const court = x.length <= y.length ? x : y, long = court === x ? y : x;
  if (!court.every((w) => long.includes(w))) return false;
  return court.length >= 2 || (court[0].length >= 5 && long.length <= 2);
}
async function osmAutour(city, places) {
  let r0 = 1500; for (const p of places) if (p.lat != null) r0 = Math.max(r0, haversineM(city.lat, city.lng, p.lat, p.lng) + 600);
  const rayon = Math.min(Math.round(r0), 20000);
  const j = await overpassQuery('[out:json][timeout:120];nwr["name"][~"^(wikidata|wikimedia_commons|image)$"~"."](around:' + rayon + "," + city.lat + "," + city.lng + ");out tags center;");
  if (!j) return null;
  const list = [], byId = {};
  for (const el of j.elements || []) {
    const t = el.tags || {}, lat = el.lat != null ? el.lat : el.center && el.center.lat, lng = el.lon != null ? el.lon : el.center && el.center.lon;
    if (lat == null || !t.name) continue;
    const o = { id: el.type + "/" + el.id, name: t["name:fr"] || t.name, tags: t, lat, lng };
    list.push(o); byId["ess-" + el.type + "-" + el.id] = o;
  }
  return { list, byId, rayon };
}
function osmPareil(p, osm) {
  if (!osm) return null;
  if (osm.byId[p.id]) { const o = osm.byId[p.id]; return Object.assign({ d: Math.round(haversineM(p.lat, p.lng, o.lat, o.lng)) }, o); }   // lieu essentiel venu d'OSM : ses étiquettes complètes   // lieu essentiel : c'est déjà un objet OSM, on relit ses étiquettes complètes
  let best = null;
  for (const o of osm.list) {
    const exact = R.fold(o.name) === R.fold(p.title) || (o.tags.name && R.fold(o.tags.name) === R.fold(p.title));
    const d = haversineM(p.lat, p.lng, o.lat, o.lng); if (d > (exact || R.isLarge(p.title) ? 600 : 250)) continue;
    // « MAC — Musée d'Art Contemporain », « Château Borély — Musées des Arts Décoratifs… » : chaque partie du nom est essayée
    const parts = [p.title].concat(String(p.title).split(/\s+[—–-]\s+|[()]/).map((x) => x.trim()).filter((x) => x.length >= 4 && x !== p.title));
    if (!exact && !parts.some((t) => memeNom(o.name, t) || (o.tags.name && memeNom(o.tags.name, t)))) continue;
    const sc = d - (o.tags.wikimedia_commons || o.tags.image ? 100 : 0) - (exact ? 200 : 0);
    if (!best || sc < best.sc) best = Object.assign({ d: Math.round(d), sc }, o);
  }
  return best;
}
// ---------- lieux prioritaires (les plus connus d'abord) : photos-priorite.json, écrit à la main ----------
let PRIO = null;
function prioDe(key) { if (PRIO === null) { try { PRIO = JSON.parse(fs.readFileSync("photos-priorite.json", "utf8")); } catch (e) { PRIO = {}; } } return { v: String(PRIO._version || ""), ids: (PRIO.villes && PRIO.villes[key]) || [] }; }

// ---------- une ville ----------
async function doCity(key, city) {
  const file = path.join(OUT_DIR, key + ".json");
  let old = { items: {}, miss: {} };
  if (!process.env.DEPUIS_ZERO) try { old = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) {}
  CUR_CITY = Object.assign({ key }, city);
  const base = dataPlaces(key).concat(CODE.filter((p) => p.city === key), LANDMARKS.filter((p) => p.city === key));
  const ess = await essentials(key, city, base);
  // priorité : plages, places et lieux emblématiques, puis tous les autres lieux touristiques (même niveau entre eux)
  // lieu essentiel qui double un lieu déjà connu sous un autre nom, à moins de 200 m (2 mots distinctifs communs) : écarté
  const doublon = (e) => { const we = R.words(e.title, ""); return we.length >= 2 && base.some((b) => b.lat != null && e.lat != null && haversineM(b.lat, b.lng, e.lat, e.lng) < 200 && R.words(b.title, "").filter((x) => we.includes(x)).length >= 2); };
  const all = ess.list.filter((e) => !doublon(e)).concat(base);
  const seen = new Set(), places0 = all.filter((p) => R.isTourist(p) && !seen.has(p.id) && seen.add(p.id));
  // les lieux prioritaires (les plus connus, sans photo) passent en premier, un par un, dans l'ordre de la liste
  const prio = prioDe(key), rang = {}; prio.ids.forEach((id, i) => { rang[id] = i; });
  const places = places0.filter((p) => p.id in rang).sort((a, b) => rang[a.id] - rang[b.id]).concat(places0.filter((p) => !(p.id in rang)));
  const prioVu = Object.assign({}, old.prioVu || {});
  const tags0 = await osmTags(places.filter((p) => !old.items[p.id] && !/^ess-/.test(p.id)));
  const osmDown = tags0 === null;
  const tags = Object.assign({}, tags0 || {}, ess.tags);
  // OpenStreetMap autour : étiquettes wikidata / wikimedia_commons / image des lieux encore sans photo (même nom, tout près)
  const sansOsm = places.filter((p) => !old.items[p.id] && p.lat != null && !p.noGeo && !p.approx && !/^osm-place-/.test(p.id) && !(tags[p.id] && (tags[p.id].wikimedia_commons || tags[p.id].image)));
  const OSM_LIEN = {};
  if (sansOsm.length && !TIME_UP()) {
    const osm = await osmAutour(city, sansOsm); let n = 0;
    for (const p of sansOsm) { const m = osmPareil(p, osm); if (!m) continue; n++; OSM_LIEN[p.id] = m; tags[p.id] = Object.assign({}, m.tags, tags[p.id] && tags[p.id].wikidata ? { wikidata: tags[p.id].wikidata } : {}); }
    console.log("   OpenStreetMap autour (" + (osm ? Math.round(osm.rayon / 100) / 10 + " km" : "pas de réponse") + ") : " + (osm ? osm.list.length : 0) + " objets avec wikidata / wikimedia_commons / image ; " + n + " lieux sans photo reconnus sur " + sansOsm.length);
  }
  const items = Object.assign({}, old.items), miss = Object.assign({}, old.miss);
  for (const [id, it] of Object.entries(items)) if (it && it.file && (/^(datatourisme|mapillary|idf):/.test(it.file) ? (refused(it.file, it.titre) || (/^datatourisme:/.test(it.file) && HEBERGEMENT.test(R.fold(String(it.how || "").replace(/^[^«]*«|».*$/g, ""))) && !HEBERGEMENT.test(R.fold(it.titre)))) : (refused(it.file, it.titre) || artFile({ file: it.file }) ||
      (/\(commune : |\(fichier au nom du lieu\)/.test(it.how || "") && !nameInFile({ file: it.file }, { title: it.titre }, city.name) && !FACADE.test(R.fold(it.file)))))) { console.log("   photo retirée (contrôle humain) : " + it.titre + " ← « " + it.file + " »"); delete items[id]; delete miss[id]; }
  let reessaye = old.reessaye || "";
  if (REESSAYER && reessaye !== REESSAYER) { console.log("   " + city.name + " : " + Object.keys(miss).length + " lieux sans photo réessayés avec les nouvelles sources (" + REESSAYER + ")"); for (const k of Object.keys(miss)) delete miss[k]; reessaye = REESSAYER; }
  let tried = 0, stopped = false; const doubt = Object.assign({}, old.douteux || {}), essais = Object.assign({}, old.essais || {});
  for (const p of places) {
    if (items[p.id]) continue;
    const prioNeuf = p.id in rang && prioVu[p.id] !== prio.v;   // lieu prioritaire pas encore essayé avec cette liste : essayé même s'il était « sans photo »
    if (miss[p.id] && !prioNeuf && (Date.now() - Date.parse(miss[p.id])) / 86400000 < RETRY_DAYS) continue;
    if (prioNeuf) { prioVu[p.id] = prio.v; console.log("   ★ lieu prioritaire n° " + (rang[p.id] + 1) + " : " + p.title); }
    if (TIME_UP()) { stopped = true; break; }
    tried++;
    let r = null; LOG = []; WD_DOWN = false; const t0 = Date.now();
    try {
      const large = R.isLarge(p.title) || p.approx, tg = tags && tags[p.id];
      // 1re étape : reconnaître le lieu
      if (OSM_LIEN[p.id]) note("OpenStreetMap : objet « " + OSM_LIEN[p.id].name + " » (" + OSM_LIEN[p.id].id + ") à " + OSM_LIEN[p.id].d + " m" + ["wikidata", "wikimedia_commons", "image"].filter((k) => tg && tg[k]).map((k) => ", " + k + " = " + String(tg[k]).slice(0, 80)).join(""));
      let ent = await entityFromOsm(p, tg);
      if (ent && OSM_LIEN[p.id]) ent.osmAutour = true;   // lien trouvé par le nom autour : l'image devra porter le nom du lieu
      if (!ent && (p.approx || p.noGeo)) ent = await entityByName(p, city);
      if (!ent && !p.noGeo) ent = await entityAround(p, city.name, p.approx ? 0.5 : large ? 0.3 : 0.15);
      let pop = null;
      const mer = ent && claim(ent.e, "P380");
      if (mer) { pop = { ref: String(mer).split(/[ ,;]/)[0], titre: labelOf(ent.e) }; note("Mérimée " + pop.ref + " (via Wikidata)"); }
      else if (/\b(eglise|chapelle|chateau|phare|moulin|abbaye|cathedrale|basilique|prieure|tour|fort|citadelle|dolmen|menhir|pont|porte|remparts?|maison|hotel|villa|monument|calvaire|croix|fontaine|lavoir|oratoire|temple|synagogue|mosquee|musee|theatre|palais|halle|manoir|domaine|bastide|batterie|redoute|enceinte)\b/.test(R.fold(p.title))) pop = await popNotice(p, city);
      // 2e étape : la photo, dans l'ordre : Mérimée → Wikipédia → Wikidata → DATAtourisme → Commons → Mapillary
      if (isHomonymProne(p)) {
        // plages, places, quais, parcs… : Wikipédia → Wikidata → catégorie Commons → Mérimée → DATAtourisme → coordonnées
        r = await viaWikipedia(p, ent, city.name);
        if (!r) r = await viaP18(p, ent, city.name);
        if (!r) r = await viaCommonsCategory(p, ent, tg, city.name);
        if (!r) r = await viaMerimee(p, pop, city.name);
        if (!r) r = viaDatatourisme(p);
      } else {
        // monuments : Mérimée → Wikipédia → Wikidata → DATAtourisme → catégorie Commons → coordonnées
        r = await viaMerimee(p, pop, city.name);
        if (!r) r = await viaWikipedia(p, ent, city.name);
        if (!r) r = await viaP18(p, ent, city.name);
        if (!r) r = viaDatatourisme(p);
        if (!r) r = await viaCommonsCategory(p, ent, tg, city.name);
      }
      if (!r && !p.noGeo) r = await viaCommonsGeo(p, city.name, isBeachLike(p) ? 300 : large ? 300 : 100);
      // encore rien (plages, monuments, nature) : DATAtourisme → plage à 800 m → catégories de la commune → Wikipédia de / it / es
      if (!r && groupOf(p) !== "Places et lieux emblématiques") {
        r = await viaDatatourismeApi(p, key, city);
        if (!r && isBeachLike(p) && !p.noGeo) r = await viaCommonsGeo(p, city.name, 800);
        if (!r) r = await viaCommuneCategories(p, city.name);
        if (!r) r = await viaWikipedia(p, ent, city.name, ["de", "it", "es"]);
      }
      if (r && refused(r.file, p.title)) { note("photo refusée au contrôle humain : « " + r.file + " »"); r = null; }
      if (!r) r = await viaIdf(p, city);
      if (!r && !p.noGeo) r = await viaMapillary(p);
      if (r && refused(r.file, p.title)) { note("photo refusée au contrôle humain : « " + r.file + " »"); r = null; }
      if (r && pop && !r.merimee) r.merimee = pop.ref;
      // nom reconnu nulle part (ni Wikidata, ni Mérimée, ni photo au même nom) : à signaler, sans photo
      if (!ent && !pop && !r && !/^(dt-place|ess)-/.test(p.id) && !WD_DOWN) doubt[p.id] = { titre: p.title, source: /^osm-place-/.test(p.id) ? "OpenStreetMap seulement" : p.noGeo ? "fiche ville (code)" : "liste du code", lat: p.lat, lng: p.lng };
    } catch (e) { console.log("   erreur pour", p.title, ":", e.message); essais[p.id] = (essais[p.id] || 0) + 1; if (essais[p.id] >= 2) { miss[p.id] = TODAY; delete essais[p.id]; } continue; }
    console.log("   " + (r ? "✓ " : "✗ ") + p.title + " — " + (r ? r.how + " « " + r.file + " »" : "rien") + " (" + Math.round((Date.now() - t0) / 1000) + " s)" + (LOG.length ? "\n        " + LOG.join("\n        ") : ""));
    if (r) delete doubt[p.id];
    if (r) { delete r.objet; delete r.cats; delete r.coord; items[p.id] = Object.assign(r, { titre: p.title, lat: p.lat, lng: p.lng, vu: TODAY }); delete miss[p.id]; delete essais[p.id]; }
    else if (!(osmDown && /^osm-place-/.test(p.id)) && !WD_DOWN) { miss[p.id] = TODAY; delete essais[p.id]; }
    else { essais[p.id] = (essais[p.id] || 0) + 1; if (essais[p.id] >= 3) { miss[p.id] = TODAY; delete essais[p.id]; } }   // service en panne : réessayé 2 fois, pas plus
    if (r) r.groupe = groupOf(p);
  }
  { const byId = {}; for (const p of places) byId[p.id] = p;   // groupe recalculé pour toutes les photos (règle du 14 déc. 2026)
    for (const [id, it] of Object.entries(items)) if (it && byId[id]) it.groupe = groupOf(byId[id]); }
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
  for (const id of Object.keys(doubt)) if (items[id] || !places.some((p) => p.id === id)) delete doubt[id];
  fs.writeFileSync(file, JSON.stringify({ _v: 2, ville: city.name, maj: TODAY, items, miss, douteux: doubt, essais, reessaye, prioVu }, null, 1));
  const groups = {};
  for (const p of places) { const g = groupOf(p); groups[g] = groups[g] || [0, 0]; groups[g][items[p.id] ? 0 : 1]++; }
  const left = places.filter((p) => !items[p.id] && !(miss[p.id] && (Date.now() - Date.parse(miss[p.id])) / 86400000 < RETRY_DAYS)).length;
  return { key, name: city.name, complete: !stopped && left === 0, essMissing: ess.missing || 0, left, total: places.length, found, tried, dropped, doubt, groups, list: places.map((p) => [p.title, items[p.id] ? items[p.id].how : "—", groupOf(p)]) };
}

// ---------- programme ----------
let CODE = [], LANDMARKS = [];
module.exports = { dtLire, dtEcrire, dtCompresser, corriger, osmPareil: (...a) => osmPareil(...a), memeNom: (...a) => memeNom(...a), nameInFile: (...a) => nameInFile(...a), viaDatatourismeApi: (...a) => viaDatatourismeApi(...a), viaCommuneCategories: (...a) => viaCommuneCategories(...a), viaWikipedia: (...a) => viaWikipedia(...a), entities: (...a) => entities(...a), essentials: (...a) => essentials(...a), essFromWikidata: (...a) => essFromWikidata(...a), strictOk, groupOf, essQuery, setCity: (c, pos) => { CUR_CITY = c; if (pos) CITY_POS = pos; }, wdBad, pickFiles, popNotice: (p, c) => popNotice(p, c), lastLog: () => LOG, nameOk, badFile, textWords, codePlaces, landmarkPlaces, readCities, setCityWords: (s) => { CITY_WORDS = s; } };
if (require.main === module && process.argv.includes("--compresser")) dtCompresser();
else if (require.main === module) (async () => {
  const cities = readCities();
  CODE = codePlaces(); LANDMARKS = landmarkPlaces();
  for (const k of Object.keys(cities)) for (const w of R.fold(cities[k].name).split(/[^a-z0-9]+/)) if (w.length >= 4) {
    CITY_WORDS.add(w);
    if (!GENERIC_CITY_WORD.has(w) && !R.COMMON.has(w) && !CITY_POS[w]) CITY_POS[w] = cities[k];
  }
  // une ville par passage (LOT=1), en reprenant là où le passage précédent s'est arrêté :
  // une ville non terminée (temps écoulé, service en panne) est reprise au passage suivant ; les photos validées sont gardées.
  let order;
  if (process.env.VILLES) order = process.env.VILLES.split(",").map((s) => s.trim()).filter((k) => cities[k]);
  else {
    const withPlaces = new Set(CODE.concat(LANDMARKS).map((p) => p.city));
    try { for (const f of fs.readdirSync("data/places")) if (f.endsWith(".json")) withPlaces.add(f.slice(0, -5)); } catch (e) {}
    order = Object.keys(cities).filter((k) => withPlaces.has(k)).sort();
  }
  const etatFile = path.join(OUT_DIR, process.env.VILLES ? "_etat-manuel.json" : "_etat.json");   // un passage à la main (VILLES) ne dérange pas le tour national
  let st = {}; try { st = JSON.parse(fs.readFileSync(etatFile, "utf8")); } catch (e) {}
  if (!process.env.VILLES) {
    // TOUR NATIONAL (14 déc. 2026) : grandes villes d'abord (nombre de lieux connus), ordre FIGÉ pour tout le tour
    // (les listes des autres robots bougent chaque jour : on ne recommence pas à zéro pour autant) ; une ville
    // apparue en cours de tour passe à la fin. Nouvel ordre calculé seulement au début du tour suivant.
    const taille = {}; for (const p of CODE.concat(LANDMARKS)) taille[p.city] = (taille[p.city] || 0) + 1;
    for (const k of order) { try { taille[k] = (taille[k] || 0) + JSON.parse(fs.readFileSync(path.join("data/places", k + ".json"), "utf8")).length; } catch (e) {} }
    const parTaille = order.slice().sort((a, b) => (taille[b] || 0) - (taille[a] || 0) || a.localeCompare(b));
    if (st.mode !== "national" || !Array.isArray(st.ordre) || (st.prochain === 0 && !st.enCours && st.debutTour !== TODAY)) st = { mode: "national", ordre: parTaille, prochain: 0, enCours: null, tours: st.mode === "national" ? st.tours || 0 : 0, essEssais: st.essEssais || {}, debutTour: TODAY };
    st.ordre = st.ordre.filter((k) => cities[k]).concat(parTaille.filter((k) => !st.ordre.includes(k)));
    order = st.ordre; st.liste = order.join(",");
  } else if (st.liste !== order.join(",")) st = { liste: order.join(","), prochain: 0, enCours: null, tours: 0 };
  const keys = [];
  if (st.enCours && order.includes(st.enCours)) keys.push(st.enCours);
  for (let i = 0; keys.length < LOT && i < order.length; i++) { const k = order[(st.prochain + i) % order.length]; if (!keys.includes(k)) keys.push(k); }
  const lines = ["Photos vérifiées des lieux touristiques — " + new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC", ""];
  let T = 0, F = 0;
  for (const k of keys) {
    if (TIME_UP()) { lines.push("(temps écoulé : arrêt avant " + k + ")"); break; }
    const r = await doCity(k, cities[k]);
    // état pour le passage suivant
    // liste des plages / places incomplète (OpenStreetMap en panne) : on garde la ville 2 passages de plus, puis on avance
    st.essEssais = st.essEssais || {};
    if (r.complete && r.essMissing && (st.essEssais[k] || 0) < 2) { st.essEssais[k] = (st.essEssais[k] || 0) + 1; r.complete = false; r.left = r.left || 0; console.log("   " + r.name + " : liste OpenStreetMap incomplète, la ville est gardée pour le prochain passage"); }
    else if (!r.essMissing) delete st.essEssais[k];
    if (r.complete) {
      (st.faites = st.faites || {})[k] = new Date().toISOString();   // date de fin de la ville (lots à contrôler à l'œil)
      if (st.enCours === k) st.enCours = null;
      if (order[st.prochain % order.length] === k) { st.prochain = (st.prochain + 1) % order.length; if (st.prochain === 0) st.tours = (st.tours || 0) + 1; }
    }
    else st.enCours = k;
    console.log("   " + r.name + (r.complete ? " : terminée" : " : pas terminée (" + r.left + " lieux restants), reprise au prochain passage"));
    T += r.total; F += r.found;
    lines.push(r.name + " : " + r.found + " lieux touristiques avec vraie photo / " + (r.total - r.found) + " sans (sur " + r.total + ")" + (r.dropped ? " · " + r.dropped + " photo(s) en double retirée(s)" : ""));
    for (const g of Object.keys(r.groups)) lines.push("   · " + g + " : " + r.groups[g][0] + " avec vraie photo / " + r.groups[g][1] + " sans");
    for (const [t, how, g] of r.list) lines.push("   " + (how === "—" ? "✗ " : "✓ ") + t + "  [" + g + "]" + (how === "—" ? "" : "  ← " + how));
    const dz = Object.values(r.doubt || {});
    if (dz.length) { lines.push("   Noms à vérifier (rien de connu : ni Wikidata, ni base Mérimée, ni photo au même nom) — aucune photo attribuée :"); for (const x of dz) lines.push("     ? " + x.titre + " (" + x.source + (x.lat != null ? ", " + x.lat + "," + x.lng : "") + ")"); }
    lines.push("");
    console.log(lines.slice(-r.list.length - 2).join("\n"));
  }
  lines.splice(1, 0, "Ce passage : " + F + " avec vraie photo / " + (T - F) + " sans (sur " + T + ")");
  // services : lequel est lent ?
  const sv = ["", "Services (requêtes · durée moyenne · plus longue · délais dépassés de " + DELAI_MS / 1000 + " s · erreurs · mis de côté) :"];
  for (const [h, x] of Object.entries(STATS).sort((a, b) => b[1].ms - a[1].ms))
    sv.push("   " + h.padEnd(10) + " " + x.requetes + " req · " + (x.requetes ? (x.ms / x.requetes / 1000).toFixed(1) : "0") + " s · max " + (x.maxMs / 1000).toFixed(1) + " s · " + x.delaisDepasses + " délais · " + x.erreurs + " erreurs · " + x.coupe + " évitées");
  // état d'avancement de toutes les villes déjà passées (décompte cumulé)
  const recap = ["", "Avancement (toutes les villes déjà passées) :"];
  for (const k of order) {
    let d; try { d = JSON.parse(fs.readFileSync(path.join(OUT_DIR, k + ".json"), "utf8")); } catch (e) { continue; }
    recap.push("   " + cities[k].name + " : " + Object.keys(d.items || {}).length + " lieux avec vraie photo (mise à jour " + d.maj + ")" + (st.enCours === k ? " — en cours" : ""));
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  st.maj = new Date().toISOString(); fs.writeFileSync(etatFile, JSON.stringify(st, null, 1));
  fs.writeFileSync(path.join(OUT_DIR, "_rapport.txt"), lines.concat(sv, recap).join("\n") + "\n");
  fs.writeFileSync(path.join(OUT_DIR, "_services.json"), JSON.stringify({ date: st.maj, delaiS: DELAI_MS / 1000, services: STATS }, null, 1));
  console.log(lines[1] + "\n" + sv.join("\n") + "\n" + recap.join("\n"));
})();
