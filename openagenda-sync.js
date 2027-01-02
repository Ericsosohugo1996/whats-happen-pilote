// Whazup — concerts, soirées et clubs depuis des agendas OpenAgenda choisis (dont l'agenda officiel « Shotgun »).
// Lancé chaque jour par .github/workflows/openagenda-events.yml. Écrit openagenda-events.json (même format que paris-events.json).
// La clé publique est lue dans le secret GitHub OPENAGENDA_KEY (en-tête "key"). Chaque événement garde le lien vers sa billetterie / sa page d'origine.
const fs = require("fs");
const { prixConditions } = require("./prix.js"); // « Gratuit pour les -12 ans, 8 € » n'est pas « Gratuit »
const FICHE = require("./openagenda-fiche.js"); // prix écrit dans le texte complet, lien de la billetterie
const { droitsOuverts, droitsApi } = require("./textes-organisateur.js"); // source et licence des textes repris
const { etat } = require("./openagenda-etat.js"); // « Complet » et « Annulé » cochés par l'organisateur
const KEY = process.env.OPENAGENDA_KEY || "";
const BASE = process.env.OA_BASE || "https://api.openagenda.com/v2";
const OUT = "openagenda-events.json", REPORT = "openagenda-events-report.txt";
const DAYS_AHEAD = 60, MAX_KM = 45, MAX_LOCAL_KM = 50;
// agendas retenus (voir openagenda-report.txt) : [uid, nom, conserver tout (true) ou seulement les titres musique/soirée (false)]
const AGENDAS = [
  [9969608, "Shotgun", true],
  [889555, "Festival Culture Bar-Bars (Nantes)", true],
  [20272888, "JASS CLUB PARIS", true],
  [94573624, "Rocher de Palmer", true],
  [47666995, "Le Tamanoir", true],
  [88853435, "En Soirée Je Danse Pas", true],
  [7997142, "Sortie 13", true],
  [35648330, "Le Plan", true],
  [20971856, "Rock School Barbey", true],
  [54045603, "Agenda de concerts (Tremblay-en-France)", true],
  [3198948, "OpenAgenda et les événements musicaux", true],
  // --- salles, bars, clubs (on garde tout) ---
  [47052338, "La Sirène (La Rochelle)", true],
  [25970595, "Le Musical (Lille)", true],
  [43757319, "Mar'mousse - Kav, Bar & Resto", true],
  [39942705, "Cabaret Sauvage (Paris)", true],
  [35971985, "L'Estaminet (Magny-les-Hameaux)", true],
  [3037864, "Éclats d'émail jazz (Limoges)", true],
  [99768314, "Tourcoing Jazz (office de tourisme)", false],
  [31182441, "Tourcoing Jazz Festival", true],
  [82566953, "AgendaTrad (bals)", true],
  // --- agendas de villes et métropoles (on garde seulement concerts, soirées, bals, clubs, karaoké…) ---
  [89904399, "Métropole européenne de Lille", "all"],
  [57621068, "Ville de Lille", "all"],
  [84178045, "La culture en continu (Lille)", "all"],
  [83549053, "Bordeaux Métropole", "all"],
  [83392987, "Ville de Bordeaux", "all"],
  [5538134, "Ville de Bordeaux - contributeurs", "all"],
  [96269696, "Carte jeune Bordeaux Métropole", "all"],
  [19327333, "Bordeaux Tourisme", "all"],
  [50522407, "Toulouse Métropole", "all"],
  [42448083, "Toulouse", "all"],
  [14086709, "Festival Estiv'Oc (Toulouse)", "all"],
  [82470621, "Nantes Métropole", "all"],
  [56354628, "Contributions Nantes et métropole", "all"],
  [20500020, "Rennes Métropole", "all"],
  [83693824, "Carte Sortir ! (Rennes)", "all"],
  [17739387, "Mon agenda des métropoles", "all"],
  [21769447, "Aix-Marseille-Provence Métropole", "all"],
  [11362982, "Métropole Rouen Normandie", "all"],
  [11174431, "Rouen", "all"],
  [6418448, "La Murmure (musiques actuelles de Normandie)", "all"],
  [35710944, "Agenda de sorties de la métropole orléanaise", "all"],
  [64168411, "Ville de Limoges", "all"],
  [49283376, "Villeurbanne", "all"],
  [38598267, "Ville de Cenon", "all"],
  [35944609, "Petit Agenda (Perpignan)", "all"],
  [14115607, "Unidivers (Bayonne)", "all"],
  [46166621, "Office de tourisme La Baule", "all"],
  [8530879, "Alsace Destination Tourisme", "all"],
  [7430297, "Agenda culturel Grand-Est", "all"],
  [78891697, "Alès Agglomération", "all"],
  [87311181, "Mains d'Œuvres (Saint-Ouen)", false],
  // --- salles de spectacle, humour, cirque, zéniths, sport (mode "all" : on classe chaque événement) ---
  [648937, "Comédie de Rennes", "all"],
  [11875341, "Théâtre National de Bretagne (Rennes)", "all"],
  [1923913, "Comédie du Finistère (Brest)", "all"],
  [4661116, "Comédie de Besançon", "all"],
  [362238, "Comédie de Metz", "all"],
  [61420366, "Mystère Comedy Club (Nantes)", "all"],
  [96398684, "Zénith Toulouse Métropole", "all"],
  [93507735, "Zénith Métropole Rouen Normandie", "all"],
  [72019243, "Krakatoa (Mérignac)", "all"],
  [74000941, "Le Colisée (Roubaix)", "all"],
  [60166642, "Théâtre municipal de Nevers", "all"],
  [4898229, "Opéra National de Bordeaux", "all"],
  [1825978, "Les Concerts Classiques (Bordeaux)", "all"],
  [36833164, "Le Cratère - Scène nationale d'Alès", "all"],
  [31651509, "Théâtre de Laval", "all"],
  [78449013, "La Verrerie - Pôle National Cirque Occitanie", "all"],
  [13900760, "Haute-Garonne Culture", "all"],
  [39750428, "Toulouse - Sport", "all"],
  [9977986, "Ville de Roubaix", "all"],
  [29125620, "Ville de Boulogne-sur-Mer", "all"],
  [41493455, "Ville de Charleville-Mézières", "all"],
  [48353388, "Albi", "all"],
  [1276382, "Ville de Draguignan", "all"],
  [99501607, "Arles agenda", "all"],
  [79839448, "Ville d'Avignon", "all"],
  [56293386, "Digne-les-Bains - On sort", "all"],
  [5928978, "Sarthe Tourisme (Le Mans)", "all"],
  [1359184, "Montpellier Tourisme", "all"],
  [961617, "Var Tourisme (Toulon)", "all"],
  [1051842, "Tourisme en Champagne (Reims)", "all"],
  [45088536, "Pyrénées Orientales Tourisme", "all"],
  // --- ajoutés après l'exploration du 13 octobre : salles et théâtres de villes qui manquaient ---
  [6574990, "Café-Théâtre Défonce de rire (Clermont-Ferrand)", "all"],
  [79876741, "Comédie - CDN de Reims", "all"],
  [3514473, "Théâtre de l'Union (Limoges)", "all"],
  [66867210, "La Vapeur (Dijon)", "all"],
  [8776300, "Opéra de Dijon", "all"],
  [19009844, "Angers Nantes Opéra", "all"],
  [4310687, "Zone Franche (Orléans)", "all"],
  [16962406, "La Rochelle et ses environs - Culture", "all"],
  [68587339, "POLE-SUD (Strasbourg)", "all"],
  [64371698, "Le Nautilus (Perpignan)", "all"],
  [2521325, "Le Train Théâtre (Portes-lès-Valence)", "all"],
  [92106221, "Mon Petit Ponant (Brest)", "all"],
  [48273866, "Centres Culturels Limoges", "all"],
  [38962923, "Musées de Limoges", "all"],
  // --- ajoutés le 20 octobre : agendas de villes, agglomérations et offices de tourisme (pour remplir les communes sans événements) ---
  [61694203, "Versailles Grand Parc", "all"],
  [10387409, "Ville de Versailles", "all"],
  [60871835, "Culture Versailles", "all"],
  [80515007, "Ville d'Issy-les-Moulineaux", "all"],
  [11207540, "Ville de Meudon", "all"],
  [11317568, "Département du Calvados", "all"],
  [32344838, "Agenda culturel tourquennois", "all"],
  [64260763, "Office de Tourisme de Roubaix", "all"],
  [36207583, "Ville de Villeneuve d'Ascq", "all"],
  [43721605, "Agenda du Sicoval (Toulouse sud-est)", "all"],
  [23739714, "Ville de Grande-Synthe", "all"],
  [23491148, "Ville de Saint-Médard-en-Jalles", "all"],
  [60701331, "Saint-Quentin-en-Yvelines", "all"],
  [29658343, "Sortir à SQY", "all"],
  [94371477, "Culture Châtellerault", "all"],
  [24311718, "Saint-Dizier", "all"],
  [6008621, "Culture Nevers", "all"],
  [87576260, "Ville de Nevers", "all"],
  [65550273, "Martigues - L'agenda", "all"],
  [61925199, "Ville de Guérande", "all"],
  [56170473, "Senlis", "all"],
  [91962954, "Roissy Pays de France", "all"],
  [35854041, "L'Agenda du Vernet (Haute-Garonne)", "all"],
  [881924, "Lisieux Normandie", "all"],
  [83339747, "Ville de Bègles", "all"],
  [54892589, "Ville de Talence", "all"],
  [41454951, "Lo CalenDiari (Toulouse, en occitan)", "all"],
  [87948516, "L'agenda différent de la Seine-Maritime", "all"],
  [54470274, "Sortie Lille", "all"],
  // --- ajoutés le 23 octobre : agendas locaux près des villes les moins fournies (Foix, Cannes, Montauban, Draguignan, Agen, Niort, Boulogne, Blois, Amiens, Poitiers, Évry, Vannes, Dunkerque, Arras) ---
  [7133525, "L'Estive (Foix)", "all"],
  [4394298, "ADT Ariège Pyrénées", "all"],
  [11035708, "Mougins", "all"],
  [85651143, "Scène 55 (Mougins)", "all"],
  [92998056, "Agenda du Frontonnais", "all"],
  [67210154, "Ville de Fronton", "all"],
  [31130662, "Val'Aïgo (Layrac-sur-Tarn)", "all"],
  [92876436, "Théâtres en Dracénie", "all"],
  [67013572, "Marionnette et arts associés (Agen)", "all"],
  [4430378, "CLB Production (Niort)", "all"],
  [70401926, "Théâtre Monsigny (Boulogne-sur-Mer)", "all"],
  [8521170, "Collectif Récits Vagabonds 62", "all"],
  [4802410, "Tambour Sorcier", "all"],
  [4782748, "Mille mots, contes et musique", "all"],
  [19096631, "Ville de Beaugency", "all"],
  [9026453, "Cie Beluette (Mer)", "all"],
  [51549958, "Agenda du Pays du Coquelicot (Albert)", "all"],
  [88985048, "Sport Grand Châtellerault", "all"],
  [48187734, "Ville de Brunoy", "all"],
  [60662226, "Saison culturelle Val d'Yerres Val de Seine", "all"],
  [45975971, "Agenda des événements bretons (Vannes)", "all"],
  [4087377, "Morbihan Tourisme", "all"],
  [70348340, "Agenda collaboratif (Baden)", "all"],
  [6821494, "De la suite dans les images (Dunkerque)", "all"],
  [51124503, "Ville de Carvin", "all"],
  [81916163, "Culture et événements, ville de Carvin", "all"],
  [2897513, "Estevelles Direct", "all"],
];
const { fuseauVille, parts } = require("./fuseaux.js"); // outre-mer : minuit à Paris est une vraie heure là-bas (19 h en Martinique)
const REC = require("./recurrence.js");
const { etaler, joursDe, tropPauvre } = require("./representations.js");
const { voisins: faireVoisins, lireSeances, joursDuTitre, PAS_UNE_SORTIE, MAX_DUREE } = require("./openagenda-en-cours.js");
const report = [];
const log = (...a) => { const s = a.join(" "); console.log(s); report.push(s); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const txt = (v) => (v && typeof v === "object" ? v.fr || v.en || Object.values(v)[0] : v) || "";
const strip = (h) => String(h || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, " ").trim();


// Texte entier des sources en DONNÉES OUVERTES (décision d'Eric, 13/12/2026) : jusqu'à 2 000 caractères,
// coupé proprement à la fin d'une phrase (sinon au dernier mot) et suivi de « … ». Les billetteries gardent un texte court.
const MAX_TEXTE_OUVERT = 2000;
function texteEntier(t, n) {
  t = String(t || "").replace(/\s+/g, " ").trim(); n = n || MAX_TEXTE_OUVERT;
  if (t.length <= n) return t;
  const c = t.slice(0, n), p = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? "));
  return (p >= n * 0.6 ? c.slice(0, p + 1) : c.slice(0, c.lastIndexOf(" ")).replace(/[\s,;:(\-–—]+$/, "")) + " …";
}

function loadCities() {
  const src = fs.readFileSync("app.js", "utf8");
  const start = src.indexOf("const CITIES = {"), end = src.indexOf("\n};", start);
  const re = /^\s*(\w+):\s*\{\s*name:\s*"([^"]+)",\s*lat:\s*(-?[\d.]+),\s*lng:\s*(-?[\d.]+)/gm;
  const out = []; let m;
  while ((m = re.exec(src.slice(start, end)))) out.push({ key: m[1], lat: +m[3], lng: +m[4] });
  return out;
}
function km(a, b, c, d) {
  const R = 6371, t = (x) => (x * Math.PI) / 180;
  const x = Math.sin(t(c - a) / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(t(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function parisParts(s) {
  const d = new Date(s); if (isNaN(d)) return null;
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
  return { date: p.slice(0, 10), time: p.slice(11, 16) };
}
async function api(path, params) {
  const q = new URLSearchParams();
  for (const [k, v] of params || []) q.append(k, v);
  const url = BASE + path + (q.toString() ? "?" + q.toString() : "");
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { headers: { key: KEY, "User-Agent": "whazup-sync/1.0 (+https://whazup.fr)" } });
      if (res.status === 429) { await sleep(2000 * (i + 1)); continue; }
      if (!res.ok) return { error: "HTTP " + res.status };
      return { json: await res.json() };
    } catch (e) { await sleep(1000 * (i + 1)); }
  }
  return { error: "échec réseau" };
}
// pour les agendas généraux (villes, métropoles) : on ne garde que les sorties musique / soirée
const WANT = /concert|\blive\b|\bdj\b|dj set|soiree|\bclub\b|clubbing|\bbal\b|bal (folk|trad|musette|populaire)|jazz|\brock\b|electro|techno|\bhouse\b|\brap\b|hip.?hop|reggae|karaoke|blind.?test|\bjam\b|scene ouverte|open mic|fest.?noz|afterwork|apero|dancing|salsa|bachata|festival.*(musique|jazz|rock)|showcase|release party|\bset\b|chanson|soul|funk|metal|punk|afro/;
const NOT = /atelier|conference|enfant|jeune public|lecture|exposition|visite|stage\b|formation|webinaire|conte\b|cine|projection|club (de|des) (lecture|jeux|seniors?|echecs|photo|codeu)|basket|football|rugby|handball|volley|tennis|\bmatch\b|manga|repair|aquatique|piscine|musee|balade|rando|naturaliste|escape|don du sang|bourse|octobre rose|soiree rose|club lecture|jeux? de societe|soiree (jeux|conference|debat|lecture|litteraire|prevention|bien-etre|rentree|soupes|d'information)|bebe|atelier|cours\b|reunion|permanence|dedicace/;
const { reclassify } = require("./reclass.js");
const NOISE = /numerique|informatique|ordinateur|emploi|recrut|formation|webinaire|permanence|reunion|conseil (municipal|citoyen|de quartier)|assemblee|don du sang|depistage|sante|inscription|accompagnement|\bcv\b|entreprise|creation d'entreprise|retail|decarbon|dechet|tri\b|compost|vaccin|bilan|forum (de l'|des metiers)|journee (de|d')(information|prevention)|point (info|conseil)|aide aux|demarche|impot|logement|energie|reglement|mairie|permis|securite routiere|ecole|college|lycee|vacances scolaires|periscolaire|crèche|creche/;
const NOISE_DIVERS = /job.?dating|recrutement|candidature|metiers?\b|insertion|entrepreneur|pitch|smartphone|whatsapp|tablette|numerique|france travail|pole emploi|urssaf|masterclass|symposium|colloque|seminaire|rencontres? (de quartier|professionnelle|regionales)|conseil|cafe (numerique|des parents)|aide (aux|a la)|alphabetisation|francais langue|atelier (linguistique|d'ecriture|cv)|cours (de|d')|stage|ressourcerie|repair cafe|assemblee generale|\bag\b|reunion|information collective|simulation|diagnostic|accueil (des|de) (nouveaux|habitants)|rejoignez|devenez|interim|travailler|formez|campus|alternance|recrute|embauche|emploi|jobquest|orientation|apprentissage|opportunites? d|rencontrez .*(entreprise|employeur)|forindustrie|atelier tech|permis/;
const SCENE = { "Musique": "musique", "Soirée": "village", "Spectacles": "spectacle", "Expo": "expo", "Marché": "marche", "Brocante": "marche", "Sport": "sport", "Festival": "festival", "Famille": "festif" };
function classifyAll(title, keywords) {
  const t = fold(title);
  if (NOISE.test(t)) return null;
  if (t.length < 4) return null;
  const cat = reclassify({ category: "Festival", source: "datatourisme", title: title + " " + (keywords || []).slice(0, 4).join(" ") });
  // « Divers » : on le garde maintenant, il apparaît dans la case « Autres sorties » (ça remplit les petites villes)
  if (!SCENE[cat]) return NOISE_DIVERS.test(t) ? null : ["festif", "Divers"];
  // les ateliers, créations et autres « art » des agendas de mairie : rangés en « Autres sorties » plutôt qu'en Expo
  if (cat === "Expo" && !/exposition|\bexpo\b|vernissage|visite|musee|patrimoine|galerie|parcours|balade|decouverte du/.test(t)) return NOISE_DIVERS.test(t) ? null : ["festif", "Divers"];
  return [SCENE[cat], cat];
}
function wanted(title, keywords) {
  const t = fold(title + " " + (keywords || []).join(" "));
  return WANT.test(t) && !NOT.test(t);
}
function classify(title, keywords) {
  const t = fold(title + " " + (keywords || []).join(" "));
  if (/club|rave|techno|house|electro|dj\b|dj set|afterwork|after hours|after\b|soiree|party|open air|disco|bal\b|clubbing|nuit|karaoke|blind.?test|apero|dancing|salsa|bachata/.test(t)) return ["village", "Soirée"];
  return ["musique", "Musique"];
}

// brocantes, vide-greniers, braderies : recherche dans le jeu de données ouvert « événements publics OpenAgenda » (Opendatasoft, sans clé)
async function fetchBrocantes(cities, nowIso, seen, prev) {
  const ODS = "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda/records";
  const endIso = new Date(Date.now() + 120 * 86400000).toISOString();
  let where = '(search("brocante") OR search("vide-grenier") OR search("vide grenier") OR search("vide-greniers") OR search("braderie") OR search("marche aux puces")) AND lastdate_end >= date\'' + nowIso.slice(0, 10) + '\'';
  const RX = /brocante|vide.?grenier|vide.?dressing|braderie|marche aux puces|bourse aux/;
  const out = [];
  let offset = 0, total = 0, got = 0, hors = 0, shown = false;
  for (let page = 0; page < 100; page++) {
    const q = new URLSearchParams({ where, limit: "100", offset: String(offset) });
    let json = null;
    for (let i = 0; i < 3 && !json; i++) {
      try {
        const res = await fetch(ODS + "?" + q.toString(), { headers: { "User-Agent": "whazup-sync/1.0 (+https://whazup.fr)" }, signal: AbortSignal.timeout(20000) });
        if (res.ok) json = await res.json(); else { log("Brocantes : HTTP", res.status, (await res.text()).slice(0, 200)); await sleep(1500); }
      } catch (e) { await sleep(1500); }
    }
    if (!json && page === 0 && /lastdate_end/.test(where)) { where = where.replace(/ AND lastdate_end >= date'[^']*'/, ""); log("Brocantes : nouvel essai sans filtre de date"); page = -1; continue; }
    if (!json) break;
    total = json.total_count || total;
    const list = json.results || [];
    if (!shown && list[0]) { shown = true; log("Brocantes — champs reçus :", Object.keys(list[0]).join(", ")); }
    for (const r of list) {
      got++;
      const title = strip(r.title_fr || "");
      if (!title || !RX.test(fold(title)) || etat(r.status) === "retirer") { hors++; continue; }
      const co = r.location_coordinates || {};
      const lat = +(co.lat != null ? co.lat : r.latitude), lng = +(co.lon != null ? co.lon : r.longitude);
      if (!isFinite(lat) || !isFinite(lng) || (!lat && !lng)) { hors++; continue; }
      let best = null;
      for (const c of cities) { const d = km(c.lat, c.lng, lat, lng); if (!best || d < best.d) best = { c, d }; }
      if (!best || best.d > MAX_KM) { hors++; continue; }
      let tms = [];
      try { tms = typeof r.timings === "string" ? JSON.parse(r.timings) : (r.timings || []); } catch (e) {}
      let begin = null;
      for (const t of tms) { if (t && t.begin && t.end >= nowIso && t.begin <= endIso) { begin = t.begin; break; } }
      if (!begin) { if (r.firstdate_begin && r.firstdate_begin >= nowIso && r.firstdate_begin <= endIso) begin = r.firstdate_begin; }
      if (!begin) { hors++; continue; }
      const s2 = parisParts(begin); if (!s2) continue;
      const key = fold(title) + "|" + s2.date + "|" + lat.toFixed(3);
      if (seen.has(key)) continue; seen.add(key);
      const id = "oa-" + r.uid + "-" + s2.date;
      const cond = strip(r.conditions_fr || "");
      const place = [r.location_name, r.location_address].map((x) => String(x || "").trim()).filter(Boolean).join(", ");
      const o = {
        id, scene: "marche", city: best.c.key, category: "Brocante", title, date: s2.date, time: s2.time === "00:00" ? "" : s2.time,
        place, lat, lng, price: prixConditions(cond),
        thumb: "", source: "openagenda", createdAt: prev[id] || Date.now(),
        description: texteEntier(strip(r.description_fr || "")) || "Brocante / vide-grenier",   // jeu de données ouvert
      };
      if (r.canonicalurl) o.link = r.canonicalurl;
      FICHE.completer(o, r.longdescription_fr, r.registration, droitsOuverts(r));
      const im = typeof r.image === "string" ? r.image : (r.image && r.image.url) || ""; if (im) { o.photo = im; o.photoCredit = "OpenAgenda"; }
      out.push(o);
    }
    offset += 100;
    if (!list.length || offset >= Math.min(total, 9900)) break;
    await sleep(300);
  }
  log("Brocantes / vide-greniers — trouvés :", total, "— lus :", got, "— gardés :", out.length, "— écartés :", hors);
  return out;
}

// TOUTES les sorties OpenAgenda près de nos villes (jeu de données ouvert Opendatasoft, sans clé) : on lit jour par jour,
// on garde ce qui est à moins de MAX_KM d'une ville du site, et on range chaque événement avec classifyAll().
// NICE : flux de l'Office du Tourisme (format Apidae, licence ouverte). Tolérant : si la structure est différente, on note dans le rapport et on n'ajoute rien.
async function fetchNice(cities, nowIso, seen, prev) {
  const out = [];
  const res = await fetch("https://www.data.gouv.fr/api/1/datasets/r/4d57cbed-521f-44be-a2e4-da313cddd089", { redirect: "follow", signal: AbortSignal.timeout(90000), headers: { "User-Agent": "whazup-sync/1.0 (+https://whazup.fr)" } });
  if (!res.ok) { log("Nice : HTTP", res.status); return out; }
  const j = await res.json();
  const arr = Array.isArray(j.objetsTouristiques) ? j.objetsTouristiques : [];
  const types = {}; for (const o of arr) types[o.type || "?"] = (types[o.type || "?"] || 0) + 1;
  log("Nice : objets", arr.length, "— types :", JSON.stringify(types).slice(0, 400));
  const fr = (x) => (x && (x.libelleFr || x.fr)) || (typeof x === "string" ? x : "");
  const today = nowIso.slice(0, 10), limit = new Date(Date.now() + DAYS_AHEAD * 86400000).toISOString().slice(0, 10);
  let shown = false, sansDate = 0, sansPos = 0, bruit = 0;
  for (const o of arr) {
    if (!/FETE|MANIF|EVEN/i.test(String(o.type || ""))) continue;
    if (!shown) { shown = true; log("Nice : exemple brut :", JSON.stringify(o).slice(0, 1800)); }
    const title = strip(fr(o.nom)); if (!title) continue;
    const co = o.localisation && o.localisation.geolocalisation && o.localisation.geolocalisation.geoJson && o.localisation.geolocalisation.geoJson.coordinates;
    const lng = co ? +co[0] : NaN, lat = co ? +co[1] : NaN;
    if (!isFinite(lat) || !isFinite(lng)) { sansPos++; continue; }
    let best = null; for (const c of cities) { const d = km(c.lat, c.lng, lat, lng); if (!best || d < best.d) best = { c, d }; }
    if (!best || best.d > MAX_LOCAL_KM) continue;
    const tm = o.informationsFeteEtManifestation && o.informationsFeteEtManifestation.typesManifestation;
    const extra = Array.isArray(tm) ? tm.map((x) => fr(x.libelle || x)).join(" ") : "";
    const cl = classifyAll(title, extra ? [extra] : []); if (!cl) { bruit++; continue; }
    const periods = (o.ouverture && o.ouverture.periodesOuvertures) || [];
    const dates = new Set();
    for (const p of periods) {
      const d1 = String(p.dateDebut || "").slice(0, 10), d2 = String(p.dateFin || p.dateDebut || "").slice(0, 10);
      if (!d1) continue;
      let cur = new Date(d1 + "T00:00:00Z"); const end = new Date(d2 + "T00:00:00Z");
      const span = Math.round((end - cur) / 86400000);
      if (span > 5) { const st = d1 < today ? today : d1; if (st <= limit && d2 >= today) dates.add(st); continue; }
      for (; cur <= end; cur = new Date(cur.getTime() + 86400000)) { const ds = cur.toISOString().slice(0, 10); if (ds >= today && ds <= limit) dates.add(ds); }
    }
    if (!dates.size) { sansDate++; continue; }
    const adr = o.localisation && o.localisation.adresse || {};
    const place = [fr(o.localisation && o.localisation.nomLieu) || "", [adr.adresse1, adr.codePostal, adr.commune && adr.commune.nom].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const desc = texteEntier(strip(fr(o.presentation && (o.presentation.descriptifDetaille || o.presentation.descriptifCourt)))) || "Sortie près de chez vous";   // licence ouverte
    let img = ""; const il = Array.isArray(o.illustrations) ? o.illustrations : [];
    for (const x of il) { const f = x && x.traductionFichiers && x.traductionFichiers[0]; if (f && f.url) { img = f.url; break; } }
    for (const ds of dates) {
      const key = fold(title) + "|" + ds + "|" + lat.toFixed(3); if (seen.has(key)) continue; seen.add(key);
      const id = "nice-" + (o.identifier || o.id || fold(title).slice(0, 30)) + "-" + ds;
      const ev = { id, scene: cl[0], city: best.c.key, category: cl[1], title, date: ds, time: "", place, lat, lng, price: "Voir sur place", thumb: "", source: "openagenda", createdAt: prev[id] || Date.now(), description: desc };
      if (img) { ev.photo = img; ev.photoCredit = "Office du Tourisme Métropolitain Nice Côte d'Azur"; }
      out.push(ev);
    }
  }
  log("Nice : événements gardés :", out.length, "— sans date :", sansDate, "— sans position :", sansPos, "— écartés (bruit) :", bruit);
  return out;
}

// Une sortie jouée plusieurs jours n'était montrée qu'à sa PREMIÈRE date (oubli trouvé le 22/12/2026) : on ajoute ses autres
// jours, avec leur heure exacte (representations.js). Rend une ou plusieurs fiches ; la première garde son identifiant.
function tousLesJours(o, r, nowIso, voisins) {
  const seances = lireSeances(r), t = fold(o.title).replace(/['’]/g, " ");
  if (seances.length < 2 || PAS_UNE_SORTIE.test(t)) return [o];
  if (r.lastdate_end && r.firstdate_begin && (Date.parse(r.lastdate_end) - Date.parse(r.firstdate_begin)) / 86400000 > MAX_DUREE) return [o];
  const tz = fuseauVille(o.city), local = tz ? (x) => parts(x, tz) : parisParts;
  const l = [], semaine = joursDuTitre(fold(o.title)), limite = REC.addDays(nowIso.slice(0, 10), 180);
  for (const s of seances) {
    if (!s || !s.begin || !(Date.parse(s.end || s.begin) > Date.parse(nowIso))) continue;
    const a = local(s.begin), b = local(s.end || s.begin); if (!a || !b || a.date > limite) continue;
    if (Date.parse(s.end || s.begin) - Date.parse(s.begin) > 86400000) return [o]; // séance de plusieurs jours d'affilée : laissée telle quelle
    if (!semaine.length || semaine.includes(REC.dow(a.date))) l.push({ d: a.date, t: a.time, et: b.time });
  }
  if (new Set(l.map((x) => x.d)).size < 2) return [o];
  const base = Object.assign({}, o);
  if (tz) { const p = l.slice().sort((x, y) => (x.d + x.t).localeCompare(y.d + y.t))[0]; base.date = p.d; base.time = p.t; base.heureLocale = true; }
  const memes = voisins({ title: o.title, lat: o.lat, lng: o.lng, place: o.place });
  return etaler(base, l, (d) => !memes.some((e) => REC.isOpenOn(e, d)));
}

async function fetchLocal(cities, nowIso, seen, prev, dejaPris) {
  const lireFichier = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } };
  const voisins = faireVoisins(fold, dejaPris || [], lireFichier); let etalees = 0, joursAjoutes = 0;
  const ODS = "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda/records";
  const out = [], t0 = Date.now();
  let calls = 0, lus = 0, hors = 0, bruit = 0, erreurs = 0, jours = 0, annules = 0;
  const day0 = new Date(nowIso.slice(0, 10) + "T00:00:00Z");
  for (let i = 0; i < DAYS_AHEAD; i++) {
    if (Date.now() - t0 > 9 * 60 * 1000) { log("Sorties locales : temps limite atteint au jour", i); break; }
    if (i % 10 === 0) log("Sorties locales : jour", i, "— gardés jusqu'ici :", out.length, "— appels :", calls);
    const d1 = new Date(day0.getTime() + i * 86400000).toISOString().slice(0, 10);
    const d2 = new Date(day0.getTime() + (i + 1) * 86400000).toISOString().slice(0, 10);
    const where = "firstdate_begin >= date'" + d1 + "' AND firstdate_begin < date'" + d2 + "'";
    jours++;
    for (let offset = 0; offset < 9900; offset += 100) {
      const q = new URLSearchParams({ where, limit: "100", offset: String(offset) });
      let json = null;
      for (let k = 0; k < 3 && !json; k++) {
        calls++;
        try {
          const res = await fetch(ODS + "?" + q.toString(), { headers: { "User-Agent": "whazup-sync/1.0 (+https://whazup.fr)" }, signal: AbortSignal.timeout(20000) });
          if (res.ok) json = await res.json(); else { if (calls < 5) log("Sorties locales : HTTP", res.status, (await res.text()).slice(0, 200)); await sleep(1500); }
        } catch (e) { await sleep(1500); }
      }
      if (!json) { erreurs++; break; }
      const list = json.results || [];
      for (const r of list) {
        lus++;
        const title = strip(r.title_fr || "");
        if (!title) continue;
        const et = etat(r.status, r.originagenda_uid); if (et === "retirer") { annules++; continue; }
        const co = r.location_coordinates || {};
        const lat = +(co.lat != null ? co.lat : r.latitude), lng = +(co.lon != null ? co.lon : r.longitude);
        if (!isFinite(lat) || !isFinite(lng) || (!lat && !lng)) { hors++; continue; }
        let best = null;
        for (const c of cities) { const d = km(c.lat, c.lng, lat, lng); if (!best || d < best.d) best = { c, d }; }
        if (!best || best.d > MAX_LOCAL_KM) { hors++; continue; }
        const kw = Array.isArray(r.keywords_fr) ? r.keywords_fr : (typeof r.keywords_fr === "string" ? r.keywords_fr.split(/[,;|]/) : []);
        const cl = classifyAll(title, kw);
        if (!cl) { bruit++; continue; }
        const s2 = parisParts(r.firstdate_begin); if (!s2) continue;
        const key = fold(title) + "|" + s2.date + "|" + lat.toFixed(3);
        if (seen.has(key)) continue; seen.add(key);
        const id = "oa-" + r.uid + "-" + s2.date;
        const cond = strip(r.conditions_fr || "");
        const place = [r.location_name, r.location_address].map((x) => String(x || "").trim()).filter(Boolean).join(", ");
        const o = {
          id, scene: cl[0], city: best.c.key, category: cl[1], title, date: s2.date, time: s2.time === "00:00" && !fuseauVille(best.c.key) ? "" : s2.time,
          place, lat, lng, price: prixConditions(cond),
          thumb: "", source: "openagenda", createdAt: prev[id] || Date.now(),
          description: texteEntier(strip(r.description_fr || "")) || "Sortie près de chez vous",   // jeu de données ouvert
        };
        if (r.canonicalurl) o.link = r.canonicalurl;
        if (et) o.etat = et;
        FICHE.completer(o, r.longdescription_fr, r.registration, droitsOuverts(r));
        const im = typeof r.image === "string" ? r.image : (r.image && r.image.url) || ""; if (im) { o.photo = im; o.photoCredit = "OpenAgenda"; }
        const l = tousLesJours(o, r, nowIso, voisins);
        if (l.length > 1 || l[0].dateFin) { etalees++; joursAjoutes += l.reduce((n, e) => n + joursDe(e).length, 0) - 1; }
        for (const e of l) { out.push(e); voisins.ajoute(e); }
      }
      if (list.length < 100) break;
      await sleep(150);
    }
  }
  log("Sorties locales — jours lus :", jours, "— appels :", calls, "— lus :", lus, "— hors villes :", hors, "— écartés (bruit / divers) :", bruit, "— annulés ou reportés :", annules, "— erreurs :", erreurs, "— gardés :", out.length);
  log("Sorties de plusieurs jours :", etalees, "— jours ajoutés après la première date :", joursAjoutes);
  return out;
}

function linkOf(ev) {
  const reg = Array.isArray(ev.registration) ? ev.registration.find((r) => r && r.type === "link" && r.value) : null;
  if (reg) return reg.value;
  const l = Array.isArray(ev.links) ? ev.links.find((x) => x && x.link) : null;
  if (l) return l.link;
  return ev.canonicalUrl || "";
}
function imageOf(ev) {
  const im = ev.image;
  if (!im) return "";
  if (typeof im === "string") return im;
  if (im.base && im.filename) return im.base + im.filename;
  return "";
}

module.exports = { classifyAll, tousLesJours, fetchLocal, loadCities }; // gardien-nombre.js et tests
if (require.main === module) (async () => {
  if (!KEY) { log("Pas de clé OPENAGENDA_KEY."); fs.writeFileSync(REPORT, report.join("\n") + "\n"); return; }
  const cities = loadCities();
  log("Villes lues dans app.js :", cities.length);
  if (cities.length < 20) { log("Trop peu de villes : ancien fichier conservé."); fs.writeFileSync(REPORT, report.join("\n") + "\n"); return; }
  let prev = {};
  try { for (const e of JSON.parse(fs.readFileSync(OUT, "utf8"))) prev[e.id] = e.createdAt; } catch (e) {}
  const now = new Date(), nowIso = now.toISOString(), endIso = new Date(now.getTime() + DAYS_AHEAD * 86400000).toISOString();
  const out = [], seen = new Set();
  let errors = 0, sample = null;
  const complets = [];
  for (const [uid, name, keepAll] of AGENDAS) {
    let after = null, got = 0, kept = 0, hors = 0;
    for (let page = 0; page < 30; page++) {
      const p = [["relative[]", "upcoming"], ["timings[gte]", nowIso], ["timings[lte]", endIso], ["size", "300"], ["detailed", "1"], ["monolingual", "fr"], ["sort", "timings.asc"]];
      if (after) for (const a of after) p.push(["after[]", a]);
      const r = await api("/agendas/" + uid + "/events", p);
      await sleep(200);
      if (r.error) { errors++; log("Erreur", name, r.error); break; }
      const list = r.json.events || [];
      for (const ev of list) {
        got++;
        if (!sample) sample = ev;
        const et = etat(ev.status, (ev.originAgenda || {}).uid); if (et === "retirer") continue; // annulé, reporté, en ligne seulement
        const loc = ev.location || {};
        const lat = +loc.latitude, lng = +loc.longitude;
        if (!isFinite(lat) || !isFinite(lng) || (!lat && !lng)) { hors++; continue; }
        let best = null;
        for (const c of cities) { const d = km(c.lat, c.lng, lat, lng); if (!best || d < best.d) best = { c, d }; }
        if (!best || best.d > MAX_KM) { hors++; continue; }
        const tm = (Array.isArray(ev.timings) ? ev.timings : []).find((t) => t && t.begin && t.end >= nowIso && t.begin <= endIso) || (ev.timings || [])[0];
        if (!tm || !tm.begin) continue;
        const s = parisParts(tm.begin); if (!s) continue;
        const title = strip(txt(ev.title));
        if (!title) continue;
        if (keepAll === false && !wanted(title, ev.keywords)) { hors++; continue; }
        let forced = null;
        if (keepAll === "all") { forced = /sport/i.test(name) ? ["sport", "Sport"] : classifyAll(title, ev.keywords); if (!forced) { hors++; continue; } }
        const key = fold(title) + "|" + s.date + "|" + lat.toFixed(3);
        if (seen.has(key)) continue; seen.add(key);
        const [scene, category] = forced || classify(title, ev.keywords);
        const id = "oa-" + ev.uid + "-" + s.date;
        const cond = strip(txt(ev.conditions));
        const price = name === "Shotgun" && !cond ? "Billetterie en ligne" : prixConditions(cond);
        const place = [txt(loc.name), txt(loc.address)].map((x) => String(x || "").trim()).filter(Boolean).join(", ");
        const o = {
          id, scene, city: best.c.key, category, title, date: s.date, time: s.time === "00:00" && !fuseauVille(best.c.key) ? "" : s.time,
          place, lat, lng, price, thumb: "", source: "openagenda", createdAt: prev[id] || Date.now(),
          description: strip(txt(ev.description)).slice(0, 300) || ("Source : " + name),   // API OpenAgenda (agendas de salles, clubs et billetteries comme Shotgun) : texte court + lien « texte complet »
        };
        const lk = linkOf(ev); if (lk) o.link = lk;
        if (et) { o.etat = et; complets.push(s.date + " " + title + " (" + ev.originAgenda.title + ", par " + name + ")"); }
        FICHE.completer(o, txt(ev.longDescription), ev.registration, droitsApi(ev));
        const im = imageOf(ev); if (im) { o.photo = im; o.photoCredit = name + " (OpenAgenda)"; }
        const l = tousLesJours(o, { timings: ev.timings }, nowIso, () => []);
        for (const e of l) out.push(e); kept++;
      }
      after = r.json.after;
      if (!after || !list.length) break;
    }
    log("Agenda", name, "— reçus :", got, "— gardés :", kept, "— écartés (hors villes / sans position / pas musique-soirée) :", hors);
  }
  log("Complets, dits par l'organisateur :", complets.length, "—", complets.join(" ; "));
  try { for (const e of await fetchBrocantes(cities, nowIso, seen, prev)) out.push(e); } catch (e) { log("Brocantes : erreur", e.message); }
  try { for (const e of await fetchLocal(cities, nowIso, seen, prev, out)) out.push(e); } catch (e) { log("Sorties locales : erreur", e.message); }
  // expos, pièces, marchés déjà commencés et qui continuent : voir openagenda-en-cours.js
  try { for (const e of await require("./openagenda-en-cours.js").fetchEnCours({ cities, km, strip, fold, parisParts, classifyAll, texteEntier, log, sleep, nowIso, prev, maxKm: MAX_LOCAL_KM, joursAvance: DAYS_AHEAD }, out, seen)) out.push(e); } catch (e) { log("Sorties en cours : erreur", e.message); }
  try { for (const e of await fetchNice(cities, nowIso, seen, prev)) out.push(e); } catch (e) { log("Nice : erreur", e.message); }
  out.sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  // « Divers » qui sont en fait des spectacles ou des concerts (d'après le lieu et quelques mots sûrs du titre) : voir openagenda-divers.js
  { const { reclasseDivers } = require("./openagenda-divers.js"); let nS = 0, nM = 0;
    for (const e of out) { const k = reclasseDivers(e); if (k) { e.scene = k[0]; e.category = k[1]; if (k[1] === "Musique") nM++; else nS++; } }
    log("Divers reclassés :", nS, "en Spectacles,", nM, "en Musique"); }
  const by = {}, byCity = {};
  for (const e of out) { by[e.category] = (by[e.category] || 0) + 1; byCity[e.city] = (byCity[e.city] || 0) + 1; }
  log("Résultat :", out.length, "événements — par catégorie :", JSON.stringify(by));
  log("Villes couvertes :", Object.keys(byCity).length, "— top :", JSON.stringify(Object.entries(byCity).sort((a, b) => b[1] - a[1]).slice(0, 10)));
  if (sample) log("Exemple brut (pour vérifier la structure) :", JSON.stringify(sample).slice(0, 1500));
  if (errors > AGENDAS.length / 2 || out.length < 20) { log("Résultat insuffisant : ancien fichier conservé."); fs.writeFileSync(REPORT, report.join("\n") + "\n"); return; }
  // source à moitié en panne : on garde l'ancien fichier, complet (voir representations.js)
  if (tropPauvre(OUT, out, 0.9, log)) { fs.writeFileSync(REPORT, report.join("\n") + "\n"); return; }
  fs.writeFileSync(OUT, JSON.stringify(out));
  fs.writeFileSync(REPORT, report.join("\n") + "\n");
})();
