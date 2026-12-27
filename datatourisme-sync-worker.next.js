// ============================================================================
// Worker Cloudflare — import quotidien des événements DataTourisme dans Whazup
// VERSION SUIVANTE (lot 2C) — à copier dans Cloudflare à la place de la version en service
// (datatourisme-sync-worker.prod.js) quand elle aura été validée. Changements :
//  - la date est le PROCHAIN JOUR D'OUVERTURE réel, calculé à l'heure de Paris (plus « aujourd'hui »
//    dès que la période est en cours, et plus la date UTC) ;
//  - nouveaux champs : dateDebut, dateFin, periodes (si plusieurs), jours (0 = dimanche … 6 = samedi),
//    horaires { debut, fin } ; dateEnd = dateFin (ancien champ, gardé pour l'appli) ;
//  - les jours et horaires viennent de l'API (takesPlaceAt : appliesOnDay, startTime, endTime),
//    lus dans les MÊMES pages que les heures aujourd'hui : aucune requête en plus (limite inchangée : 850) ;
//  - l'API demande aussi les événements qui se terminent aujourd'hui (endDate > hier) ;
//  - identifiants inchangés.
// Lot 2B — UN SEUL ENVOI PAR NUIT (au lieu de deux à 15 minutes d'écart) :
//  - 02:30 UTC (import du CSV) : le résultat est gardé dans un espace KV Cloudflare (liaison « DT_KV »), sans
//    rien envoyer sur GitHub ;
//  - 02:45 UTC (heures, jours, photos via l'API) : repart de ce brouillon, l'enrichit et fait LE commit de la nuit.
//    Si l'API échoue en route, le brouillon est quand même publié (repli) ;
//  - 03:15 UTC (rattrapage, déclencheur facultatif « 15 3 * * * ») : si le brouillon du jour n'a toujours pas
//    été publié, il l'est à ce moment-là ;
//  - sans liaison DT_KV, le Worker fait exactement comme avant (deux envois) : rien ne casse si l'espace KV manque.
//  - à la main : ?run publie directement (comme avant) ; ?heures part du brouillon du jour s'il existe.
// ============================================================================
// Ce Worker télécharge chaque jour l'export national "Fêtes et Manifestations"
// (FMA) de DataTourisme (licence ouverte, ADN Tourisme / data.gouv.fr), le filtre
// pour ne garder que les événements à venir situés à moins de RADIUS_KM d'une des
// villes déjà connues de Whazup (le même objet CITIES que dans app.js, dupliqué
// ci-dessous car ce Worker tourne en dehors du navigateur), puis commit le résultat
// (un seul fichier JSON compact) directement sur GitHub via l'API Contents. Le
// fichier "datatourisme-events.json" à la racine du repo est donc mis à jour tous
// les jours sans aucune action manuelle, et l'app (app.js) le charge comme une
// source d'événements supplémentaire (voir le bloc ajouté près de l'init, qui
// fetch ce fichier statique et le fusionne avec SEED_EVENTS / OpenAgenda / etc.).
//
// Configuration nécessaire dans le dashboard Cloudflare de ce Worker :
//
// 1) Variables → onglet "Secrets" :
//    - GITHUB_TOKEN : un Personal Access Token GitHub (fine-grained, scope
//      "Contents: Read and write" sur le repo Ericsosohugo1996/whats-happen-pilote
//      uniquement). À créer sur https://github.com/settings/tokens puis coller la
//      valeur ici — jamais dans le code, jamais sur GitHub.
//
// 2) Variables → onglet "Variables" (pas besoin d'être secrètes, mais secrets OK aussi) :
//    - GITHUB_OWNER : Ericsosohugo1996
//    - GITHUB_REPO  : whats-happen-pilote
//    (si absentes, les valeurs par défaut ci-dessous sont utilisées)
//
// 3) Déclencheurs → Cron Triggers : ajouter "30 2 * * *" (tous les jours à 2h30 UTC,
//    soit 4h30 à Paris en été / 3h30 en hiver — horaire creux)
//
// 4) Paramètres du Worker : ce traitement (téléchargement d'un CSV de ~58 Mo puis
//    analyse ligne à ligne) demande plus de temps CPU que les 10ms du plan gratuit.
//    Le plan "Workers Paid" (5$/mois, avec 30s de CPU par exécution) est nécessaire
//    si ce n'est pas déjà celui utilisé pour les autres Workers de Whazup.
//
// Test manuel : une requête GET sur l'URL du Worker déclenche un passage immédiat et
// renvoie un résumé JSON (nombre de lignes lues, événements retenus, répartition par
// ville) sans attendre le cron — pratique pour vérifier que tout fonctionne avant de
// laisser tourner le cron seul.
// ============================================================================

const DATATOURISME_FMA_URL = "https://www.data.gouv.fr/api/1/datasets/r/2c6023f2-ffce-4c1a-9728-bdc020e463b5";
const RADIUS_KM = 20; // même rayon que "autour de moi" dans l'app (state.radiusKm)
// Zone élargie : entre 20 et 30 km d'une ville Whazup (Bayeux, Agde, Pornic, Brive…), on garde aussi les sorties, mais
// seulement celles des 30 prochains jours, pour que le fichier et la mémoire du Worker restent raisonnables.
// Elles servent surtout aux pages de communes (sorties/bayeux/…), faites par city-pages.js d'après l'adresse.
const RAYON_LARGE_KM = 30;
const JOURS_ZONE_LARGE = 30;
// Panne de DataTourisme : une nuit normale, moins de 0,2 % des sorties encore valables disparaissent de l'export.
// Au-delà de ces deux seuils, un fournisseur entier manque sans doute (vu les 21 et 22/12/2026 : Apidae, Vichy, Lyon,
// Valence…) : on garde alors les sorties de la veille, au plus JOURS_SECOURS jours.
const PANNE_MIN = 100, PANNE_PART = 0.005, JOURS_SECOURS = 7;
const OUTPUT_PATH = "datatourisme-events.json";
const MAX_DESCRIPTION_LEN = 2000; // licence ouverte : texte entier jusqu'à 2 000 caractères (décision d'Eric, 13/12/2026)

// ---- mêmes villes que CITIES dans app.js (copie : ce Worker tourne hors navigateur) ----
const CITIES_COORDS = {
  aix: { name: "Aix-en-Provence", lat: 43.5297, lng: 5.4474 },
  st: { name: "Saint-Tropez", lat: 43.2677, lng: 6.6407 },
  ram: { name: "Ramatuelle", lat: 43.2135, lng: 6.6155 },
  ste: { name: "Sainte-Maxime", lat: 43.3097, lng: 6.639 },
  lcv: { name: "La Croix-Valmer", lat: 43.2076, lng: 6.5729 },
  sens: { name: "Sens", lat: 48.1975, lng: 3.2823 },
  drag: { name: "Draguignan", lat: 43.5375, lng: 6.4627 },
  moug: { name: "Mougins", lat: 43.6008, lng: 6.9956 },
  mart: { name: "Martigues", lat: 43.4056, lng: 5.0487 },
  paris: { name: "Paris", lat: 48.8566, lng: 2.3522 },
  nantes: { name: "Nantes", lat: 47.2184, lng: -1.5536 },
  rennes: { name: "Rennes", lat: 48.1173, lng: -1.6778 },
  brest: { name: "Brest", lat: 48.3904, lng: -4.4861 },
  bordeaux: { name: "Bordeaux", lat: 44.8378, lng: -0.5792 },
  toulouse: { name: "Toulouse", lat: 43.6047, lng: 1.4442 },
  marseille: { name: "Marseille", lat: 43.2965, lng: 5.3698 },
  montgeron: { name: "Montgeron", lat: 48.7039, lng: 2.4605 },
  lille: { name: "Lille", lat: 50.6292, lng: 3.0573 },
  dijon: { name: "Dijon", lat: 47.322, lng: 5.0415 },
  chambery: { name: "Chambéry", lat: 45.5646, lng: 5.9178 },
  rouen: { name: "Rouen", lat: 49.4432, lng: 1.0999 },
  reims: { name: "Reims", lat: 49.2583, lng: 4.0317 },
  montpellier: { name: "Montpellier", lat: 43.6108, lng: 3.8767 },
  angers: { name: "Angers", lat: 47.4784, lng: -0.5632 },
  avignon: { name: "Avignon", lat: 43.9493, lng: 4.8055 },
  strasbourg: { name: "Strasbourg", lat: 48.5734, lng: 7.7521 },
  metz: { name: "Metz", lat: 49.1193, lng: 6.1757 },
  caen: { name: "Caen", lat: 49.1829, lng: -0.3707 },
  bourgenbresse: { name: "Bourg-en-Bresse", lat: 46.2059, lng: 5.2265 },
  laon: { name: "Laon", lat: 49.5642, lng: 3.6222 },
  moulins: { name: "Moulins", lat: 46.5654, lng: 3.3328 },
  digne: { name: "Digne-les-Bains", lat: 44.0916, lng: 6.2354 },
  gap: { name: "Gap", lat: 44.5594, lng: 6.0679 },
  nice: { name: "Nice", lat: 43.7102, lng: 7.262 },
  privas: { name: "Privas", lat: 44.7355, lng: 4.5987 },
  charleville: { name: "Charleville-Mézières", lat: 49.7739, lng: 4.7196 },
  foix: { name: "Foix", lat: 42.9647, lng: 1.6053 },
  troyes: { name: "Troyes", lat: 48.2973, lng: 4.0744 },
  carcassonne: { name: "Carcassonne", lat: 43.213, lng: 2.3491 },
  rodez: { name: "Rodez", lat: 44.3506, lng: 2.573 },
  aurillac: { name: "Aurillac", lat: 44.9276, lng: 2.4434 },
  angouleme: { name: "Angoulême", lat: 45.6484, lng: 0.156 },
  larochelle: { name: "La Rochelle", lat: 46.1603, lng: -1.1511 },
  bourges: { name: "Bourges", lat: 47.0833, lng: 2.3986 },
  tulle: { name: "Tulle", lat: 45.2667, lng: 1.7714 },
  ajaccio: { name: "Ajaccio", lat: 41.9272, lng: 8.7369 },
  bastia: { name: "Bastia", lat: 42.7028, lng: 9.45 },
  stbrieuc: { name: "Saint-Brieuc", lat: 48.5142, lng: -2.7652 },
  gueret: { name: "Guéret", lat: 46.1667, lng: 1.8667 },
  perigueux: { name: "Périgueux", lat: 45.1848, lng: 0.7218 },
  besancon: { name: "Besançon", lat: 47.238, lng: 6.0243 },
  valence: { name: "Valence", lat: 44.9334, lng: 4.8924 },
  evreux: { name: "Évreux", lat: 49.027, lng: 1.1511 },
  chartres: { name: "Chartres", lat: 48.4439, lng: 1.4894 },
  quimper: { name: "Quimper", lat: 47.996, lng: -4.0972 },
  nimes: { name: "Nîmes", lat: 43.8367, lng: 4.3601 },
  auch: { name: "Auch", lat: 43.6459, lng: 0.586 },
  chateauroux: { name: "Châteauroux", lat: 46.8106, lng: 1.6947 },
  tours: { name: "Tours", lat: 47.3941, lng: 0.6848 },
  grenoble: { name: "Grenoble", lat: 45.1885, lng: 5.7245 },
  lons: { name: "Lons-le-Saunier", lat: 46.6739, lng: 5.55 },
  montdemarsan: { name: "Mont-de-Marsan", lat: 43.8905, lng: -0.4995 },
  blois: { name: "Blois", lat: 47.5861, lng: 1.3359 },
  stetienne: { name: "Saint-Étienne", lat: 45.4397, lng: 4.3872 },
  lepuy: { name: "Le Puy-en-Velay", lat: 45.043, lng: 3.885 },
  orleans: { name: "Orléans", lat: 47.9029, lng: 1.9093 },
  cahors: { name: "Cahors", lat: 44.4478, lng: 1.437 },
  agen: { name: "Agen", lat: 44.2049, lng: 0.6212 },
  mende: { name: "Mende", lat: 44.5183, lng: 3.5003 },
  stlo: { name: "Saint-Lô", lat: 49.1147, lng: -1.09 },
  chalons: { name: "Châlons-en-Champagne", lat: 48.9566, lng: 4.3634 },
  chaumont: { name: "Chaumont", lat: 48.1113, lng: 5.1394 },
  laval: { name: "Laval", lat: 48.0698, lng: -0.77 },
  nancy: { name: "Nancy", lat: 48.6921, lng: 6.1844 },
  barleduc: { name: "Bar-le-Duc", lat: 48.7706, lng: 5.1613 },
  vannes: { name: "Vannes", lat: 47.6582, lng: -2.7602 },
  nevers: { name: "Nevers", lat: 46.9896, lng: 3.159 },
  beauvais: { name: "Beauvais", lat: 49.4295, lng: 2.0807 },
  alencon: { name: "Alençon", lat: 48.4322, lng: 0.0925 },
  arras: { name: "Arras", lat: 50.2916, lng: 2.7773 },
  clermont: { name: "Clermont-Ferrand", lat: 45.7772, lng: 3.087 },
  pau: { name: "Pau", lat: 43.2951, lng: -0.3708 },
  tarbes: { name: "Tarbes", lat: 43.2328, lng: 0.0781 },
  perpignan: { name: "Perpignan", lat: 42.6886, lng: 2.8948 },
  colmar: { name: "Colmar", lat: 48.0794, lng: 7.3585 },
  lyon: { name: "Lyon", lat: 45.764, lng: 4.8357 },
  vesoul: { name: "Vesoul", lat: 47.6167, lng: 6.15 },
  macon: { name: "Mâcon", lat: 46.3067, lng: 4.8283 },
  lemans: { name: "Le Mans", lat: 48.0061, lng: 0.1996 },
  annecy: { name: "Annecy", lat: 45.8992, lng: 6.1294 },
  melun: { name: "Melun", lat: 48.5399, lng: 2.6597 },
  versailles: { name: "Versailles", lat: 48.8049, lng: 2.1204 },
  niort: { name: "Niort", lat: 46.3239, lng: -0.4587 },
  amiens: { name: "Amiens", lat: 49.8942, lng: 2.2957 },
  albi: { name: "Albi", lat: 43.9298, lng: 2.148 },
  montauban: { name: "Montauban", lat: 44.0181, lng: 1.355 },
  toulon: { name: "Toulon", lat: 43.1242, lng: 5.928 },
  laroche: { name: "La Roche-sur-Yon", lat: 46.6705, lng: -1.4266 },
  poitiers: { name: "Poitiers", lat: 46.5802, lng: 0.3404 },
  limoges: { name: "Limoges", lat: 45.8336, lng: 1.2611 },
  epinal: { name: "Épinal", lat: 48.1742, lng: 6.446 },
  auxerre: { name: "Auxerre", lat: 47.7982, lng: 3.573 },
  belfort: { name: "Belfort", lat: 47.6386, lng: 6.8631 },
  evry: { name: "Évry-Courcouronnes", lat: 48.63, lng: 2.44 },
  nanterre: { name: "Nanterre", lat: 48.8924, lng: 2.2065 },
  bobigny: { name: "Bobigny", lat: 48.9075, lng: 2.4392 },
  creteil: { name: "Créteil", lat: 48.7904, lng: 2.4556 },
  cergy: { name: "Cergy", lat: 49.0367, lng: 2.0761 },
  basseterre: { name: "Basse-Terre", lat: 15.9958, lng: -61.7296 },
  fortdefrance: { name: "Fort-de-France", lat: 14.6161, lng: -61.0588 },
  cayenne: { name: "Cayenne", lat: 4.9333, lng: -52.3333 },
  stdenisreunion: { name: "Saint-Denis (La Réunion)", lat: -20.8823, lng: 55.4504 },
  mamoudzou: { name: "Mamoudzou", lat: -12.7806, lng: 45.2278 },
  saintmalo: { name: "Saint-Malo", lat: 48.6493, lng: -2.0257 },
  lorient: { name: "Lorient", lat: 47.7482, lng: -3.366 },
  stnazaire: { name: "Saint-Nazaire", lat: 47.2734, lng: -2.2137 },
  cherbourg: { name: "Cherbourg-en-Cotentin", lat: 49.6337, lng: -1.6222 },
  dieppe: { name: "Dieppe", lat: 49.9219, lng: 1.079 },
  deauville: { name: "Deauville", lat: 49.3592, lng: 0.0754 },
  dunkerque: { name: "Dunkerque", lat: 51.0343, lng: 2.3768 },
  calais: { name: "Calais", lat: 50.9513, lng: 1.8587 },
  boulognesurmer: { name: "Boulogne-sur-Mer", lat: 50.7264, lng: 1.6147 },
  compiegne: { name: "Compiègne", lat: 49.418, lng: 2.826 },
  mulhouse: { name: "Mulhouse", lat: 47.7508, lng: 7.3359 },
  verdun: { name: "Verdun", lat: 49.1593, lng: 5.3844 },
  epernay: { name: "Épernay", lat: 49.0417, lng: 3.96 },
  chalonsursaone: { name: "Chalon-sur-Saône", lat: 46.7806, lng: 4.8528 },
  beaune: { name: "Beaune", lat: 47.0245, lng: 4.8397 },
  roanne: { name: "Roanne", lat: 46.0333, lng: 4.0667 },
  vichy: { name: "Vichy", lat: 46.1279, lng: 3.4265 },
  annemasse: { name: "Annemasse", lat: 46.1936, lng: 6.2358 },
  cannes: { name: "Cannes", lat: 43.5528, lng: 7.0174 },
  antibes: { name: "Antibes", lat: 43.5808, lng: 7.1251 },
  hyeres: { name: "Hyères", lat: 43.1204, lng: 6.1286 },
  arles: { name: "Arles", lat: 43.6766, lng: 4.6278 },
  bayonne: { name: "Bayonne", lat: 43.4929, lng: -1.4749 },
  arcachon: { name: "Arcachon", lat: 44.6586, lng: -1.1689 },
  beziers: { name: "Béziers", lat: 43.3444, lng: 3.2158 },
  sete: { name: "Sète", lat: 43.4021, lng: 3.6976 },
};

// ---- détection de catégorie : mêmes mots-clés que categoryForOpenAgendaEvent/sceneForOpenAgendaEvent
// dans app.js, pour que les événements DataTourisme soient classés exactement comme les
// événements OpenAgenda déjà dans l'app (cohérence de filtrage par catégorie côté client). ----
const SOIREE_TITLE_RE = /\bsoir[ée]e\b|\bbal\b|\bboum\b|\bclubbing\b/i;

// Brocante / vide-grenier : on se fie d'abord à la catégorie officielle DATAtourisme
// (GarageSale = vide-grenier, BricABrac = brocante), puis au titre, AVANT les autres mots-clés
// (sinon "Brocante et concert" partait en Musique).
const BROCANTE_CAT_RE = /#GarageSale|#BricABrac/;
const BROCANTE_TEXT_RE = /brocante|vide[- ]?grenier|vide[- ]?maison|vide[- ]?dressing|braderie|march[ée] aux puces|\bpuces\b|bourse (aux|de|d')|\btroc\b/i;
function isBrocante(title, description, cats) {
  return BROCANTE_CAT_RE.test(cats || "") || BROCANTE_TEXT_RE.test(title) ||
    /brocante|vide-grenier|vide grenier/i.test(title + " " + description);
}

function sceneFor(title, description, cats) {
  if (isBrocante(title, description, cats)) return "marche";
  const text = (title + " " + description).toLowerCase();
  if (/expo|mus[ée]e|galerie/.test(text)) return "expo";
  if (/concert|musique|jazz|chorale/.test(text)) return "musique";
  if (/march[ée]/.test(text)) return "marche";
  if (/sport|p[ée]tanque|padel|tournoi|basket/.test(text)) return "sport";
  if (SOIREE_TITLE_RE.test(title) || /f[êe]te/.test(text)) return "village";
  return "festival";
}

function categoryFor(title, description, cats) {
  if (isBrocante(title, description, cats)) return "Brocante";
  const text = (title + " " + description).toLowerCase();
  if (/expo|mus[ée]e|galerie/.test(text)) return "Expo";
  if (/concert|musique|jazz|chorale/.test(text)) return "Musique";
  if (/march[ée]/.test(text)) return "Marché";
  if (/sport|p[ée]tanque|padel|tournoi|basket/.test(text)) return "Sport";
  if (SOIREE_TITLE_RE.test(title)) return "Soirée";
  return "Festival";
}

// ---- distance à vol d'oiseau (km) ----
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Trouve la ville Whazup la plus proche d'un point, si elle est à moins de RAYON_LARGE_KM : { key, km } (sinon null).
function nearestCity(lat, lng) {
  let best = null;
  let bestDist = Infinity;
  for (const key in CITIES_COORDS) {
    const c = CITIES_COORDS[key];
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < bestDist) {
      bestDist = d;
      best = key;
    }
  }
  return bestDist <= RAYON_LARGE_KM ? { key: best, km: bestDist } : null;
}

// ---- lecture d'une ligne CSV (gère les champs entre guillemets, "" pour un guillemet
// littéral, et les virgules à l'intérieur des champs) ----
function parseCsvRecord(line) {
  const fields = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQ = false;
        }
      } else {
        cur += ch;
      }
    } else {
      if (ch === ",") {
        fields.push(cur);
        cur = "";
      } else if (ch === '"') {
        inQ = true;
      } else {
        cur += ch;
      }
    }
  }
  fields.push(cur);
  return fields;
}

// (lot 2C : l'ancienne fonction nextOccurrenceDate, qui choisissait « aujourd'hui » dès qu'une période était
// en cours sans regarder les jours, est remplacée par parsePeriods + nextOpening plus bas.)

// Identifiant stable à partir de l'URI DataTourisme (dernier segment), pour permettre les
// mises à jour jour après jour sans dupliquer les événements déjà importés.
function idFromUri(uri) {
  const slug = (uri || "").split("/").pop() || String(Math.random()).slice(2);
  return "dt-" + slug.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
}

// ---- dates à l'heure de Paris (lot 2C) ----
function parisIso(days) {
  let y, m, d;
  try {
    const p = {};
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; });
    y = +p.year; m = +p.month; d = +p.day;
  } catch (e) { const n = new Date(); y = n.getUTCFullYear(); m = n.getUTCMonth() + 1; d = n.getUTCDate(); }
  return new Date(Date.UTC(y, m - 1, d + (days || 0))).toISOString().slice(0, 10);
}
function addDays(iso, n) { const p = iso.split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)).toISOString().slice(0, 10); }
function dow(iso) { const p = iso.split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay(); }

// Périodes du CSV (« 2026-10-02<->2026-10-02|2026-11-05<->2026-11-09 ») : liste triée des périodes
// pas encore terminées, en jours AAAA-MM-JJ, périodes qui se chevauchent ou se touchent fusionnées.
function parsePeriods(periodsStr, todayIso) {
  if (!periodsStr) return [];
  const out = [];
  for (const r of periodsStr.split("|")) {
    const [a, b] = r.split("<->");
    if (!a || !b) continue;
    const s = a.slice(0, 10), e = b.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e) || e < todayIso) continue;
    out.push(s <= e ? [s, e] : [e, s]);
  }
  out.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  const merged = [];
  for (const r of out) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= addDays(last[1], 1)) { if (r[1] > last[1]) last[1] = r[1]; } else merged.push(r);
  }
  return merged;
}

// prochain jour d'ouverture (même règle que recurrence.js dans l'appli)
function nextOpening(ev, todayIso) {
  const r = Array.isArray(ev.periodes) && ev.periodes.length ? ev.periodes
    : ev.dateDebut ? [[ev.dateDebut, ev.dateFin || ev.dateDebut]] : null;
  const j = Array.isArray(ev.jours) && ev.jours.length && ev.jours.length < 7 ? ev.jours : null;
  if (!r) {
    if (!ev.date) return null;
    if (!j) return ev.date >= todayIso ? ev.date : null;
    const s0 = ev.date > todayIso ? ev.date : todayIso;
    for (let k = 0; k < 7; k++) { const d = addDays(s0, k); if (j.includes(dow(d))) return d; }
    return null;
  }
  for (const [a, b] of r) {
    if (b < todayIso) continue;
    const start = a > todayIso ? a : todayIso;
    if (!j) return start;
    for (let n = 0; n < 7; n++) { const d = addDays(start, n); if (d > b) break; if (j.includes(dow(d))) return d; }
  }
  return null;
}

// remplit dateDebut / dateFin / periodes / jours à partir des périodes, puis la date du prochain jour d'ouverture.
// Les champs ne sont ajoutés que pour les événements de plusieurs jours (fichier aussi léger que possible).
const MAX_PERIODES = 40;
function applyPeriods(ev, periods, todayIso) {
  delete ev.dateDebut; delete ev.dateFin; delete ev.periodes; delete ev.dateEnd;
  if (!periods.length) return false;
  const first = periods[0][0], last = periods[periods.length - 1][1];
  if (periods.length > 1 || first !== last) { ev.dateDebut = first; ev.dateFin = last; ev.dateEnd = last; }
  if (periods.length > 1) {
    // beaucoup de jours isolés toujours sur les mêmes jours de la semaine (marché hebdomadaire saisi date par date) :
    // on garde « jours » + début/fin plutôt que la longue liste
    const single = periods.every((p) => p[0] === p[1]);
    const wd = [...new Set(periods.map((p) => dow(p[0])))].sort();
    if (single && periods.length >= 3 && wd.length <= 3) { if (!ev.jours) ev.jours = wd; }
    if (!(single && periods.length > MAX_PERIODES && wd.length <= 3)) ev.periodes = periods.slice(0, MAX_PERIODES);
    if (ev.periodes && periods.length > MAX_PERIODES) { ev.dateFin = ev.dateEnd = ev.periodes[ev.periodes.length - 1][1]; }
  }
  const next = nextOpening(ev, todayIso);
  if (!next) return false;
  ev.date = next;
  return true;
}

// jours de la semaine dans takesPlaceAt.appliesOnDay (format souple : texte, objet, liste ; anglais ou français)
const DAY_NAMES = [["sunday", "dimanche"], ["monday", "lundi"], ["tuesday", "mardi"], ["wednesday", "mercredi"], ["thursday", "jeudi"], ["friday", "vendredi"], ["saturday", "samedi"]];
function daysFrom(x) {
  if (x == null) return [];
  const t = (typeof x === "string" ? x : JSON.stringify(x)).toLowerCase();
  const out = [];
  DAY_NAMES.forEach((names, i) => { if (names.some((n) => t.includes(n))) out.push(i); });
  return out;
}
const hhmm = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || "")); return m ? (m[1].length === 1 ? "0" : "") + m[1] + ":" + m[2] : ""; };

// jours, horaires et périodes donnés par l'API pour un événement (occurrences encore à venir)
function recurrenceFromApi(occurrences, todayIso) {
  const occ = (occurrences || []).filter((o) => o && (o.endDate || o.startDate || "") >= todayIso);
  if (!occ.length) return null;
  const days = new Set(), hor = new Set(), periods = [];
  let allDays = true;
  for (const o of occ) {
    const d = daysFrom(o.appliesOnDay);
    if (d.length) d.forEach((x) => days.add(x)); else allDays = false;
    const a = hhmm(o.startTime), b = hhmm(o.endTime);
    if (a) hor.add(a + "|" + b);
    const s = String(o.startDate || "").slice(0, 10), e = String(o.endDate || o.startDate || "").slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s) && /^\d{4}-\d{2}-\d{2}$/.test(e) && e >= todayIso) periods.push(s + "<->" + e);
  }
  const out = {};
  // jours : seulement si TOUTES les occurrences à venir en donnent (sinon on ne restreint pas)
  if (allDays && days.size && days.size < 7) out.jours = [...days].sort();
  if (hor.size === 1) { const [a, b] = [...hor][0].split("|"); out.horaires = b ? { debut: a, fin: b } : { debut: a }; }
  if (periods.length) out.periods = parsePeriods(periods.join("|"), todayIso);
  return out;
}

// ---- téléchargement + analyse en flux du CSV (57+ Mo) : on ne garde jamais le fichier
// entier en mémoire, seulement le petit tampon d'un enregistrement en cours et la liste
// (bien plus petite) des événements déjà retenus. ----
async function streamAndFilter(todayIso) {
  const res = await fetch(DATATOURISME_FMA_URL);
  if (!res.ok || !res.body) {
    throw new Error("Téléchargement DataTourisme échoué : HTTP " + res.status);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");

  let header = null;
  let buffer = "";
  let rowCount = 0;
  const seenUris = new Set();
  const matches = [];
  const byCity = {};

  // Compte les guillemets dans buffer[from, to) sans allocation (pas de sous-chaîne créée) —
  // sert uniquement à savoir si on est au milieu d'un champ entre guillemets contenant un
  // retour à la ligne (comme certaines Description multi-lignes).
  function quoteCount(s, from, to) {
    let n = 0;
    for (let i = from; i < to; i++) if (s.charCodeAt(i) === 34) n++;
    return n;
  }

  function handleRecord(raw) {
    const line = raw.replace(/\r$/, "");
    if (!line) return;
    if (!header) {
      header = parseCsvRecord(line);
      return;
    }
    rowCount++;
    const f = parseCsvRecord(line);
    // Colonnes (export FMA DataTourisme) :
    // 0 Nom_du_POI, 1 Categories_de_POI, 2 Latitude, 3 Longitude, 4 Adresse_postale,
    // 5 Code_postal_et_commune, 6 Periodes_regroupees, 7 Covid19_mesures_specifiques,
    // 8 Createur_de_la_donnee, 9 SIT_diffuseur, 10 Date_de_mise_a_jour,
    // 11 Contacts_du_POI, 12 Classements_du_POI, 13 Description, 14 URI_ID_du_POI
    const title = (f[0] || "").trim();
    const lat = parseFloat(f[2]);
    const lng = parseFloat(f[3]);
    if (!title || !isFinite(lat) || !isFinite(lng)) return;

    const uri = f[14] || "";
    if (uri && seenUris.has(uri)) return;

    const proche = nearestCity(lat, lng);
    if (!proche) return; // trop loin de toute ville connue de Whazup
    const cityKey = proche.key;

    const periods = parsePeriods(f[6], todayIso);
    if (!periods.length) return; // plus aucune occurrence à venir

    if (uri) seenUris.add(uri);

    const description = (function (t) { // coupé proprement à la fin d'une phrase, suivi de « … »
      t = (t || "").replace(/\s+/g, " ").trim(); if (t.length <= MAX_DESCRIPTION_LEN) return t;
      const c = t.slice(0, MAX_DESCRIPTION_LEN), p = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? "));
      return (p >= MAX_DESCRIPTION_LEN * 0.6 ? c.slice(0, p + 1) : c.slice(0, c.lastIndexOf(" "))) + " …";
    })(f[13]);
    const cityInfo = CITIES_COORDS[cityKey];
    const communeRaw = (f[5] || "").split("#")[1] || cityInfo.name;
    const address = (f[4] || "").trim();

    const ev = {
      id: idFromUri(uri || title + lat + lng),
      scene: sceneFor(title, description, f[1]),
      city: cityKey,
      category: categoryFor(title, description, f[1]),
      title,
      date: periods[0][0],
      time: "",
      place: (address || communeRaw) + ", " + communeRaw,
      lat,
      lng,
      price: "Voir sur place",
      thumb: "",
      source: "datatourisme",
      createdAt: Date.now(),
      description: description || SANS_TEXTE,
    };
    if (!applyPeriods(ev, periods, todayIso)) return;
    if (proche.km > RADIUS_KM && ev.date > addDays(todayIso, JOURS_ZONE_LARGE)) return; // zone élargie : 30 prochains jours
    matches.push(ev);
    byCity[cityKey] = (byCity[cityKey] || 0) + 1;
  }

  // Extrait toutes les lignes complètes actuellement disponibles dans "buffer" (en recollant
  // les lignes coupées au milieu d'un champ entre guillemets), et ne garde dans "buffer" que
  // le reste incomplet en attente du prochain morceau du flux réseau. Beaucoup plus rapide que
  // d'accumuler caractère par caractère (qui devient O(n²) sur un fichier de cette taille).
  function drainBuffer(isFinal) {
    let pendingStart = 0;
    let searchFrom = 0;
    let parity = 0; // nombre de guillemets rencontrés depuis pendingStart, modulo 2
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const nl = buffer.indexOf("\n", searchFrom);
      if (nl === -1) break;
      parity ^= quoteCount(buffer, searchFrom, nl) & 1;
      if (parity === 0) {
        handleRecord(buffer.slice(pendingStart, nl));
        pendingStart = nl + 1;
        searchFrom = pendingStart;
      } else {
        searchFrom = nl + 1; // toujours au milieu d'un champ entre guillemets : on continue
      }
    }
    buffer = buffer.slice(pendingStart);
    if (isFinal && buffer.trim()) {
      handleRecord(buffer);
      buffer = "";
    }
  }

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    drainBuffer(false);
  }
  drainBuffer(true);

  return { rowCount, matches, byCity };
}

// Sorties de la veille à garder si l'export du jour a perdu d'un coup beaucoup de sorties encore valables (panne).
// « absentDepuis » note le premier jour d'absence ; la sortie part d'elle-même quand elle revient dans l'export,
// quand sa dernière date est passée, ou après JOURS_SECOURS jours.
function sortiesDeSecours(prevEvents, matches, todayIso) {
  const ids = new Set(matches.map((e) => e.id));
  const valables = (prevEvents || []).filter((e) => e && e.id && (e.dateFin || e.date || "") >= todayIso);
  const absentes = valables.filter((e) => !ids.has(e.id));
  const nouvelles = absentes.filter((e) => !e.absentDepuis);
  const panne = nouvelles.length >= PANNE_MIN && nouvelles.length > valables.length * PANNE_PART;
  const out = [];
  for (const e of absentes) {
    if (!e.absentDepuis && !panne) continue; // retrait normal : la sortie a été enlevée par son auteur
    const depuis = e.absentDepuis || todayIso;
    if (addDays(depuis, JOURS_SECOURS) <= todayIso) continue;
    const n = nextOpening(e, todayIso);
    if (!n) continue;
    out.push(Object.assign({}, e, { date: n, absentDepuis: depuis }));
  }
  return out;
}

// ---- encodage base64 sûr pour un texte UTF-8 potentiellement volumineux (plusieurs Mo),
// sans passer par un spread d'arguments qui dépasserait la pile d'appel. ----
function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  const CHUNK = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

async function githubRequest(env, method, path, body) {
  const owner = env.GITHUB_OWNER || "Ericsosohugo1996";
  const repo = env.GITHUB_REPO || "whats-happen-pilote";
  const url = "https://api.github.com/repos/" + owner + "/" + repo + "/contents/" + path;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: "Bearer " + env.GITHUB_TOKEN,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "whazup-datatourisme-sync",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

async function commitEventsFile(env, jsonString) {
  // 1) récupère le sha du fichier existant (nécessaire pour une mise à jour) — absent si
  //    c'est la première fois (404), dans ce cas on crée le fichier.
  let sha;
  const getRes = await githubRequest(env, "GET", OUTPUT_PATH);
  if (getRes.ok) {
    const info = await getRes.json();
    sha = info.sha;
  } else if (getRes.status !== 404) {
    throw new Error("Lecture du fichier GitHub existant échouée : HTTP " + getRes.status);
  }

  const body = {
    message: "Mise à jour automatique DataTourisme (" + parisIso(0) + ")",
    content: utf8ToBase64(jsonString),
    committer: { name: "Whazup Bot", email: "bot@whazup.fr" },
  };
  if (sha) body.sha = sha;

  const putRes = await githubRequest(env, "PUT", OUTPUT_PATH, body);
  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error("Commit GitHub échoué : HTTP " + putRes.status + " — " + errText.slice(0, 500));
  }
  return putRes.json();
}

// ---- HEURES DES ÉVÉNEMENTS (2e passage, séparé de l'import pour ne pas dépasser les limites) ----
// Après l'import du CSV (02h30 UTC), un 2e passage (02h45 UTC, ou ?heures à la main) relit le
// fichier publié, interroge l'API DATAtourisme ville par ville (pages de 100) et complète le
// champ "time" des événements. Si l'API échoue, les événements restent simplement sans heure.
// ---- prix officiel de l'API (offers.priceSpecification : minPrice, maxPrice ou price, en euros) ----
// Jamais demandé avant : toutes les sorties DataTourisme affichaient un prix inconnu. Rien n'est deviné :
// pas de montant en euros dans la réponse = "" (prix inconnu). « Gratuit » seulement si tous les montants sont à 0.
function priceFromApi(o) {
  const liste = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
  const champ = (x, nom) => (x && typeof x === "object" ? (x[nom] !== undefined ? x[nom] : x["schema:" + nom]) : undefined);
  const nombres = (x) => liste(x).map((v) => (v && typeof v === "object" ? v["@value"] : v)).filter((v) => v !== "" && v != null && typeof v !== "boolean")
    .map((v) => Number(String(v).replace(",", "."))).filter((n) => isFinite(n) && n >= 0 && n <= 1000);
  const mins = [], tous = [];
  for (const offre of liste(champ(o, "offers"))) for (const p of liste(champ(offre, "priceSpecification"))) {
    const devise = champ(p, "priceCurrency");
    if (devise != null && !/eur|€/i.test(JSON.stringify(devise))) continue;
    const bas = nombres(champ(p, "minPrice")), haut = nombres(champ(p, "maxPrice")), seul = nombres(champ(p, "price"));
    for (const n of bas.length ? bas : seul) mins.push(n);
    for (const n of bas.concat(haut, seul)) tous.push(n);
  }
  if (!tous.length) return "";
  const payants = tous.filter((n) => n > 0);
  if (!payants.length) return "Gratuit";
  const bas = mins.filter((n) => n > 0);
  if (!bas.length) return "Payant";
  const min = Math.min(...bas), euros = (Number.isInteger(min) ? String(min) : min.toFixed(2).replace(".", ",")) + " €";
  return payants.every((n) => n === min) ? euros : "Dès " + euros;
}

const API_BASE = "https://api.datatourisme.fr/v1/catalog";
const MAX_API_REQUESTS = 850; // marge sous la limite de ~1000 requêtes/heure

function pickTime(occurrences, dateIso, todayIso) {
  if (!occurrences || !occurrences.length) return "";
  const withTime = occurrences.filter((o) => o && o.startTime);
  if (!withTime.length) return "";
  // 1) une occurrence qui commence ce jour-là
  let hit = withTime.find((o) => o.startDate === dateIso);
  // 2) une occurrence en cours ce jour-là (plusieurs jours d'affilée)
  if (!hit) hit = withTime.find((o) => o.startDate && o.endDate && o.startDate <= dateIso && o.endDate >= dateIso);
  if (hit) return String(hit.startTime).slice(0, 5);
  // 3) sinon : seulement si toutes les dates à venir ont la même heure
  const future = withTime.filter((o) => (o.endDate || o.startDate || "") >= todayIso);
  const heures = new Set(future.map((o) => String(o.startTime).slice(0, 5)));
  return heures.size === 1 ? [...heures][0] : "";
}

function labelText(l) {
  if (!l) return "";
  if (typeof l === "string") return l;
  if (Array.isArray(l)) return labelText(l[0]);
  if (typeof l === "object") return labelText(l.fr || l["@fr"] || l[Object.keys(l)[0]]);
  return "";
}
function normTitle(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}


// texte de présentation officiel (hasDescription). L'export CSV laisse vide environ 4 textes sur 10, alors que la base officielle les a :
// on les prend dans les mêmes pages de l'API que les heures, donc sans requête en plus. En français seulement, jamais réécrit, coupé à la fin d'une phrase.
// Seulement pour les 21 prochains jours et sans jamais remplacer un texte déjà là, pour que le fichier ne grossisse pas trop.
const SANS_TEXTE = "Événement importé depuis DataTourisme (licence ouverte, ADN Tourisme).";
const TEXTE_MAX = 600, TEXTE_JOURS = 21, TEXTE_TOTAL = 2500000; // caractères ajoutés au plus par nuit
function pickTexte(o) {
  const liste = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
  const fr = (x) => liste(x).map((v) => (typeof v === "string" ? v : v && typeof v === "object" ? liste(v["@fr"] || v.fr).filter((t) => typeof t === "string").join(" ") : "")).join(" ");
  const noms = [["description", "dc:description"], ["shortDescription"]]; // le texte long d'abord
  for (const n of noms) for (const d of liste(o && o.hasDescription)) {
    if (!d || typeof d !== "object") continue;
    const t = n.map((k) => fr(d[k])).join(" ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    if (t.length < 40) continue; // trop court pour présenter une sortie
    if (t.length <= TEXTE_MAX) return t;
    const c = t.slice(0, TEXTE_MAX), p = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? "));
    return (p >= TEXTE_MAX * 0.6 ? c.slice(0, p + 1) : c.slice(0, c.lastIndexOf(" "))) + " …";
  }
  return "";
}

// Droits d'une photo officielle (règles du support DATAtourisme : crédit près de la photo, jamais après la fin des droits). La Licence Ouverte
// couvre les textes et les dates ; chaque photo garde sa propre licence. Rend « ok », ou la raison du refus :
// « fin » (droits terminés), « nc-nd » (usage commercial ou recadrage interdit), « reserve » (tous droits réservés).
function droitsPhoto(rep, jour) {
  for (const a of [].concat((rep && rep.hasAnnotation) || [])) {
    if (!a) continue;
    const fin = String([].concat(a.rightsEndDate || "")[0] || "").slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(fin) && fin < jour) return "fin";
    const l = JSON.stringify([a.isCoveredBy || "", a.credits || ""]);
    if (/(^|[^a-z])(by|cc)[ -](sa[ -])?n[cd]([^a-z]|$)|\/by-n[cd]|non[ -]?commercial|pas d.utilisation commerciale|pas de modification/i.test(l)) return "nc-nd";
    if (/(tous )?droits? r[ée]serv[ée]s?|all rights reserved|reproduction interdite/i.test(l)) return "reserve";
  }
  return "ok";
}
// photo déjà sur la fiche, que ses droits interdisent
function photoInterdite(o, adresse, jour) {
  return !!adresse && [].concat((o && o.hasMainRepresentation) || []).some((rep) => droitsPhoto(rep, jour) !== "ok" && JSON.stringify(rep).includes(adresse.replace(/^https?:/i, "")));
}

// photo officielle (avec crédit) et lien de billetterie / site de l'organisateur. droits : compte ce qui est gardé et refusé
function pickPhoto(o, jour, droits) {
  const reps = (o && o.hasMainRepresentation) || [];
  for (const rep of reps) {
    const d = droitsPhoto(rep, jour || parisIso(0));
    if (droits) droits[d] = (droits[d] || 0) + 1;
    if (d !== "ok") continue;
    const res = (rep && rep.hasRelatedResource) || [];
    for (const r of res) {
      const loc = r && r.locator && r.locator[0];
      if (!loc || typeof loc !== "string") continue;
      let url = loc.trim().replace(/^http:\/\//i, "https://");
      if (!/^https:\/\/[^\s"'<>]+$/i.test(url)) continue;
      if (!/\.(jpe?g|png|webp|gif)(\?|$)/i.test(url)) continue;
      let credit = "";
      const ann = [].concat(rep.hasAnnotation || []).find((a) => a && a.credits && a.credits[0]);
      if (ann) credit = String(ann.credits[0]).replace(/[©<>&"]/g, "").trim().slice(0, 60);
      return { url, credit };
    }
  }
  return null;
}
const TICKET_RE = /billet|ticket|reserv|fnac|helloasso|weezevent|festik|digitick|shotgun|eventbrite|ticketmaster|francebillet|seetickets|infoconcert|yurplan|billeterie|resa/i;
function pickLink(o) {
  const contacts = (o && o.hasContact) || [];
  const links = [];
  let phone = "";
  for (const c of contacts) {
    if (!c) continue;
    if (!phone && c.telephone && c.telephone[0]) phone = String(c.telephone[0]).slice(0, 25);
    for (const h of c.homepage || []) {
      if (typeof h === "string" && /^https?:\/\/[^\s"'<>]+$/i.test(h.trim())) links.push(h.trim());
    }
  }
  const link = links.find((l) => TICKET_RE.test(l)) || links[0] || "";
  return { link: link.replace(/^http:\/\//i, "https://").slice(0, 300), phone, ticket: !!link && TICKET_RE.test(link) };
}

async function runHeures(env, onlyCity) {
  const todayIso = parisIso(0);
  const stats = { requests: 0, pagesOk: 0, pagesFailed: 0, eventsWithTime: 0, photos: 0, liens: 0, jours: 0, horaires: 0, datesCorrigees: 0, prix: 0, textes: 0, stoppedEarly: false };
  if (!env.DATATOURISME_API_KEY) throw new Error("secret DATATOURISME_API_KEY absent");

  // 1) lot 2B : repart du brouillon de 02:30 (même jour) s'il existe ; sinon relit le fichier publié sur GitHub
  const draft = await lireBrouillon(env, todayIso);
  let events;
  if (draft) {
    events = JSON.parse(draft);
    stats.depuisBrouillon = true;
  } else {
    const owner = env.GITHUB_OWNER || "Ericsosohugo1996";
    const repo = env.GITHUB_REPO || "whats-happen-pilote";
    const rawRes = await fetch("https://api.github.com/repos/" + owner + "/" + repo + "/contents/" + OUTPUT_PATH, {
      headers: {
        Authorization: "Bearer " + env.GITHUB_TOKEN,
        Accept: "application/vnd.github.raw+json",
        "User-Agent": "whazup-datatourisme-sync",
      },
    });
    if (!rawRes.ok) throw new Error("Lecture du fichier d'événements échouée : HTTP " + rawRes.status);
    events = await rawRes.json();
  }
  if (draft && !onlyCity) {
    // le brouillon est publié quoi qu'il arrive pendant l'enrichissement (repli : sans les heures de cette nuit)
    try { return await enrichir(env, onlyCity, todayIso, stats, events, true); }
    catch (err) {
      await commitEventsFile(env, draft);
      await env.DT_KV.delete(BROUILLON);
      return { events: events.length, repli: "brouillon publié sans enrichissement : " + err.message, heures: stats };
    }
  }
  return enrichir(env, onlyCity, todayIso, stats, events, false);
}

// lot 2B : brouillon de l'import du jour (null s'il n'y en a pas, ou s'il date d'un autre jour)
async function lireBrouillon(env, todayIso) {
  if (!env.DT_KV) return null;
  const r = await env.DT_KV.getWithMetadata(BROUILLON);
  if (!r || r.value == null || !r.metadata || r.metadata.jour !== todayIso) return null;
  return r.value;
}

// lot 2B : 03:15 UTC — si le brouillon du jour n'a pas été publié par le passage de 02:45, on le publie
async function runRattrapage(env) {
  const todayIso = parisIso(0);
  const draft = await lireBrouillon(env, todayIso);
  if (!draft) return { rattrapage: false };
  await commitEventsFile(env, draft);
  await env.DT_KV.delete(BROUILLON);
  return { rattrapage: true };
}

async function enrichir(env, onlyCity, todayIso, stats, events, depuisBrouillon) {

  // index uuid -> événement, et villes concernées
  const index = new Map();
  const parTitre = new Map(); // ville|titre -> événement (seulement si le titre est unique dans la ville)
  const doublons = new Set();
  const villes = {};
  for (const ev of events) {
    index.set(String(ev.id).replace(/^dt-/, ""), ev);
    const k = ev.city + "|" + normTitle(ev.title);
    if (parTitre.has(k)) doublons.add(k); else parTitre.set(k, ev);
    if (CITIES_COORDS[ev.city]) villes[ev.city] = true;
  }
  for (const k of doublons) parTitre.delete(k);
  stats.parUuid = 0; stats.parTitre = 0;
  stats.photosRetirees = 0; stats.droits = {};   // photos officielles : gardées (« ok ») ou refusées, par raison
  stats.reconnues = { uri: 0, uuid: 0, titre: 0 };   // comment chaque réponse de l'API a retrouvé sa fiche
  const cities = Object.keys(villes).filter((k) => !onlyCity || k === onlyCity);

  const hdr = { headers: { "X-API-Key": env.DATATOURISME_API_KEY, Accept: "application/json" } };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function getPage(url) {
    for (let essai = 0; essai < 4; essai++) {
      if (stats.requests >= MAX_API_REQUESTS) { stats.stoppedEarly = true; return null; }
      stats.requests++;
      try {
        const r = await fetch(url, hdr);
        if (r.ok) return await r.json();
        const ra = parseInt(r.headers.get("retry-after") || "", 10);
        const body = (await r.text()).slice(0, 160);
        stats.lastError = "HTTP " + r.status + " retry-after=" + (r.headers.get("retry-after") || "-") + " " + body;
        if (r.status === 429 || r.status >= 500) {
          await sleep(isFinite(ra) ? Math.min(ra, 30) * 1000 : 3000 * (essai + 1));
          continue;
        }
        return null; // autre erreur (400, 401...) : inutile de réessayer
      } catch (e) {
        stats.lastError = "réseau : " + e.message;
        await sleep(1000);
      }
    }
    stats.failedCalls = (stats.failedCalls || 0) + 1;
    if (stats.failedCalls >= 6) stats.stoppedEarly = true; // l'API refuse : on arrête
    return null;
  }

  const texteLimite = addDays(todayIso, TEXTE_JOURS);
  let texteTotal = 0;
  // applique les heures d'une page tout de suite (on ne garde rien en mémoire)
  function apply(objs, cityKey) {
    // nos fiches portent la fin du champ « uri » (l'export officiel ne donne que lui). Avant, elles n'étaient retrouvées que par leur titre,
    // donc jamais quand deux sorties d'une ville portent le même : 3 % d'entre elles avaient une heure, contre 77 % des autres (déc. 2026).
    const parUri = (o) => { const u = String((o && o.uri) || ""); return u ? index.get(idFromUri(u).slice(3)) : undefined; };
    const uriSure = (objs || []).some(parUri);
    for (const o of objs || []) {
      if (!o || !(o.uuid || o.uri)) continue;
      let ev = parUri(o);
      let via = "parUuid", par = ev ? "uri" : "uuid";
      if (!ev) ev = index.get(o.uuid);
      if (!ev) {
        const idSeg = String(o.id || o["@id"] || "").split("/").pop();
        ev = idSeg && index.get(idSeg);
      }
      if (!ev && !(uriSure && o.uri)) {   // l'uri marche et n'est pas chez nous : c'est une autre sortie du même nom, on ne lui prend rien
        par = "titre";
        const lab = labelText(o.label);
        ev = lab && parTitre.get(cityKey + "|" + normTitle(lab));
        via = "parTitre";
      }
      if (!stats.echantillon && onlyCity) {
        stats.echantillon = { api: JSON.stringify(o).slice(0, 500), evenement: events.find((e) => e.city === cityKey) };
      }
      if (!ev) continue;
      stats.reconnues[par]++;
      // jours d'ouverture, horaires et périodes de l'API : la date devient le prochain jour d'ouverture réel
      if (Array.isArray(o.takesPlaceAt)) {
        const rec = recurrenceFromApi(o.takesPlaceAt, todayIso);
        if (rec) {
          // l'API fait foi : ses jours et horaires remplacent ceux de la veille (ou les retirent s'ils ont disparu)
          const same = (x, y) => JSON.stringify(x || null) === JSON.stringify(y || null);
          if (!same(rec.jours, ev.jours)) { if (rec.jours) ev.jours = rec.jours; else delete ev.jours; stats.jours++; }
          if (!same(rec.horaires, ev.horaires)) { if (rec.horaires) ev.horaires = rec.horaires; else delete ev.horaires; stats.horaires++; }
          const before = ev.date;
          if (rec.periods && rec.periods.length && !ev.periodes && !ev.dateDebut) applyPeriods(ev, rec.periods, todayIso);
          else { const n = nextOpening(ev, todayIso); if (n) ev.date = n; }
          if (ev.date !== before) stats.datesCorrigees++;
          if (ev.horaires && ev.horaires.debut && (!ev.time || ev.date !== before)) ev.time = ev.horaires.debut;
        }
      }
      if (!ev.time && Array.isArray(o.takesPlaceAt)) {
        const t = pickTime(o.takesPlaceAt, ev.date, todayIso);
        if (t) { ev.time = t; stats.eventsWithTime++; stats[via]++; }
      }
      // le prix de l'API fait foi : il remplace celui de la veille (ou le retire s'il a disparu)
      // (sauf si l'API a refusé le champ « offers » cette nuit : on ne touche alors à aucun prix)
      if (!stats.sansPrix) {
        const prix = priceFromApi(o) || "Voir sur place";
        if (prix !== (ev.price || "Voir sur place")) { ev.price = prix; stats.prix++; }
      }
      if (ev.description === SANS_TEXTE && ev.date <= texteLimite && texteTotal < TEXTE_TOTAL) {
        const tx = pickTexte(o);
        if (tx) { ev.description = tx; texteTotal += tx.length; stats.textes++; }
      }
      if (photoInterdite(o, ev.photo, parisIso(0))) { delete ev.photo; delete ev.photoCredit; stats.photosRetirees++; }
      if (!ev.photo) {
        const ph = pickPhoto(o, parisIso(0), stats.droits);
        if (ph) { ev.photo = ph.url; if (ph.credit) ev.photoCredit = ph.credit; stats.photos++; }
      }
      if (!ev.link) {
        const lk = pickLink(o);
        if (lk.link) { ev.link = lk.link; if (lk.ticket) ev.ticket = true; stats.liens++; }
        if (lk.phone && !ev.phone) ev.phone = lk.phone;
      }
    }
  }

  async function doCity(key) {
    const c = CITIES_COORDS[key];
    const adresse = () => API_BASE + "?page_size=100&geo_distance=" + c.lat + "," + c.lng + "," + RAYON_LARGE_KM + "km" +
      "&fields=uuid," + (stats.sansUri ? "" : "uri,") + "id,label,takesPlaceAt,hasMainRepresentation,hasContact" + (stats.sansTexte ? "" : ",hasDescription") + (stats.sansPrix ? "" : ",offers") + "&filters=type[eq]=EntertainmentAndEvent AND takesPlaceAt.endDate[gt]=" + addDays(todayIso, -1); // aussi ce qui finit aujourd'hui
    let url = adresse(), first = await getPage(url);
    const refus = () => !first && /^HTTP 4(?!29|01|03)/.test(stats.lastError || "") && !stats.stoppedEarly;
    // l'API ne veut pas d'un champ : on cherche lequel, un par un, et on continue sans lui seulement, pour ne rien perdre du reste
    const essayer = async (sans) => { sans.forEach((k) => { stats[k] = true; }); url = adresse(); first = await getPage(url); if (refus()) sans.forEach((k) => { stats[k] = false; }); };
    for (const sans of [["sansUri"], ["sansTexte"], ["sansPrix"], ["sansUri", "sansTexte", "sansPrix"]]) {
      if (refus() && !sans.some((k) => stats[k])) await essayer(sans);
    }
    if (!first) { stats.pagesFailed++; return; }
    stats.pagesOk++;
    apply(first.objects, key);
    const total = (first.meta && first.meta.total_pages) || 1;
    for (let p = 2; p <= total; p++) {
      const j = await getPage(url + "&page=" + p);
      if (!j) { stats.pagesFailed++; if (stats.stoppedEarly) return; continue; }
      stats.pagesOk++;
      apply(j.objects, key);
    }
  }

  let next = 0;
  async function worker() {
    while (next < cities.length && !stats.stoppedEarly) {
      await doCity(cities[next++]);
    }
  }
  await Promise.all([worker(), worker()]);

  if (onlyCity) {
    stats.committed = false; // mode test : on ne publie rien
  } else if (depuisBrouillon) {
    await commitEventsFile(env, JSON.stringify(events)); // le seul commit de la nuit (lot 2B)
    await env.DT_KV.delete(BROUILLON);
    stats.committed = true;
  } else if (stats.eventsWithTime > 0 || stats.photos > 0 || stats.liens > 0 || stats.jours > 0 || stats.horaires > 0 || stats.datesCorrigees > 0 || stats.prix > 0 || stats.textes > 0) {
    await commitEventsFile(env, JSON.stringify(events));
    stats.committed = true;
  } else {
    stats.committed = false; // rien de nouveau : on ne touche pas au fichier
  }
  return { events: events.length, villes: cities.length, heures: stats };
}

const BROUILLON = "brouillon-datatourisme"; // clé KV du résultat de l'import de 02:30 (lot 2B)

async function runSync(env, opts) {
  opts = opts || {};
  const todayIso = parisIso(0);
  const { rowCount, matches, byCity } = await streamAndFilter(todayIso);
  // l'import repart d'un fichier sans heures : on récupère celles déjà trouvées la veille
  let kept = 0, secours = 0;
  try {
    const owner = env.GITHUB_OWNER || "Ericsosohugo1996";
    const repo = env.GITHUB_REPO || "whats-happen-pilote";
    const prev = await fetch("https://api.github.com/repos/" + owner + "/" + repo + "/contents/" + OUTPUT_PATH, {
      headers: { Authorization: "Bearer " + env.GITHUB_TOKEN, Accept: "application/vnd.github.raw+json", "User-Agent": "whazup-datatourisme-sync" },
    });
    if (prev.ok) {
      const old = new Map();
      const oldById = new Map();
      const veille = await prev.json();
      for (const e of veille) {
        if (!e) continue;
        if (e.time) old.set(e.id + "|" + e.date, e.time);
        if ((e.description && e.description !== SANS_TEXTE) || e.photo || e.link || e.phone || e.jours || e.horaires || (e.price && e.price !== "Voir sur place")) oldById.set(e.id, e);
      }
      for (const e of matches) {
        const p = oldById.get(e.id);
        // jours et horaires trouvés la veille par l'API : la date redevient le prochain jour d'ouverture réel
        if (p && (p.jours || p.horaires)) {
          if (p.jours && !e.jours) e.jours = p.jours;
          if (p.horaires && !e.horaires) e.horaires = p.horaires;
          const n = nextOpening(e, todayIso); if (n) e.date = n;
          if (e.horaires && e.horaires.debut) e.time = e.horaires.debut;
        }
        if (!e.time) { const t = old.get(e.id + "|" + e.date); if (t) { e.time = t; kept++; } }
        if (p) {
          if (p.photo && !e.photo) { e.photo = p.photo; if (p.photoCredit) e.photoCredit = p.photoCredit; }
          if (p.link && !e.link) { e.link = p.link; if (p.ticket) e.ticket = true; }
          if (p.phone && !e.phone) e.phone = p.phone;
          if (e.description === SANS_TEXTE && p.description && p.description !== SANS_TEXTE && e.date <= addDays(todayIso, TEXTE_JOURS)) e.description = p.description; // texte de l'API trouvé la veille
          if (p.price) e.price = p.price; // prix de l'API trouvé la veille
        }
      }
      for (const e of sortiesDeSecours(veille, matches, todayIso)) { matches.push(e); secours++; }
    }
  } catch (err) { /* sans conséquence : le passage des heures les retrouvera */ }
  const jsonString = JSON.stringify(matches);
  let brouillon = false;
  if (env.DT_KV && !opts.direct) {
    // lot 2B : pas d'envoi ici ; le passage de 02:45 repart de ce brouillon et fait le seul commit de la nuit
    await env.DT_KV.put(BROUILLON, jsonString, { metadata: { jour: todayIso, cree: Date.now() }, expirationTtl: 2 * 86400 });
    brouillon = true;
  } else {
    await commitEventsFile(env, jsonString);
  }
  return {
    brouillon,
    rowsRead: rowCount,
    eventsRetained: matches.length,
    heuresConservees: kept,
    sortiesDeSecours: secours, // > 0 : l'export du jour a perdu un fournisseur, les sorties de la veille sont gardées
    sizeKB: Math.round(jsonString.length / 1024),
  };
}

export default {
  async scheduled(event, env, ctx) {
    // cron "30 2 * * *" : import du CSV ; cron "45 2 * * *" : heures des événements
    // on reconnaît le 2e passage à la minute de lancement (plus fiable que le texte du cron)
    const minute = new Date(event.scheduledTime || Date.now()).getUTCMinutes();
    if (minute === 45 || event.cron === "45 2 * * *") ctx.waitUntil(runHeures(env));
    else if (minute === 15 || event.cron === "15 3 * * *") ctx.waitUntil(runRattrapage(env)); // lot 2B, facultatif
    else ctx.waitUntil(runSync(env));
  },
  async fetch(request, env) {
    // ?run = import du CSV ; ?heures = ajout des heures. Sans paramètre, rien ne se passe
    // (évite les lancements par l'aperçu de Cloudflare).
    const params = new URL(request.url).searchParams;
    try {
      if (params.has("run")) {
        return new Response(JSON.stringify(await runSync(env, { direct: true }), null, 2), { headers: { "Content-Type": "application/json" } });
      }
      if (params.has("sonde")) {
        // diagnostic : montre à quoi ressemblent 2 événements bruts de l'API (photos, liens...)
        const c = CITIES_COORDS[params.get("ville") || "toulouse"] || CITIES_COORDS.toulouse;
        const todayIso = parisIso(0);
        const url = API_BASE + "?page_size=2&geo_distance=" + c.lat + "," + c.lng + "," + RADIUS_KM + "km" +
          "&filters=type[eq]=EntertainmentAndEvent AND takesPlaceAt.endDate[gt]=" + todayIso +
          (params.get("fields") ? "&fields=" + params.get("fields") : "");
        const r = await fetch(url, { headers: { "X-API-Key": env.DATATOURISME_API_KEY, Accept: "application/json" } });
        const txt = await r.text();
        return new Response("HTTP " + r.status + "\n" + txt.slice(0, 9000), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
      if (params.has("heures")) {
        return new Response(JSON.stringify(await runHeures(env, params.get("ville") || ""), null, 2), { headers: { "Content-Type": "application/json" } });
      }
    } catch (err) {
      return new Response("Erreur : " + err.message, { status: 500 });
    }
    return new Response("Worker DataTourisme prêt. Ajoute ?run (import) ou ?heures (heures des événements) à l'adresse.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  },
};
