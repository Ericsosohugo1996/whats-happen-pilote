// adresses-osm.js — « Adresses à découvrir autour de vous » : les restaurants indépendants repérés dans OpenStreetMap, pour 40 grandes villes (déc. 2026).
// Lancé une fois par mois par .github/workflows/adresses-osm.yml. À la main : node adresses-osm.js [copie-deja-telechargee.jsonl]
// Écrit data/adresses/<ville>.json (lu par adresses-locales.js, seulement quand quelqu'un cherche une cuisine) et data/adresses/_bilan.json.
// Source : la copie mensuelle d'OpenStreetMap publiée par Opendatasoft, faite pour être téléchargée en entier (un seul téléchargement pour toute la France,
//   rien n'est demandé aux serveurs publics d'OpenStreetMap). Licence ODbL : « © les contributeurs d'OpenStreetMap » est écrit à côté des résultats.
// Le numéro de rue manque souvent : il vient alors de la Base Adresse Nationale (point le plus proche) et s'affiche « Vers 12 rue… ».
// Règle : on trie des fiches, pas des restaurants. Rien ici ne dit qu'une adresse est bonne : ni note, ni classement.
// Corrections humaines (adresse fermée, mauvaise cuisine, doublon…) : adresses-corrections.json, appliqué à chaque passage.
// Pour tout annuler : retirer « adresses-locales.js » d'idea.js et de nouveau/ameliorations.js, puis ce fichier, son robot et data/adresses/.
"use strict";
const fs = require("fs"), path = require("path"), readline = require("readline"), { Readable } = require("stream");

const SOURCE = "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/osm-france-food-service/exports/jsonl";
const BAN = "https://data.geopf.fr/geocodage/reverse/csv";
const SORTIE = path.join(__dirname, "data", "adresses"), ANCIEN = path.join(__dirname, "data", "restaurants-test"), CORRECTIONS = path.join(__dirname, "adresses-corrections.json");
const UA = "Whazup/1.0 (https://whazup.fr)";

// nom affiché, centre, rayon (km), nombre d'adresses au plus, et au plus par cuisine
const G = { km: 8, max: 190, par: 14 }, P = { km: 6, max: 55, par: 7 };
const VILLES = [
  ["Paris", 48.8566, 2.3522, { km: 9, max: 280, par: 18 }], ["Lyon", 45.764, 4.835, G], ["Marseille", 43.296, 5.37, G], ["Bordeaux", 44.838, -0.579, G], ["Toulouse", 43.605, 1.444, G],
  ["Nantes", 47.218, -1.553, G], ["Lille", 50.629, 3.057, G], ["Strasbourg", 48.573, 7.752, G], ["Nice", 43.703, 7.266, G], ["Montpellier", 43.611, 3.877, G],
  ["Rennes", 48.117, -1.678, P], ["Grenoble", 45.188, 5.724, P], ["Dijon", 47.322, 5.041, P], ["Angers", 47.478, -0.563, P], ["Tours", 47.394, 0.684, P], ["Reims", 49.258, 4.032, P],
  ["Rouen", 49.443, 1.099, P], ["Le Havre", 49.494, 0.108, P], ["Saint-Étienne", 45.439, 4.387, P], ["Toulon", 43.124, 5.928, P], ["Clermont-Ferrand", 45.777, 3.087, P], ["Metz", 49.119, 6.176, P],
  ["Nancy", 48.692, 6.184, P], ["Annecy", 45.899, 6.129, P], ["Bayonne", 43.493, -1.475, P], ["Biarritz", 43.483, -1.558, P], ["La Rochelle", 46.16, -1.152, P], ["Avignon", 43.949, 4.806, P],
  ["Aix-en-Provence", 43.53, 5.447, P], ["Perpignan", 42.699, 2.895, P], ["Caen", 49.183, -0.371, P], ["Limoges", 45.833, 1.261, P], ["Brest", 48.39, -4.486, P], ["Poitiers", 46.58, 0.34, P],
  ["Besançon", 47.238, 6.024, P], ["Nîmes", 43.837, 4.36, P], ["Pau", 43.295, -0.37, P], ["Montauban", 44.018, 1.355, P], ["Ajaccio", 41.919, 8.738, P], ["Bastia", 42.697, 9.45, P],
].map(([nom, lat, lng, r]) => ({ nom, cle: cleVille(nom), lat, lng, km: r.km, max: r.max, par: r.par }));

function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim(); }
function cleVille(nom) { return norm(nom).replace(/ /g, "-"); }
function km(a, b, c, d) { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); }

// ---- cuisines : famille (pour l'équilibre du choix), nom affiché, mots d'OpenStreetMap. Un mot absent d'ici n'est jamais traduit au hasard.
const CUISINES = [
  ["italien", "Cuisine italienne", "italian pasta italian_pasta pinsa gnocchi risotto italien italienne trattoria italian_tapas"], ["italien", "Cuisine sicilienne", "sicilian"], ["italien", "Cuisine sarde", "sardinian"],
  ["pizza", "Pizzeria", "pizza italian_pizza pizzeria pizzas"],
  ["francais", "Cuisine française", "french francais francaise french_cuisine"], ["traditionnel", "Cuisine traditionnelle", "traditional traditionnel traditionnelle cuisine_traditionnelle french_traditional"],
  ["traditionnel", "Cuisine régionale", "regional local terroir produits_locaux cuisine_regionale"], ["traditionnel", "Bistrot", "bistro bistrot"], ["traditionnel", "Brasserie", "brasserie"],
  ["traditionnel", "Bouchon, cuisine lyonnaise", "lyonnaise bouchon"], ["traditionnel", "Cuisine alsacienne", "alsatian alsacienne tarte_flambee flammekueche flammkuchen"], ["traditionnel", "Cuisine savoyarde", "savoyard savoyarde"],
  ["traditionnel", "Cuisine basque", "basque basque_ciderhouse"], ["traditionnel", "Cuisine corse", "corsican corse"], ["traditionnel", "Cuisine provençale", "provencal provencale"], ["traditionnel", "Cuisine bretonne", "breton bretonne"],
  ["traditionnel", "Cuisine catalane", "catalan"], ["traditionnel", "Cuisine du Sud-Ouest", "sud_ouest"], ["traditionnel", "Cuisine normande", "normandy normande"], ["traditionnel", "Cuisine auvergnate", "auvergnat aligot"],
  ["gastronomique", "Cuisine gastronomique", "fine_dining gastronomique gastronomic gastronomy gourmet"], ["gastronomique", "Cuisine bistronomique", "bistronomique bistronomie bistronomy"],
  ["japonais", "Cuisine japonaise", "japanese japonais japonaise izakaya udon bento donburi"], ["japonais", "Sushis, cuisine japonaise", "sushi"], ["japonais", "Ramen, cuisine japonaise", "ramen"],
  ["chinois", "Cuisine chinoise", "chinese cantonese dumplings hotpot chinois chinoise yunnan"], ["chinois", "Cuisine chinoise du Sichuan", "sichuan"], ["coreen", "Cuisine coréenne", "korean corean coreen"],
  ["vietnamien", "Cuisine vietnamienne", "vietnamese vietnamien vietnamienne"], ["thai", "Cuisine thaïlandaise", "thai thailandaise"], ["asiatique", "Cuisine asiatique", "asian noodle noodles wok asiatique"],
  ["asiatique", "Cuisine cambodgienne", "cambodian khmer"], ["asiatique", "Cuisine laotienne", "lao laotian"], ["asiatique", "Cuisine indonésienne", "indonesian"], ["asiatique", "Cuisine malaisienne", "malaysian"], ["asiatique", "Cuisine taïwanaise", "taiwanese"],
  ["asiatique", "Cuisine philippine", "filipino"], ["asiatique", "Cuisine mongole", "mongolian"], ["asiatique", "Cuisine tibétaine", "tibetan"], ["asiatique", "Cuisine hawaïenne, poke", "hawaiian poke"],
  ["indien", "Cuisine indienne", "indian indien indienne tandoori"], ["indien", "Cuisine pakistanaise", "pakistani pakistanaise pakistanese"], ["indien", "Cuisine sri-lankaise", "sri_lankan"], ["indien", "Cuisine népalaise", "nepalese nepali"],
  ["libanais", "Cuisine libanaise", "lebanese libanais libanaise"], ["libanais", "Cuisine syrienne", "syrian"], ["libanais", "Cuisine palestinienne", "palestinian"], ["libanais", "Cuisine orientale", "oriental arab middle_eastern falafel mezze"],
  ["libanais", "Cuisine égyptienne", "egyptian"], ["libanais", "Cuisine iranienne", "persian iranian"], ["libanais", "Cuisine israélienne", "israeli"], ["libanais", "Cuisine afghane", "afghan"],
  ["maghreb", "Couscous", "couscous tajine"], ["maghreb", "Cuisine marocaine", "moroccan marocaine"], ["maghreb", "Cuisine tunisienne", "tunisian tunisienne"], ["maghreb", "Cuisine algérienne", "algerian algerienne"], ["maghreb", "Cuisine du Maghreb", "maghrebi north_african berber"],
  ["turc", "Cuisine turque", "turkish turque"], ["turc", "Cuisine kurde", "kurdish"], ["grec", "Cuisine grecque", "greek grecque"],
  ["espagnol", "Cuisine espagnole", "spanish paella espagnole"], ["espagnol", "Tapas", "tapas"], ["portugais", "Cuisine portugaise", "portuguese portugaise"], ["mediterraneen", "Cuisine méditerranéenne", "mediterranean mediterraneenne"],
  ["africain", "Cuisine africaine", "african africaine"], ["africain", "Cuisine éthiopienne", "ethiopian eritrean"], ["africain", "Cuisine sénégalaise", "senegalese"], ["africain", "Cuisine ivoirienne", "ivorian"], ["africain", "Cuisine malienne", "mali malian"], ["africain", "Cuisine congolaise", "congolese"], ["africain", "Cuisine malgache", "malagasy"],
  ["creole", "Cuisine antillaise", "caribbean antillaise"], ["creole", "Cuisine créole", "creole"], ["creole", "Cuisine réunionnaise", "reunionese"], ["creole", "Cuisine mauricienne", "mauritian"], ["creole", "Cuisine haïtienne", "haitian"],
  ["mexicain", "Cuisine mexicaine", "mexican mexicaine"], ["latino", "Cuisine latino-américaine", "latin_american"], ["latino", "Cuisine brésilienne", "brazilian"], ["latino", "Cuisine argentine", "argentinian argentine empanada"], ["latino", "Cuisine péruvienne", "peruvian"],
  ["latino", "Cuisine colombienne", "colombian columbian"], ["latino", "Cuisine vénézuélienne", "venezuelan"], ["latino", "Cuisine chilienne", "chilean"], ["latino", "Cuisine cubaine", "cuban"],
  ["europe", "Cuisine géorgienne", "georgian"], ["europe", "Cuisine arménienne", "armenian"], ["europe", "Cuisine russe", "russian"], ["europe", "Cuisine ukrainienne", "ukrainian"], ["europe", "Cuisine polonaise", "polish"], ["europe", "Cuisine allemande", "german bavarian"],
  ["europe", "Cuisine belge", "belgian"], ["europe", "Cuisine britannique", "british"], ["europe", "Cuisine irlandaise", "irish"], ["europe", "Cuisine des Balkans", "balkan"], ["europe", "Cuisine scandinave", "scandinavian swedish danish"],
  ["crepe", "Crêperie", "crepe crepes creperie galette galettes savory_pancakes"], ["mer", "Poissons et fruits de mer", "seafood fish oyster huitres mussels moules poisson"], ["viande", "Viande, grillades", "steak_house steak grill barbecue meat beef viande rotisserie"],
  ["burger", "Burgers", "burger"], ["burger", "Cuisine américaine", "american diner tex_mex"], ["vege", "Cuisine végétarienne", "vegetarian vegetarien"], ["vege", "Cuisine végane", "vegan"], ["fromage", "Fondue et fromage", "fondue raclette cheese fromage"],
  ["brunch", "Brunch", "brunch"], ["the", "Salon de thé", "tea teahouse salon_de_the"], ["vin", "Cave à manger, vin", "wine vin cave_a_manger"],
];
const MOTS = {}; CUISINES.forEach((c, i) => c[2].split(" ").forEach((m) => { MOTS[m] = i; }));
const cle = (m) => norm(m).replace(/ /g, "_");
const indice = (l) => CUISINES.findIndex((c) => c[1] === l);

// quand le nom dit clairement la cuisine : elle complète une fiche vide, et écarte une fiche qui dit le contraire
const PAR_NOM = [
  [/\b(pizzerias?|pizzas?)\b/, "Pizzeria", ["pizza", "italien"]], [/\b(trattoria|osteria|ristorante|pasta|pastas)\b/, "Cuisine italienne", ["italien", "pizza"]],
  [/\b(creperie|crepes?|galettes)\b/, "Crêperie", ["crepe"]], [/\b(sushis?|izakaya)\b/, "Sushis, cuisine japonaise", ["japonais"]], [/\bramen\b/, "Ramen, cuisine japonaise", ["japonais"]],
  [/\b(tandoori|tandoor|taj mahal|bollywood|punjab|penjab|curry)\b/, "Cuisine indienne", ["indien"]], [/\bcouscous\b/, "Couscous", ["maghreb", "libanais"]], [/\b(pho|bo bun|bobun|saigon|hanoi)\b/, "Cuisine vietnamienne", ["vietnamien"]],
  [/\b(wok|dragon d or|grande muraille)\b/, "Cuisine asiatique", ["asiatique", "chinois", "vietnamien", "thai", "japonais", "coreen"]], [/\b(restaurant|cuisine|specialites?) (libanaise?)\b|\b(liban|beyrouth|beirut)\b/, "Cuisine libanaise", ["libanais"]],
  [/\btapas\b/, "Tapas", ["espagnol"]], [/\b(burgers?|burgz|smash)\b/, "Burgers", ["burger"]], [/\bcreole\b/, "Cuisine créole", ["creole", "africain"]],
  [/\b(diwali|indien|indian|india)\b/, "Cuisine indienne", ["indien"]], [/\b(marrakech|casablanca)\b/, "Cuisine marocaine", ["maghreb", "libanais", "mediterraneen"]],
  [/\b(asie|asia|asian|angkor|pekin|shanghai|nanchang|hong kong|vietnam)\b/, "Cuisine asiatique", ["asiatique", "chinois", "vietnamien", "thai", "japonais", "coreen", "indien"]], [/\bbouchon lyonnais\b/, "Bouchon, cuisine lyonnaise", ["traditionnel"]],
];
const asiatiques = ["asiatique", "chinois", "vietnamien", "thai", "japonais", "coreen"];
// [indices des cuisines, raison du refus]
function cuisinesDe(e) {
  const vus = [], brut = [].concat(e.cuisine || []).flatMap((c) => String(c).split(/[;,]/)).map(cle).filter(Boolean), nom = norm(e.name);
  brut.forEach((m) => { if (MOTS[m] != null && vus.indexOf(MOTS[m]) < 0) vus.push(MOTS[m]); });
  const dit = PAR_NOM.filter((p) => p[0].test(nom))[0];
  if (!vus.length) return dit ? [[indice(dit[1])], "", true] : [[], brut.length ? "cuisine non reconnue" : "cuisine inconnue"];
  if (dit && !vus.some((i) => dit[2].indexOf(CUISINES[i][0]) >= 0)) {
    if (asiatiques.indexOf(dit[2][0]) >= 0 && vus.some((i) => CUISINES[i][0] === "asiatique")) return [[indice(dit[1])].concat(vus).slice(0, 3), ""];   // « Sushi Ko », rangé « asiatique »
    // « Pizzeria Chez Paul » rangée « française » : on ne sait pas laquelle croire
    if (!vus.some((i) => ["francais", "traditionnel", "mediterraneen", "brunch"].indexOf(CUISINES[i][0]) >= 0 && /crep|pizz/.test(nom))) return [vus, "cuisine contraire au nom"];
    vus.unshift(indice(dit[1]));
  }
  if (new Set(vus.map((i) => CUISINES[i][0])).size > 4) return [vus, "trop de cuisines à la fois"];
  return [vus.slice(0, 3), ""];
}

// ---- ce qui n'est pas une petite adresse locale
// chaînes : reconnues par les données (même enseigne ou même site internet dans au moins 4 communes de France), et par cette liste pour les fiches sans enseigne
const CHAINES = /\b(mc ?donald ?s?|burger king|kfc|subway|domino ?s( pizza)?|pizza hut|buffalo grill|hippopotamus|courtepaille|flunch|brioche doree|starbucks|o ?tacos|five guys|pitaya|class croute|leon de bruxelles|del arte|pizza del arte|pizza pai|bistrot du boucher|tablapizza|la pizza de nico|big fernand|columbus cafe|planet sushi|sushi shop|cote sushi|bistro regent|bistrot regent|memphis( coffee)?|poivre rouge|il ristorante|la pataterie|vapiano|ikea|casino cafeteria|crescendo|la mie caline|campanile|hotel ibis|ibis (kitchen|bar|hotel|budget|styles)|novotel|hotel mercure|kyriad|b ?b hotels?|premiere classe|volfoni|bagelstein|pokawa|la cabane a pizza|signorizza|3 brasseurs|les 3 brasseurs|les trois brasseurs|trois brasseurs|indiana cafe|chez clement|bchef|eat sushi|new school tacos|speed burger|berliner das original|pizza sprint|le kiosque a pizzas|waffle factory|exki|cojean|bernard et leon|pates d ours|miettes|okko sushi|bibibap|fresh burritos?|yangguofu|zhangliang malatang|ygf malatang|five ?pizza( original)?)\b|^(quick|ibis|mercure|leon|la criee|la boucherie|au bureau( .*)?)$/;
// connus, mais un vrai intérêt local : jamais écartés comme chaînes (le Bouillon Chartier, les brasseries lyonnaises Bocuse, les brasseries-concerts Ninkasi)
const GARDER = /\b(bouillon chartier|bocuse|ninkasi)\b/;
const COLLECTIF = /\b(crous|resto u|emeraude|restaurant universitaire|restaurant u|cantine (scolaire|municipale|administrative)|restaurant (scolaire|administratif|d entreprise|municipal|inter ?entreprises|du personnel|associatif universitaire)|cafeteria|self|food ?court|restos? du coeur|ehpad|hopital|chu|mess|gendarmerie|caserne)\b/;
const RAPIDE = /\b(kebabs?|tacos|snack|fast ?food|friterie|sandwicherie|chicken|fried)\b/;
const RAPIDE_CUISINE = ["kebab", "fast_food", "sandwich", "tacos", "french_tacos", "chicken", "hot_dog", "fries", "snack", "friture", "wings", "snackbar"];
const FERME = /\b(ferme(e|ture)? definitive(ment)?|ancien restaurant|a vendre|ex restaurant)\b|\(ferme\)/;
const VIDE = /^(l |le |la |les |au |aux |a la )?(restaurants?|resto|brasserie|bistrot|bistro|cafe|auberge|pizzeria|creperie|kebab|snack|bar|bar restaurant|hotel restaurant|bar brasserie|restaurant pizzeria|restaurant (chinois|asiatique|japonais|indien|italien|libanais|marocain|vietnamien|turc|thai|sushi))$/;
const PLATEFORMES = /(^|\.)(facebook|instagram|thefork|lafourchette|tripadvisor|google|goo|linktr|wixsite|business|wordpress|jimdo|jimdofree|jimdosite|eatbu|ubereats|deliveroo|just-eat|sumup|tiktok|bit|webador|site123|e-monsite|free|orange|pagesperso-orange|wanadoo|pagesjaunes|zenchef|sluurpy|restaurantguru|petitfute|michelin|toogoodtogo|twitter|x|youtube|canalblog|over-blog|blogspot|weebly|squarespace|webnode|metro|eazee-link|zmenu|restovisio|foxorders|obypay|bookatable|dishop|sites|ouest-france|gralon|yelp|mapstr|hubside|godaddysites|webflow|netlify|lyon-france|parisinfo|tourisme|eater|privateaser|restaurants-de-france|menuonline|wiicmenu-qrcode|lacarte|whatiseat|laddition|foodcollect|ecommande|paris)\./;
function domaine(u) { const m = /^https?:\/\/(?:www\.|m\.|fr\.)?([^\/?#:]+)/i.exec(String(u || "").trim()); return m ? m[1].toLowerCase() : ""; }
const nomCourt = (n) => norm(n).replace(/^(l |le |la |les |au |aux |chez |restaurant |resto |brasserie |bistrot |bistro |pizzeria |creperie |cafe )+/, "").replace(/ (restaurant|resto|pizzeria|brasserie|creperie|bistrot|bistro|lyon|paris|marseille|bordeaux|toulouse|nantes|lille|nice|strasbourg|montpellier)$/, "") || norm(n);

// lu sur toute la France : les enseignes et les sites internet présents dans au moins 4 communes, ou qui ont au moins 6 établissements.
// Un petit groupe local (deux ou trois tables dans la même ville) reste proposé.
const commune = (c) => (/^75/.test(c) ? "75" : /^6938[1-9]$/.test(c) ? "69123" : /^132(0[1-9]|1[0-6])$/.test(c) ? "13055" : c);   // les arrondissements sont une seule ville
const enseigne = (e) => (e.brand && (e.brand_wikidata || norm(e.name).includes(norm(e.brand))) ? norm(e.brand) : "");
function apprendre() {
  const enseignes = {}, noms = {}, sites = {}, marques = {}, plus = (o, k, c) => { if (k) { const x = o[k] = o[k] || { n: 0, c: new Set() }; x.n++; x.c.add(commune(c)); } };
  return {
    voir(e) {
      const c = e.meta_code_com, d = domaine(e.website); if (!c) return;
      plus(enseignes, enseigne(e), c); const n = norm(e.name), x = marques[n] = marques[n] || []; plus(noms, n, c); if (x.length < 200) x.push([enseigne(e) || (e.brand_wikidata ? n : ""), d]);
      if (d && !PLATEFORMES.test(d)) plus(sites, d, c);
    },
    fini() {
      const g = (o) => new Set(Object.keys(o).filter((k) => o[k].c.size >= 4 || o[k].n >= 6));
      const E = g(enseignes), S = g(sites);
      // un nom compte comme une chaîne si au moins deux fiches, et un tiers de celles qui le portent, sont rattachées à une enseigne : « Le Commerce », porté par cent cafés sans lien, n'en est pas une
      const N = new Set([...g(noms)].filter((n) => { const k = marques[n].filter((m) => E.has(m[0]) || S.has(m[1])).length; return k >= 2 && k * 3 >= marques[n].length; }));
      return { enseignes: E, noms: N, sites: S };
    },
  };
}
function refus(e, vu) {
  const n = norm(e.name), c = [].concat(e.cuisine || []).map(cle);
  if (VIDE.test(n) || n.length < 3 && !/[^\x00-\x7f]/.test(e.name) && !e.website && !e.opening_hours) return "nom trop vague";
  if (FERME.test(n)) return "indiqué fermé";
  if (COLLECTIF.test(n)) return "restauration collective";
  if (!GARDER.test(n) && (vu.enseignes.has(enseigne(e)) || vu.noms.has(n) || CHAINES.test(n) || vu.sites.has(domaine(e.website)))) return "chaîne ou groupe";
  if (RAPIDE.test(n) || c.length && c.every((x) => RAPIDE_CUISINE.indexOf(x) >= 0) || e.drive_through === "yes") return "restauration rapide";
  if (e.takeaway === "only") return "vente à emporter seulement";
  return "";
}

// ---- horaires d'OpenStreetMap, en français ; une forme que je ne sais pas lire en entier n'est pas affichée
const JOURS = { Mo: "lun.", Tu: "mar.", We: "mer.", Th: "jeu.", Fr: "ven.", Sa: "sam.", Su: "dim." };
function horaires(h) {
  h = String(h || "").trim().replace(/\s*;\s*$/, ""); if (!h) return "";
  if (h === "24/7") return "24 h/24, 7 j/7";
  const J = "(?:Mo|Tu|We|Th|Fr|Sa|Su)", LJ = J + "(?:-" + J + ")?(?:, ?" + J + "(?:-" + J + ")?)*", T = "\\d{1,2}:\\d\\d ?- ?\\d{1,2}:\\d\\d", LT = T + "(?: ?, ?" + T + ")*", out = [];
  for (const r of h.split(/\s*;\s*/)) {
    if (/^PH( |,|$)/.test(r)) { if (/^PH (off|closed)$/.test(r)) continue; if (new RegExp("^PH " + LT + "$").test(r)) continue; return ""; }   // jours fériés : la phrase « Vérifie les horaires » suffit
    const m = new RegExp("^(" + LJ + ")?(?:, ?PH)?:? ?(" + LT + "|off|closed)$").exec(r); if (!m) return "";
    const j = (m[1] || "").replace(/ /g, "").split(",").filter(Boolean).map((x) => x.split("-").map((y) => JOURS[y]).join(" au ")).join(", ") || "tous les jours";
    const t = /off|closed/.test(m[2]) ? "fermé" : m[2].split(",").map((x) => x.trim().split(/ ?- ?/).map((y) => { const p = y.split(":"); return (+p[0] % 24 || (+p[0] ? 0 : 0)) + " h" + (p[1] === "00" ? "" : " " + p[1]); }).join(" à ")).join(" et ");
    out.push(j + " : " + t);
  }
  const s = out.join(" ; "); return s.length > 170 ? "" : s;
}

function site(u) { u = String(u || "").trim(); if (/^www\./i.test(u)) u = "https://" + u; return /^https?:\/\/[^\s"<>]+$/i.test(u) && u.length < 120 ? u.replace(/[?&](utm_|fbclid|gclid)[^#]*$/i, "") : ""; }
// un lieu qui sort de l'ordinaire : seulement si son nom le dit
const LIEUX = [[/\brooftop\b|\bsur les? toits?\b/, "Rooftop"], [/\bpeniche\b/, "Péniche"], [/\bguinguette\b/, "Guinguette"], [/\bcave a manger\b/, "Cave à manger"], [/\bbar a vins?\b/, "Bar à vins"], [/\bmoulin\b/, "Moulin"], [/\bchapelle\b/, "Chapelle"], [/\b(cour|patio|jardin)\b/, ""], [/\bbrunch\b/, "Brunch"]];
function lieuDit(n) { const l = LIEUX.filter((x) => x[1] && x[0].test(norm(n)))[0]; return l ? l[1] : ""; }

// ---- doublons : même lieu écrit deux fois
function doublon(a, b) {
  const d = km(a.lat, a.lng, b.lat, b.lng); if (d > 0.3) return false;
  const x = a.court, y = b.court;
  const pareil = norm(a.n) === norm(b.n) || a.c.some((i) => b.c.some((j) => CUISINES[i][0] === CUISINES[j][0]));   // « Crêperie Beaubourg » et « Resto Beaubourg » sont deux adresses
  if (pareil && (x === y || x.length > 5 && y.length > 5 && (x.startsWith(y + " ") || y.startsWith(x + " ")))) return d <= 0.15;
  return d <= 0.1 && (!!a.tel && a.tel === b.tel || !!a.site && a.site === b.site && !/^https?:\/\/[^\/]+\/?$/.test(a.site) || !!a.site && a.site === b.site && d <= 0.03);
}

// ---- le choix : les cuisines les plus demandées ont environ trois fois plus de places que les autres ;
//  une adresse par cuisine à tour de rôle, en couvrant toute la ville. Une fiche pauvre a sa place : le site et les horaires ne font que départager des voisins.
const COURANTES = ["italien", "pizza", "japonais", "francais", "traditionnel", "indien", "chinois", "vietnamien", "libanais", "thai", "crepe"];
function choisir(cands, v) {
  const fam = {}; cands.forEach((c) => { const f = CUISINES[c.c[0]][0]; (fam[f] = fam[f] || []).push(c); });
  const pris = [], par = {}, vusNoms = new Set(), noms = Object.keys(fam).sort((a, b) => fam[b].length - fam[a].length || (a < b ? -1 : 1));
  const pas = (f) => (COURANTES.indexOf(f) >= 0 ? 3 : 1), aide = (c) => (c.site ? 0.15 : 0) + (c.h ? 0.15 : 0) + (c.lieu ? 0.35 : 0) + (c.recent ? 0.15 : 0);
  for (let tour = 0; tour < v.par && pris.length < v.max; tour++) for (const f of noms) for (let k = 0; k < pas(f); k++) {
    if (pris.length >= v.max) break;
    const l = fam[f] = fam[f].filter((c) => !vusNoms.has(c.court)), deja = par[f] = par[f] || []; if (!l.length || deja.length >= (pas(f) > 1 ? v.par : Math.ceil(v.par * 0.35))) continue;
    const place = deja.length % 3 === 2;   // une place sur trois sans regarder si la fiche est bien remplie
    let best = -1, bs = -1e9;
    l.forEach((c, i) => {
      // loin des adresses déjà prises pour cette cuisine (1 km suffit), sans courir en banlieue
      const seul = deja.length ? Math.min(1, ...deja.map((d) => km(c.lat, c.lng, d.lat, d.lng))) : 1, s = seul + (place ? 0 : aide(c)) - 0.08 * c.d;
      if (s > bs + 1e-9 || Math.abs(s - bs) <= 1e-9 && c.id < l[best].id) { bs = s; best = i; }
    });
    const c = l.splice(best, 1)[0]; vusNoms.add(c.court); deja.push(c);   // un même nom une seule fois par ville
    pris.push(c);
  }
  return pris.sort((a, b) => a.d - b.d);
}

function trier(fiches, v, vu, corr) {
  const b = { reperes: fiches.length, exclus: {}, doublons: 0, nomDonneCuisine: 0 }, bons = [];
  for (const e of fiches) {
    const id = String(e.meta_osm_type || "")[0] + e.meta_osm_id, k = corr[id] || {};
    const non = (r) => { b.exclus[r] = (b.exclus[r] || 0) + 1; };
    if (k.retirer) { non("signalé par un visiteur"); continue; }
    const x = Object.assign({}, e, k.nom ? { name: k.nom } : {}, k.cuisine ? { cuisine: k.cuisine } : {}), r = refus(x, vu); if (r) { non(r); continue; }
    if (String(e.meta_last_update || "9") < b_ancien) { non("fiche jamais relue depuis 2018"); continue; }
    const [c, pb, parNom] = cuisinesDe(x); if (pb) { non(pb); continue; } if (parNom) b.nomDonneCuisine++;
    const g = e.meta_geo_point;
    bons.push({ id, n: String(x.name).replace(/\s+/g, " ").trim(), lat: g.lat, lng: g.lon, c, com: e.meta_name_com || "", a: k.adresse || "", h: horaires(e.opening_hours), site: site(e.website), tel: String(e.phone || "").replace(/\D/g, "").slice(-9), vege: /^(yes|only)$/.test(e.vegetarian || "") || /^(yes|only)$/.test(e.vegan || ""), lieu: lieuDit(x.name), recent: String(e.meta_last_update || "") >= b_recent, court: nomCourt(x.name), d: km(v.lat, v.lng, g.lat, g.lon) });
  }
  // la fiche la plus complète des deux est gardée
  const plein = (c) => !!c.site * 2 + !!c.h * 2 + !!c.tel + c.c.length / 10; bons.sort((x, y) => plein(y) - plein(x) || (x.id < y.id ? -1 : 1));
  const uniques = [], liste = []; for (const c of bons) { const m = uniques.find((u) => doublon(u, c)); if (m) { b.doublons++; liste.push(m.n + " = " + c.n); } else uniques.push(c); }
  b.eligibles = uniques.length; b.listeDoublons = liste; return { uniques, b };
}
const b_ancien = "2019-01-01", b_recent = "2024-01-01";

// ---- adresses : celle d'OpenStreetMap quand on l'a, sinon le numéro le plus proche (30 m au plus) dans la Base Adresse Nationale
function anciennes() { const o = {}; try { for (const f of fs.readdirSync(ANCIEN)) if (/\.json$/.test(f)) for (const r of JSON.parse(fs.readFileSync(path.join(ANCIEN, f), "utf8"))) { const m = /^osm-(\w)\w*-(\d+)$/.exec(r.id); if (m) o[m[1] + m[2]] = r; } } catch (e) {} return o; }
function csv(t) { return t.trim().split(/\r?\n/).map((l) => { const o = []; l.replace(/("(?:[^"]|"")*"|[^,]*)(,|$)/g, (m, a, s, i) => { if (i < l.length || s) o.push(a.replace(/^"|"$/g, "").replace(/""/g, '"')); return m; }); return o; }); }
async function numeros(l) {
  const f = new FormData(); f.append("data", new Blob(["id,lat,lon\n" + l.map((c) => [c.id, c.lat.toFixed(6), c.lng.toFixed(6)].join(",")).join("\n")], { type: "text/csv" }), "a.csv");
  const r = await fetch(BAN, { method: "POST", headers: { "User-Agent": UA }, body: f, signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error("Base Adresse Nationale : " + r.status);
  const t = csv(await r.text()), T = t[0], g = (x, n) => x[T.indexOf(n)] || "", o = {};
  t.slice(1).forEach((x) => { if (g(x, "result_type") === "housenumber" && +g(x, "result_distance") <= 30) o[g(x, "id")] = g(x, "result_name"); });
  return o;
}

async function main() {
  const local = process.argv[2], app = apprendre(), par = VILLES.map(() => []); let corr = {}, maj = "", lus = 0;
  try { corr = JSON.parse(fs.readFileSync(CORRECTIONS, "utf8")).adresses || {}; } catch (e) { if (e.code !== "ENOENT") throw e; }
  const entree = local ? fs.createReadStream(local) : Readable.fromWeb((await fetch(SOURCE, { headers: { "User-Agent": UA } }).then((r) => { if (!r.ok) throw new Error("source : " + r.status); return r; })).body);
  for await (const l of readline.createInterface({ input: entree, crlfDelay: Infinity })) {
    if (!l) continue; const e = JSON.parse(l), g = e.meta_geo_point; lus++; if (!e.name || !g) continue; app.voir(e); if (e.meta_last_update > maj) maj = e.meta_last_update;
    if (e.type === "restaurant") VILLES.forEach((v, i) => { if (Math.abs(g.lat - v.lat) < 0.1 && km(v.lat, v.lng, g.lat, g.lon) <= v.km) par[i].push(e); });
  }
  if (lus < 100000) throw new Error("copie incomplète : " + lus + " lieux ; rien n'est écrit");   // une source en panne ne vide jamais le site
  const vu = app.fini(), vieux = anciennes(), res = VILLES.map((v, i) => { const { uniques, b } = trier(par[i], v, vu, corr); return { v, b, l: choisir(uniques, v), tous: uniques }; });
  const sans = [...new Map(res.flatMap((r) => r.l).filter((c) => !c.a).map((c) => [c.id, c])).values()].filter((c) => { const o = vieux[c.id]; return !(o && /\d/.test(o.address || "")); });
  let ban = {}; try { ban = await numeros(sans); } catch (e) { console.log(e.message + " ; les adresses manquantes restent vides"); }
  fs.mkdirSync(SORTIE, { recursive: true }); const bilan = { source: maj, lus, enseignes: [...vu.enseignes].length, villes: {} };
  for (const { v, b, l } of res) {
    const dit = [], idx = (t) => { let i = dit.indexOf(t); if (i < 0) i = dit.push(t) - 1; return i; };
    const lignes = l.map((c) => {
      const o = vieux[c.id] || {}, rue = c.a || (/\d/.test(o.address || "") ? o.address.replace(/,? (\d{5} )?(paris|lyon|marseille)( \d+ ?e(me|r)?( arrondissement)?)?$/i, "").replace(/ \D+$/, (x) => (norm(x) === norm(c.com) ? "" : x)) : ""), pres = !rue && ban[c.id] ? "Vers " + ban[c.id] : "";
      const g = c.c.map((i) => idx(CUISINES[i][1])); if (c.lieu && !g.some((i) => norm(dit[i]).startsWith(norm(c.lieu)))) g.push(idx(c.lieu)); if (c.vege) g.push(idx("options végétariennes")); if ((o.tags || []).indexOf("Terrasse") >= 0) g.push(idx("terrasse"));
      const x = [c.id, c.n, +c.lat.toFixed(5), +c.lng.toFixed(5), g, [rue || pres, c.com.replace(/ Arrondissement$/, "")].filter(Boolean).join(", "), c.h, c.site.replace(/^https:\/\//, "")]; while (x[x.length - 1] === "") x.pop(); return x;
    });
    fs.writeFileSync(path.join(SORTIE, v.cle + ".json"), '{"maj":"' + maj + '","c":' + JSON.stringify(dit) + ',"l":[\n' + lignes.map((x) => JSON.stringify(x)).join(",\n") + "\n]}\n");
    const f = {}; l.forEach((c) => { const n = CUISINES[c.c[0]][0]; f[n] = (f[n] || 0) + 1; });
    bilan.villes[v.nom] = Object.assign({ retenus: l.length }, b, { cuisines: f, horaires: l.filter((c) => c.h).length, sites: l.filter((c) => c.site).length, numero: l.filter((c) => /\d/.test(c.a) || ban[c.id] || /\d/.test((vieux[c.id] || {}).address || "")).length, listeDoublons: b.listeDoublons.slice(0, 400) });
  }
  fs.writeFileSync(path.join(SORTIE, "_bilan.json"), JSON.stringify(bilan, null, 1) + "\n");
  console.log(Object.values(bilan.villes).reduce((n, x) => n + x.retenus, 0) + " adresses, " + VILLES.length + " villes, source du " + maj);
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { VILLES, CUISINES, norm, nomCourt, horaires, cuisinesDe, refus, doublon, choisir, trier, apprendre, site, domaine, csv };
