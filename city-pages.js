// Whazup — pages « Sorties » lisibles par Google, mises à jour chaque nuit.
// Pour chaque ville (et chaque commune qui a assez de sorties) :
//   sorties/<ville>/                    → sorties des 14 prochains jours
//   sorties/<ville>/soirees/ halloween/ noel/ nouvel-an/ (en saison) concerts/ expos/ spectacles/ marches/ gratuit/ ce-week-end/   → pages ciblées
// Lit data/events/*.json (créé par split-data.js) et écrit sorties/, sitemap.xml.
// Une page avec trop peu de sorties n'est pas créée (Google n'aime pas les pages vides).
// Pour tout retirer : supprimer le dossier sorties/, ce fichier, son workflow, et remettre l'ancien sitemap.xml.
const fs = require("fs");
const path = require("path");
const A = require("./a-ville.js");   // « à Lyon », « au Havre »
const nouvelAn = require("./nouvel-an-pages.js");
const sortiePages = require("./sortie-pages.js");
const COMMUNE_FICHE = require("./commune-fiche.js");   // la vraie commune dans le titre d'une sortie
const photoPartage = require("./photo-partage.js");
let PAGES = new Map();   // identifiant de sortie -> { href, photo } de sa page (sortie-pages.js)
const { JOURS_LOIN, regrouper, parMois } = require("./loin-pages.js");   // concerts et spectacles : 90 jours
const SAISIES = require("./saisies.js");   // SAISIES : sorties saisies à la main, absentes des données des robots
const AGENDA = require("./agenda-pages.js");   // AGENDA : un mois disparu renvoie vers l'agenda de la ville
const STABLES = require("./pages-stables.js");   // une page déjà en ligne garde son adresse
const SAISON = require("./pages-saison.js");   // Noël et Halloween : la page garde son adresse toute l'année
const TITRES = require("./titres-clairs.js");   // TITRES : « Marché » devient « Marché – Kilstett » (commune écrite par la source)
const MARCHES = require("./jours-marche.js");   // MARCHÉS : un marché n'est annoncé qu'à un jour prouvé, sinon « jour à vérifier »
const villesEmail = require("./villes-email.js");   // EMAIL : prévenir à l'inscription là où l'email part rarement
const { enFamille } = require("./en-famille.js");   // FAMILLE : sorties à faire avec des enfants
const { choisir } = require("./weekend-email.js");   // WEEK-END : même choix que l'email du jeudi, une sortie par ambiance
const LOIN_THEMES = new Set(["concerts", "spectacles"]);
const VACANCES = require("./vacances-hiver.js");   // vacances d'hiver : dates par zone
const SALLES = require("./salles.js");   // SALLES : le programme de chaque salle, sorties/salle/
const CARNAVAL = require("./carnaval.js");   // CARNAVAL : les dates déjà annoncées, sorties/carnaval/
const VALENTIN = require("./saint-valentin.js");   // Saint-Valentin : sorties prévues pour l'occasion, puis idées du 12 au 14 février
const VOISINES = require("./communes-voisines.js");
const { lieu, nextOpening } = require("./recurrence.js"); // nom court du lieu (jamais un numéro de rue tout seul)

const SITE = "https://whazup.fr";
const MIN_PREMIERE = 8;         // ville du site qui n'a encore jamais eu de page (Saint-Denis de La Réunion) : 8 sorties suffisent
const MIN_EVENTS = 15;          // page principale d'une ville : minimum de sorties
const MIN_COMMUNE = 12;         // page principale d'une commune (hors grandes villes)
const MIN_VARIEE = 8;           // commune pas encore en ligne : 8 sorties suffisent si la liste est variée (6 titres différents, la moitié au moins hors marchés et « Divers »)
const MIN_PETITE = 5;           // commune pas encore en ligne : 5 sorties suffisent si 4 titres sont différents et 3 sorties ne sont ni des marchés ni des « Divers » ; la page montre aussi les sorties des environs (communes-voisines.js)
const variee = (l) => new Set(l.map((e) => nameKey(e.title))).size >= 6 && l.filter((e) => e.category && !/^(Marché|Brocante|Divers)$/.test(e.category)).length * 2 >= l.length;
const petite = (l) => new Set(l.map((e) => nameKey(e.title))).size >= 4 && l.filter((e) => e.category && !/^(Marché|Brocante|Divers)$/.test(e.category)).length >= 3;
const MIN_NA = 3;              // page « Nouvel An » : minimum de sorties (3 au lieu de 5, car c'est la recherche la plus demandée)
const MIN_THEME = 5;            // page ciblée : minimum de sorties
const MIN_THEME_GARDE = 3;      // page ciblée déjà proposée à Google : elle garde son adresse tant qu'il reste 3 sorties
const MIN_PLACES = 5;           // page « à voir » : minimum de lieux
const MAX_PLACES = 24;
const MIN_WEEKEND = 8;          // page « ce week-end » : minimum de sorties
const MAX_PRES = 12;            // page « ce week-end » peu fournie : sorties des environs ajoutées, au plus
const DAYS = 14;
const MAX_LISTED = 40, MAX_THEME_LISTED = 30, MAX_LD = 15, MAX_MARKETS = 25, MAX_OTHERS = 20;
const MKT_RE = /march[ée]s? (de )?(no[eë]l|d.hiver)|village (de )?no[eë]l|chalets?/i;
const OUT = "sorties";
// Lot B (SEO) : nouvelle page principale « Que faire à … cette semaine ? », pour les villes du pilote seulement.
// Lot C : même règle pour Marseille, Bordeaux et Nantes. Les autres villes gardent l'ancienne page.
const PILOT = new Set(["paris", "marseille", "bordeaux", "nantes"]);
// Lot C : grandes salles absentes de la liste Wikidata, noms relevés dans nos données (pas d'autres villes).
// Reconnues quand le nom figure dans la première partie de l'adresse (nom du lieu, ou adresse puis nom : « 7 Promenade Robert Laffont Mucem »).
const FAMOUS_EXTRA = {
  marseille: ["Mucem", "Friche Belle de Mai", "Friche la Belle de Mai", "Théâtre National de Marseille", "Cepac Silo", "Le Dôme",
    "Opéra de Marseille", "Espace Julien", "Théâtre de l'Odéon", "Théâtre Joliette", "Palais des Sports", "Musée d'Art Contemporain",
    "Château Borély", "Villa Cosquer", "Muséum d'Histoire Naturelle", "Musée d'Histoire de Marseille", "Cabaret Aléatoire"],
  bordeaux: ["Théâtre Fémina", "Grand-Théâtre", "TnBA", "Théâtre national de Bordeaux", "Frac Nouvelle-Aquitaine Méca", "Musée des Arts décoratifs",
    "Rock School Barbey", "Palais des Sports", "Patinoire de Mériadeck"],
  nantes: ["Théâtre 100 Noms", "Lieu Unique", "Stereolux", "Cité des Congrès", "Salle Paul Fort", "Pannonica", "Warehouse",
    "Machines de l'Île", "Parc des Expositions"]
};
const extraFamous = (key, e) => { const v = " " + nameKey(venueOf(e)) + " "; return (FAMOUS_EXTRA[key] || []).some((a) => v.includes(" " + nameKey(a) + " ")); };
const MAX_MKT_SEL = 2;          // page pilote : au plus 2 marchés « ordinaires » (hors marchés de Noël) dans les listes
// page pilote : sorties retirées des listes de la page (elles restent dans l'application)
const JOB_RE = /france travail|p[ôo]le emploi|\banefa\b|job ?dating|forum (de l.|des )?(emploi|m[ée]tiers|recrutement)|\brecrutement\b|\bentretien anefa|ateliers? (cv|emploi|recherche d.emploi)/i;
const BLOOD_RE = /\bdon (du |de )?sang\b|collecte (de |du )?sang|donneurs? de sang|\befs\b|établissement français du sang/i;
const MAX_AROUND = 12;          // bloc « Autour de … » : nombre de sorties listées
const AROUND_KM = 15;           // « communes voisines » : distance maximale au centre de la ville
const NEAR_MIN = 5, NEAR_MAX = 8, NEAR_KM = 150, NEAR_TOP = 400;   // bloc « Villes proches » : 5 à 8 villes ayant une page (au-delà de 5, seulement à moins de 150 km ; jamais à plus de 400 km : Nice n'est pas « proche » de La Réunion)

// Halloween : page de saison, du 10 octobre au 1er novembre. Le reste de l'année, l'adresse reste avec une page qui dit que c'est passé (pages-saison.js)
const NOW_D = new Date(), HW_SEASON = SAISON.phase("halloween", parisToday()) === "saison";
// Noël : page de saison, de début novembre au 26 décembre ; Nouvel An : du 15 novembre au 1er janvier. Ensuite, page gardée à la même adresse (pages-saison.js, nouvel-an-pages.js).
// Ces pages regardent plus loin que les 14 jours habituels, car les marchés de Noël sont annoncés bien à l'avance.
const NOEL_SEASON = SAISON.phase("noel", parisToday()) === "saison";
const NA_SEASON = (NOW_D.getMonth() === 10 && NOW_D.getDate() >= 15) || NOW_D.getMonth() === 11 || (NOW_D.getMonth() === 0 && NOW_D.getDate() <= 1);
const NOEL_END = NOW_D.getFullYear() + "-12-31", NA_END = (NOW_D.getFullYear() + (NOW_D.getMonth() === 0 ? 0 : 1)) + "-01-02";
const NOEL_RE = /\bno[eë]l\b|march[ée]s? (de )?(no[eë]l|d.hiver)|village (de )?no[eë]l|f[ée]eries? (de )?no[eë]l|illuminations?|\bpatinoire|p[èe]re no[eë]l/i;
const NOEL_EXC_RE = /recherche d.(artisans|exposants|cr[ée]ateurs)|appel (à|a) (candidatures?|exposants)|inscriptions? (des )?exposants|r[ée]servation (des )?emplacements|candidatures? exposants|compl(et|ète)|\\bstage\\b|^agenda /i;
const NA_RE = /r[ée]veillon|nouvel.?an|saint.?sylvestre|\bnye\b|31 d[ée]cembre|countdown|new year/i;
const estNoel = (e) => NOEL_RE.test(String(e.title || "")) && !NOEL_EXC_RE.test(String(e.title || "")), estHalloween = (e) => /hallowe.?en/i.test(String(e.title || ""));
const THEMES = [
  ...(NOEL_SEASON ? [{ slug: "noel", label: "Noël", one: "marchés de Noël et sorties de Noël", long: NOEL_END, test: estNoel }] : []),
  // Nouvel An : pages fabriquées par nouvel-an-pages.js (mêmes règles que le bandeau de l'accueil), voir plus bas.
  ...(HW_SEASON ? [{ slug: "halloween", label: "Halloween", one: "soirées et sorties Halloween", test: estHalloween }] : []),
  ...SAISON.hiver(parisToday()),   // Nuits de la lecture, Carnaval, Saint-Valentin : en saison, à partir de MIN_THEME sorties
  { slug: "soirees", label: "Soirées", one: "soirées", test: (e) => e.category === "Soirée" },
  { slug: "concerts", label: "Concerts", one: "concerts", test: (e) => e.category === "Musique" },
  { slug: "expos", label: "Expos", one: "expositions", test: (e) => e.category === "Expo" },
  { slug: "spectacles", label: "Spectacles", one: "spectacles", test: (e) => e.category === "Spectacles" },
  { slug: "en-famille", label: "En famille", one: "sorties en famille", test: enFamille },   // en-famille.js : seulement si le titre ou le texte le dit
  { slug: "marches", label: "Marchés", one: "marchés et brocantes", test: (e) => e.category === "Marché" || e.category === "Brocante" },
  { slug: "gratuit", label: "Sorties gratuites", one: "sorties gratuites", test: (e) => /^(gratuit(?! sous)|entr[ée]e libre|acc[èe]s libre)/i.test(String(e.price || "").trim()) },
  { slug: "a-voir", label: "À voir", places: true },
  { slug: "ce-week-end", label: "Ce week-end", one: "sorties ce week-end", weekend: true }
];

const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const slugify = (s) => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nameKey = (s) => fold(s).replace(/[’']/g, " ").replace(/\bsaint(e?)\b/g, "st$1").replace(/[^a-z0-9]+/g, " ").trim();

function parisToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function addDays(iso, n) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const DAYS_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
function dayLabel(iso, today) {
  const d = new Date(iso + "T12:00:00Z");
  const base = DAYS_FR[d.getUTCDay()] + " " + (d.getUTCDate() === 1 ? "1er" : d.getUTCDate()) + " " + MONTHS_FR[d.getUTCMonth()];
  if (iso === today) return "Aujourd’hui · " + base;
  if (iso === addDays(today, 1)) return "Demain · " + base;
  return base.charAt(0).toUpperCase() + base.slice(1);
}
// « du 26 au 27 décembre », « du 31 décembre au 3 janvier », « dimanche 27 décembre » (le dimanche, le week-end n'a plus qu'un jour)
function duAu(a, b) {
  const court = (x) => shortDate(x).replace(/^1 /, "1er ");
  if (a === b) return ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][new Date(a + "T12:00:00Z").getUTCDay()] + " " + court(a);
  return "du " + (a.slice(0, 7) === b.slice(0, 7) ? court(a).split(" ")[0] : court(a)) + " au " + court(b);
}
function shortDate(iso) { const d = new Date(iso + "T12:00:00Z"); return d.getUTCDate() + " " + MONTHS_FR[d.getUTCMonth()]; }
function weekendRange(today) {
  const dow = new Date(today + "T12:00:00Z").getUTCDay(); // 0 dim … 6 sam
  const toFri = dow === 0 ? -2 : dow === 6 ? -1 : (5 - dow + 7) % 7;
  const start = toFri <= 0 ? today : addDays(today, toFri);
  const toSun = dow === 0 ? 0 : 7 - dow;
  const end = dow >= 5 || dow === 0 ? addDays(today, toSun) : addDays(start, 2);
  return [start, end];
}

function readCities() {
  const src = fs.readFileSync("app.js", "utf8");
  const start = src.indexOf("const CITIES = {"), end = src.indexOf("\n};", start);
  const re = /^\s*(\w+):\s*\{\s*name:\s*"([^"]+)"/gm;
  const out = {}; let m;
  while ((m = re.exec(src.slice(start, end)))) out[m[1]] = m[2];
  return out;
}
// coordonnées des villes (déjà présentes dans CITIES de app.js), pour le bloc « Villes proches »
function readCityCoords() {
  const src = fs.readFileSync("app.js", "utf8");
  const start = src.indexOf("const CITIES = {"), end = src.indexOf("\n};", start);
  const re = /^\s*(\w+):\s*\{\s*name:\s*"[^"]+",\s*lat:\s*(-?[\d.]+),\s*lng:\s*(-?[\d.]+)/gm;
  const out = {}; let m;
  while ((m = re.exec(src.slice(start, end)))) out[m[1]] = [Number(m[2]), Number(m[3])];
  return out;
}

const CSS = [
  "/* pages « Sorties à … » : même design que l'accueil. Cette feuille est écrite par city-pages.js (constante CSS). */",
  ":root{--bg:#fff;--bg2:#F6F7FB;--ink:#0B0D24;--muted:#575C7C;--line:#E3E6F0;--card:#fff;--coral:#FF6B57;--coralk:#C8381F;--soft:#FFF0ED;--disp:'Inter Tight','Inter',system-ui,-apple-system,'Segoe UI',sans-serif}",
  "*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}",
  "body{margin:0;background:radial-gradient(760px 420px at -5% -120px,rgba(255,107,87,.24),transparent),radial-gradient(860px 460px at 108% -150px,rgba(91,92,240,.2),transparent) var(--bg);background-repeat:no-repeat;color:var(--ink);font:400 17px/1.6 'Inter',system-ui,-apple-system,'Segoe UI',sans-serif}",
  "a{color:var(--coralk);text-underline-offset:3px}a:focus-visible{outline:2px solid #5B5CF0;outline-offset:3px;border-radius:6px}",
  "header{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.84);-webkit-backdrop-filter:saturate(180%) blur(14px);backdrop-filter:saturate(180%) blur(14px);border-bottom:1px solid var(--line);padding:calc(15px + env(safe-area-inset-top,0px)) max(20px,calc(50% - 560px)) 15px}",
  "header a{display:inline-flex;align-items:center;color:var(--ink);text-decoration:none;font:700 21px/1.4 var(--disp);letter-spacing:-.02em}header a::before{content:\"\";width:30px;height:30px;margin-right:9px;border-radius:8px;background:url(/logo.svg) center/cover}header span{color:inherit}",
  "main{max-width:1160px;margin:0 auto;padding:34px 20px 56px}",
  "h1{font:800 clamp(34px,5.6vw,60px)/1.04 var(--disp);letter-spacing:-.042em;margin:12px 0 18px;max-width:19ch;text-wrap:balance}",
  "h2{font:800 clamp(25px,3.4vw,36px)/1.12 var(--disp);letter-spacing:-.034em;margin:56px 0 16px;text-wrap:balance}",
  ".lead{color:var(--muted);margin:0 0 20px;max-width:72ch}.crumb{font-size:14.5px;color:var(--muted);margin:0}.crumb a{color:var(--muted)}",
  ".cta{display:inline-flex;align-items:center;min-height:54px;background:linear-gradient(95deg,#FF6B57,#FF8A5B);color:#0B0D24;text-decoration:none;font-weight:700;font-size:16px;line-height:1.3;padding:10px 24px;border-radius:15px;margin:10px 0 6px;box-shadow:0 14px 28px -14px rgba(255,107,87,.8)}",
  ".day{font:700 20px/1.3 var(--disp);letter-spacing:-.02em;margin:34px 0 12px}",
  "ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:14px}",
  "[hidden]{display:none!important}",
  "li{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px 18px;overflow-wrap:anywhere}",
  "li b{display:block;font:700 17.5px/1.3 var(--disp);letter-spacing:-.015em;margin:0 0 5px}li small{color:var(--muted);font-size:14.5px;line-height:1.5}",
  ".tag{display:inline-block;font-size:12.5px;line-height:1.3;font-weight:600;color:var(--coralk);background:var(--soft);border-radius:9px;padding:5px 10px;margin:0 0 10px}",
  ".cities,.chips{display:flex;flex-wrap:wrap;gap:9px}.chips{margin:0 0 14px}.cities li,.chips li{padding:0;background:none;border:0;border-radius:0}",
  ".cities a,.chips a{display:flex;align-items:center;min-height:44px;background:var(--card);border:1px solid var(--line);color:var(--ink);text-decoration:none;padding:0 16px;border-radius:12px;font-size:15px;font-weight:600}.chips a.on{background:var(--ink);border-color:var(--ink);color:#fff}",
  "li.lien{position:relative}li.lien b a{color:inherit;text-decoration:none}li.lien b a::after{content:\"\";position:absolute;inset:0;border-radius:18px}li.lien:focus-within{border-color:#5B5CF0}li img{display:block;width:calc(100% + 36px);height:auto;aspect-ratio:480/252;object-fit:cover;margin:-16px -18px 14px;border-radius:17px 17px 0 0;background:var(--bg2)}",
  "h1.ev{font-size:clamp(30px,4.6vw,48px);max-width:26ch;overflow-wrap:anywhere}.fiche{display:grid;gap:28px;margin:22px 0 0}.fiche figure{margin:0}.fiche figure img{display:block;width:100%;height:auto;border-radius:22px;background:var(--bg2)}figcaption,.src{color:var(--muted);font-size:14px}figcaption{margin-top:7px}.infos h2{font-size:19px;letter-spacing:-.02em;margin:16px 0 3px}.infos p{margin:0;overflow-wrap:anywhere}.infos .cta{margin-top:22px}.infos .src{margin-top:10px}ul.plain{display:block}ul.plain li{background:none;border:0;padding:0}ul.agenda li{padding:9px 0}ul.agenda small{display:block;margin-top:2px}",
  "@media (min-width:860px){.fiche:has(figure){grid-template-columns:1.35fr 1fr}}",
  "#wz-mail{scroll-margin-top:84px}.email-peu{margin:10px 4px 0;color:var(--muted);font-size:15px;line-height:1.5}" +
  ".wz-sh{display:inline-flex;align-items:center;justify-content:center;min-height:54px;padding:10px 22px;margin:10px 9px 6px 0;border:1px solid var(--line);border-radius:15px;background:#fff;color:var(--ink);font:700 16px/1.3 'Inter',system-ui,sans-serif;cursor:pointer}.cta:has(+.wz-sh){margin-right:9px}.wz-sh:focus-visible{outline:3px solid #5B5CF0;outline-offset:2px}@media (max-width:480px){.wz-sh{width:100%;margin-right:0}}",
  "footer{color:var(--muted);font-size:14.5px;margin-top:64px;padding-top:22px;border-top:1px solid var(--line)}footer a{color:var(--muted)}",
  "@media (max-width:700px){.chips{flex-wrap:nowrap;overflow-x:auto;margin:0 -20px 14px;padding:2px 20px;scrollbar-width:none}.chips li{flex:none}.chips::-webkit-scrollbar{display:none}}",
  "@media (hover:hover){.cities a:hover,.chips a:not(.on):hover{border-color:var(--muted)}.cta:hover{filter:brightness(1.04)}}",
  "@media (prefers-reduced-motion:no-preference){.cta,.cities a,.chips a{transition:transform .15s,border-color .15s}.cta:active,.cities a:active,.chips a:active{transform:scale(.97)}}"
].join("\n");

// fil d'Ariane pour Google : Accueil › Sorties › Ville (› Rubrique), le même que celui affiché en haut de la page
function ldFil(ld, name, slug, rubrique, can) {
  const l = [["Accueil", SITE + "/"], ["Sorties", SITE + "/" + OUT + "/"], [name, SITE + "/" + OUT + "/" + slug + "/"]].concat(rubrique ? [[rubrique, can]] : []);
  const { "@context": _ctx, ...liste } = ld;
  return { "@context": "https://schema.org", "@graph": [{ "@type": "BreadcrumbList", itemListElement: l.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x[0], item: x[1] })) }, liste] };
}

// photo : voir photo-partage.js ; elle sert au partage, et son auteur est nommé en bas de la page
function shell({ title, desc, canonical, body, ld, image, photo }) {
  if (photo) image = photo.image;
  // le logo ramène à l'appli dans la même ville que la page (avant : toujours la dernière ville visitée)
  const accueil = (/href="(\/\?ville=[^"&]+)/.exec(body) || [])[1];
  // pas de « ? » ou de « : » seul en début de ligne dans les titres
  body = body.replace(/<h([12])>[^<]*<\/h\1>/g, (h) => h.replace(/ ([?!:;»])/g, "\u00a0$1"));
  // scripts chargés seulement sur les pages qui ont le bouton de partage ou la place du formulaire
  const js = [["wz-sh\"", "sorties-partage"], ["id=\"wz-mail\"", "inscription-ville"], ["class=\"day\"", "jour-exact"]].filter((x) => body.includes(x[0])).map((x) => "<script defer src=\"/" + x[1] + ".js\"></script>\n").join("");
  return "<!doctype html>\n<html lang=\"fr\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n" +
    "<title>" + esc(title) + "</title>\n<meta name=\"description\" content=\"" + esc(desc) + "\">\n<link rel=\"canonical\" href=\"" + esc(canonical) + "\">\n" +
    "<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:title\" content=\"" + esc(title) + "\">\n<meta property=\"og:description\" content=\"" + esc(desc) + "\">\n" +
    "<meta property=\"og:url\" content=\"" + esc(canonical) + "\">\n<meta property=\"og:image\" content=\"" + (/^https:/.test(image || "") ? esc(image) : SITE + "/" + (image || "partage/whazup.jpg")) + "\">\n" +
    (photo ? "<meta property=\"og:image:width\" content=\"1200\">\n<meta property=\"og:image:height\" content=\"630\">\n<meta name=\"twitter:card\" content=\"summary_large_image\">\n" : "") +
    "<meta name=\"theme-color\" content=\"#ffffff\">\n<link rel=\"icon\" href=\"/favicon.ico\"><link rel=\"apple-touch-icon\" href=\"/logo-192.png\">\n<link rel=\"stylesheet\" href=\"/" + OUT + "/s.css\">\n" +
    (ld ? "<script type=\"application/ld+json\">" + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>\n" : "") +
    "<script defer src=\"https://static.cloudflareinsights.com/beacon.min.js\" data-cf-beacon='{\"token\": \"ad121ae2ee3c49eab1b791fd877d0009\"}'></script>\n" +
    js + "</head>\n<body>\n<header><a href=\"" + (accueil ? accueil + "&amp;page=accueil" : "/") + "\">Wha<span>zup</span></a></header>\n<main>\n" + body +
    "\n<footer>Whazup rassemble les sorties de toute la France. <a href=\"/sorties/\">Toutes les villes</a> · <a href=\"/mentions-legales.html\">Mentions légales</a> · <a href=\"/confidentialite.html\">Confidentialité</a>" + (photo ? "<br>" + photoPartage.credit(photo, esc) : "") + "</footer>\n</main>\n</body>\n</html>\n";
}

const km = (a, b, c, d) => { const t = (x) => x * Math.PI / 180, dl = t(c - a), dn = t(d - b); const x = Math.sin(dl / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(dn / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(x)); };

// page de la sortie si elle existe, sinon sa fiche dans l'application
const hrefOf = (e) => (PAGES.get(e.id) || {}).href || "/?ev=" + encodeURIComponent(e.id || "") + (e.city ? "&v=" + encodeURIComponent(e.city) : "") + "&d=" + e.date;
// prix court et jamais coupé au milieu d'un montant : « Tarif : 49,00 € - 69,00 € » → « 49 € - 69 € »
// « Payant · Tarif plein : 14 € / Tarif réduit : 12 € » → « Tarif plein : 14 € » ; un nombre sans monnaie (« 8 ») n'est pas un prix : rien n'est écrit
const EURO = "(?:€|euros?(?![a-zà-ÿ])|eur(?![a-zà-ÿ])|chf(?![a-zà-ÿ]))";
const prixCourt = (p) => montantCourt(p) || (/^\s*payant/i.test(p) ? "Payant" : "");   // montant illisible mais entrée payante : on le dit
function montantCourt(p) {
  const net = String(p).replace(/\s+/g, " ").replace(/^payant\s*·\s*/i, "").replace(/^[\s\-–•:]+/, "").replace(/^tarifs?\s*:\s*/i, "")
    .replace(/^(de )?\d{1,2} ?h ?(\d\d)? ?([-–à] ?\d{1,2} ?h ?(\d\d)?)?[\s.,:;·-]+/i, "").replace(/(\d)[.,]00(?=\s*(€|euro|-|à|$))/gi, "$1").trim();
  let t = net.replace(/(euros?|€)\.$/i, "$1");
  if (/^\s*payant/i.test(p) && /^gratuit/i.test(t) && !new RegExp(EURO, "i").test(t)) t = "";   // la source dit « payant » : jamais « Gratuit » tout court
  if (!t || /^payant\.?$/i.test(t)) return "";
  if (/\d/.test(t) && new RegExp(EURO, "i").test(t)) {
    if (t.length <= 24) return t;
    let fin = 0; for (const m of t.matchAll(new RegExp("\\d\\s*" + EURO, "gi"))) if (m.index + m[0].length <= 25) fin = m.index + m[0].length;
    if (fin) return t.slice(0, fin);   // coupé juste après un montant
    const premier = t.match(new RegExp("^[^\\d€]{0,32}\\d+(?:[.,]\\d+)?\\s*" + EURO, "i")) || t.match(/^[^\d]{0,20}chf \d+/i);   // « Tarif plein en ligne : 14 € … »
    return premier && !/\bentre \d/i.test(premier[0]) ? premier[0] : "";
  }
  if (/\d/.test(t) && !/^(entr[ée]e |acc[èe]s )?(gratuit|libre)/i.test(t)) { const m = t.match(/^(sur (inscription|r[ée]servation)|(prix|tarif|participation) libre)/i); return m ? m[0] : ""; }
  if (/^tarifs?( plein| r[ée]duit)?\s*(…|\.{3})?$|voir la description/i.test(t)) return "";
  if (t.length <= 24 || t.length <= 36 && /gratuit|libre|inscription|r[ée]servation|chapeau|payant/i.test(t)) return t;
  const m = t.match(/^((entr[ée]e |acc[èe]s |prix |tarif |participation )?(gratuite?|libre)|sur (inscription|r[ée]servation))(?=[ ,.;:(–-])(?! (pour|aux|jusqu|avant|sous|les|le|des|de|[àa]) )/i); return m ? m[0] : "";
}
function itemsHtml(ev, today, max) {
  let html = "", curDay = ""; const vus = new Set();
  for (const e of ev.slice(0, max)) {
    const dbl = e.date + (e.time || "") + hrefOf(e); if (vus.has(dbl)) continue; vus.add(dbl);   // même sortie venue de deux sources
    if (e.date !== curDay) { if (curDay) html += "</ul>\n"; curDay = e.date; html += "<div class=\"day\" data-j=\"" + esc(e.date) + "\">" + esc(dayLabel(e.date, today)) + "</div>\n<ul>\n"; }
    const meta = [MARCHES.mention(e), e.time ? e.time.replace(":", "h") : e.horaires && e.horaires.debut ? "" : "Horaire : voir avec l'organisateur", e.__ou != null ? e.__ou : lieu(e.place).slice(0, 60), e.price && !/voir sur place|non pr/i.test(e.price) ? prixCourt(e.price) : "", e.__n > 1 ? e.__n + " dates jusqu'au " + shortDate(e.__fin).replace(/^1 /, "1er ") : ""].filter(Boolean).join(" · ");
    const pg = PAGES.get(e.id);
    const fin = String(e.dateFin || e.dateEnd || "").slice(0, 10), c = sortiePages.carte({ esc, href: hrefOf(e), photo: pg && pg.photo, tag: e.category || "Sortie", titre: TITRES.clair(e), meta });
    html += /^\d{4}-\d\d-\d\d$/.test(fin) && fin > e.date ? c.replace("<li ", "<li data-f=\"" + fin + "\" ") : c;   // dernier jour : lu par jour-exact.js
  }
  if (curDay) html += "</ul>\n";
  return html;
}
// statut de l'événement pour Google : « annulé » ou « reporté » seulement si le titre le dit, sinon « prévu »
function statusOf(e) {
  const t = String((e && e.title) || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\bannule(e|s|es)?\b|\bcancel(l)?ed\b/.test(t)) return "https://schema.org/EventCancelled";
  if (/\breporte(e|s|es)?\b|\bpostponed\b/.test(t)) return "https://schema.org/EventPostponed";
  return "https://schema.org/EventScheduled";
}
// listes : seulement l'adresse de chaque sortie. Google demande de mettre la balise Event sur la page de la sortie, pas sur une page qui en liste plusieurs.
const ldLinks = (ev) => [...new Set(ev.map((e) => (PAGES.get(e.id) || {}).href).filter(Boolean))].slice(0, MAX_LD).map((h, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + h }));
function ldList(name, ev, label) {
  return {
    "@context": "https://schema.org", "@type": "ItemList", name: / à$/.test(label) ? label.slice(0, -1) + A.a(name) : label + " " + name,
    itemListElement: ldLinks(ev)
  };
}
// --- Lot B : outils de la nouvelle page principale (villes de PILOT) ---
const CAT_PLURAL = { "Soirée": "soirées", "Spectacles": "spectacles", "Musique": "concerts", "Expo": "expositions", "Exposition": "expositions", "Sport": "événements sportifs", "Famille": "sorties en famille", "Marché": "marchés", "Brocante": "brocantes", "Festival": "festivals", "Cinéma": "séances de cinéma", "Visite guidée": "visites guidées", "Littérature": "rencontres littéraires" };
const longDate = (iso) => { const d = new Date(iso + "T12:00:00Z"); return DAYS_FR[d.getUTCDay()] + " " + (d.getUTCDate() === 1 ? "1er" : d.getUTCDate()) + " " + MONTHS_FR[d.getUTCMonth()]; };
// rubriques les plus présentes dans la liste, jamais une rubrique absente : « expositions, concerts et marchés »
const rubriques = (l, n) => { const m = new Map(); for (const e of l) { const c = e.category; if (!c || c === "Divers") continue; const x = CAT_PLURAL[c] || String(c).toLowerCase(); m.set(x, (m.get(x) || 0) + 1); } return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n || 3).map((x) => x[0]); };
// pour le titre Google : toujours dans le même ordre, pour qu'il ne change pas chaque nuit, et seulement des rubriques bien présentes (3 sorties au moins, ou 1 dans une petite liste)
const ORDRE_TITRE = [["Musique", "concerts"], ["Expo", "expos"], ["Spectacles", "spectacles"], ["Soirée", "soirées"], ["Marché", "marchés"], ["Famille", "famille"], ["Sport", "sport"], ["Brocante", "brocantes"]];
const enTitre = (ev) => { const min = ev.length >= 30 ? 3 : 1; return ORDRE_TITRE.filter(([c]) => ev.filter((e) => e.category === c).length >= min).slice(0, 3).map((x) => x[1]).join(", ").replace(/^./, (c) => c.toUpperCase()); };
const pluriel = (n, un, des) => n + " " + (n > 1 ? des : un);
const nFr = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
const isUrl = (u) => /^https?:\/\/\S+$/i.test(String(u || ""));
const venueOf = (e) => lieu(e.place);
const daySpan = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 864e5);
// fin de l'événement, seulement quand elle est sûre : heure de fin du jour même, ou date de fin d'un événement non récurrent
function endDateOf(e) {
  const h = e.horaires && e.horaires.fin, t = e.time || (e.horaires && e.horaires.debut);
  if (h && /^\d{2}:\d{2}$/.test(h) && t && h > t) return e.date + "T" + h;
  if (!e.jours && !e.periodes && /^\d{4}-\d{2}-\d{2}$/.test(e.dateEnd || "") && e.dateEnd >= e.date && daySpan(e.date, e.dateEnd) <= 31) return e.dateEnd;
  return "";
}
// prix : seulement s'il se lit sans ambiguïté (gratuit, un montant, « dès X », « de X à Y »)
function offerOf(e) {
  const p = String(e.price || "").trim(), url = isUrl(e.link) ? { url: e.link } : {};
  const num = (x) => x.replace(",", ".").replace(/\.0+$/, "");
  if (/^(gratuit(?! sous)|entr[ée]e libre|acc[èe]s libre)/i.test(p)) return { "@type": "Offer", price: "0", priceCurrency: "EUR", ...url };
  let m = p.match(/^(?:payant\s*·\s*)?(?:d[èe]s|[àa] partir de)\s*(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)/i);
  if (m) return { "@type": "AggregateOffer", lowPrice: num(m[1]), priceCurrency: "EUR", ...url };
  // fourchette écrite en toutes lettres : « De 20 à 35 € », « Tarif : 20 € - 35 € », « 20 € à 35 € » → lowPrice et highPrice
  // (highPrice n'est mis que si un prix maximum est écrit ; « Dès 20 € » n'en a pas, on n'invente rien)
  m = p.match(/^(?:payant\s*·\s*)?(?:tarifs?\s*:?\s*)?(?:de\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)?\s*(?:à|-|–)\s*(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)\.?$/i);
  if (m && /€|euro/i.test(p) && Number(num(m[1])) > 0 && Number(num(m[2])) > Number(num(m[1]))) return { "@type": "AggregateOffer", lowPrice: num(m[1]), highPrice: num(m[2]), priceCurrency: "EUR", ...url };
  m = p.match(/^(?:payant\s*·\s*)?(?:tarifs?\s*:?\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)\.?$/i);
  if (m) return { "@type": "Offer", price: num(m[1]), priceCurrency: "EUR", ...url };
  return null;
}
// sélection répartie sur les jours : d'abord quelques sorties par jour (les mieux notées), puis on complète par note.
// Une seule sortie par titre (titleKey) et par lieu au premier tour ; au plus maxMkt marchés ordinaires ; usedTitles : titres déjà pris ailleurs sur la page.
function pickSpread(list, max, score, { maxMkt = Infinity, usedTitles = [] } = {}) {
  const vk = (e) => nameKey(venueOf(e)).replace(/^(le|la|les|l) /, "");
  const sc = list.map((e) => ({ e, s: score(e) })).sort((a, b) => b.s - a.s || (a.e.date + (a.e.time || "99:99")).localeCompare(b.e.date + (b.e.time || "99:99")) || String(a.e.title).localeCompare(String(b.e.title)));
  const dates = [...new Set(list.map((e) => e.date))].sort();
  const quota = dates.length ? Math.max(1, Math.floor(max / dates.length)) : 0;
  const out = [], usedT = new Set(usedTitles), usedV = new Map();
  let nMkt = 0;
  const add = (x) => { out.push(x.e); usedT.add(titleKey(x.e.title)); if (isPlainMarket(x.e)) nMkt++; const v = vk(x.e); if (v) usedV.set(v, (usedV.get(v) || 0) + 1); };
  const ok = (x, vmax) => !out.includes(x.e) && !usedT.has(titleKey(x.e.title)) && !(isPlainMarket(x.e) && nMkt >= maxMkt) && (!vk(x.e) || (usedV.get(vk(x.e)) || 0) < vmax);
  for (const d of dates) { let n = 0; for (const x of sc) { if (n >= quota || out.length >= max) break; if (x.e.date === d && ok(x, 1)) { add(x); n++; } } }
  // on complète jour après jour (une sortie par jour et par tour), pour ne pas tout concentrer sur un seul jour
  for (const vmax of [1, 2]) for (let progress = true; progress && out.length < max;) {
    progress = false;
    for (const d of dates) { if (out.length >= max) break; const x = sc.find((y) => y.e.date === d && ok(y, vmax)); if (x) { add(x); progress = true; } }
  }
  return sortEv(out);
}
const joinFr = (a) => a.join(", ").replace(/, ([^,]*)$/, " et $1");
const cleTri = (e) => e.date + (e.__jourInconnu ? "1" : "0") + (e.time || "99:99");   // MARCHÉS : jour à vérifier = en fin de journée
const sortEv = (l) => l.sort((a, b) => cleTri(a).localeCompare(cleTri(b)));
// WEEK-END : en haut de la page « ce week-end », jusqu'à 4 sorties d'ambiances différentes (concert, spectacle, famille, soirée…), au lieu de 5 marchés.
// Choix de l'email du jeudi : heure connue, à 20 km au plus, un seul événement par lieu. Moins de 3 sorties sûres : rien.
const heureFr = (h) => +h.slice(0, 2) + " h" + (h.slice(3) === "00" ? "" : " " + h.slice(3));
function ideesWeekend(sub, centre, today, wkB) {
  if (!centre) return [];
  const sam = addDays(wkB, -1);
  const l = choisir(sub.filter((e) => !MARCHES.mention(e) && !skipReason(e)), { nom: "", lat: centre[0], lng: centre[1] }, [today > sam ? today : sam, wkB]);
  return l.length >= 3 ? l : [];
}
// VILLES : en haut de la page principale, jusqu'à 4 belles sorties à venir d'ambiances différentes, au lieu du marché de gros ou de ce qui est déjà fini.
// Ce soir (18 h ou plus tard), puis les six jours suivants : la page est faite le matin, une sortie de midi serait vite passée.
const heureDite = (e) => e.time && e.time !== "00:00";
function ideesSemaine(ev, centre, today) {
  if (!centre) return [];
  const bons = ev.filter((e) => !MARCHES.mention(e) && !skipReason(e) && !isPlainMarket(e) && !(e.date === today && (e.time || "") < "18:00"));
  const jours = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(today, n)), ville = { nom: "", lat: centre[0], lng: centre[1] };
  let l = choisir(bons, ville, jours);
  // petites villes : les offices de tourisme n'écrivent souvent pas l'heure. Une sortie d'un seul jour compte alors aussi, avec « heure à vérifier » écrit dessous.
  if (l.length < 3) l = choisir(bons.map((e) => (e.date > today && !heureDite(e) && !(String(e.dateFin || e.dateEnd || "") > e.date) ? Object.assign({}, e, { time: "12:00", __sansHeure: true }) : e)), ville, jours);
  return l.length >= 3 ? l.sort((a, b) => (a.e.date + a.e.time).localeCompare(b.e.date + b.e.time)) : [];
}
function ideesHtml(l, titre) {
  return "<h2>" + (titre || "Nos idées pour ce week-end") + "</h2>\n<ul>\n" + l.map(({ ambiance, e }) => {
    const pg = PAGES.get(e.id), j = longDate(e.date);
    return sortiePages.carte({ esc, href: hrefOf(e), photo: pg && pg.photo, tag: ambiance, titre: TITRES.clair(e), meta: [j.charAt(0).toUpperCase() + j.slice(1) + ", " + (e.__sansHeure ? "heure à vérifier" : heureFr(e.time)), lieu(e.place).slice(0, 60), e.price && !/voir sur place|non pr/i.test(e.price) ? prixCourt(e.price) : ""].filter(Boolean).join(" · ") });
  }).join("") + "</ul>\n";
}
// au-delà de 2 marchés ordinaires dans une journée, les suivants passent après les autres sorties du même jour
function marchesApres(l) {
  const out = []; let j = "", apres = [], n = 0;
  for (const e of l) { if (e.date !== j) { out.push(...apres); apres = []; n = 0; j = e.date; } if (isPlainMarket(e) && ++n > MAX_MKT_SEL) apres.push(e); else out.push(e); }
  return out.concat(apres);
}
const prep = (s) => (/^[AEIOUYÉÈÊH]/i.test(s) && !/^(Hy|Hu)/i.test(s) ? "à " : "à ") + s; // « à » partout (Le Havre → à Le Havre reste lisible)

function readPlaces(key, name) {
  let l = [];
  try { l = JSON.parse(fs.readFileSync(path.join("data", "places", key + ".json"), "utf8")); } catch (e) { l = []; }
  if (!Array.isArray(l)) l = [];
  const nk = nameKey(name);
  const seen = new Set();
  const dt = l.filter((p) => p && p.title && (p.description || "").length > 60 && !seen.has(nameKey(p.title)) && seen.add(nameKey(p.title)))
    .map((p) => ({ p, s: (nameKey(p.place || "").includes(nk) ? 1000 : 0) + Math.min(String(p.description).length, 400) + (p.thumb ? 150 : 0) + (/mus[ée]e|ch[âa]teau|cath[ée]drale|basilique|abbaye|jardin|parc |palais|tour |monument|forteresse|citadelle|fort |grotte|panorama|remparts|op[ée]ra|[ée]glise|chapelle|hôtel de ville|vieux|historique|patrimoine/i.test(p.title) ? 400 : 0) - (/biblioth[èe]que|m[ée]diath[èe]que|archives|cours |atelier|stage|boutique|restaurant|location|vente|h[ôo]tel(?! de ville)|gîte|camping|salle des f/i.test(p.title) ? 900 : 0) }))
    .sort((a, b) => b.s - a.s).map((x) => x.p);
  // lieux les plus célèbres (Wikidata, mis à jour chaque mois) ; les textes détaillés de DATAtourisme les complètent
  let wd = [];
  try { wd = JSON.parse(fs.readFileSync(path.join("data", "wikidata", key + ".json"), "utf8")); } catch (e) { wd = []; }
  if (Array.isArray(wd) && wd.length >= MIN_PLACES) {
    const cap = (t) => { t = String(t || "").trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? "" : ".") : ""; };
    const used = new Set();
    const out = wd.slice(0, MAX_PLACES).map((w) => {
      const b = nameKey(w.title);
      const m = b.length >= 6 ? dt.find((p) => { const a = nameKey(p.title); return a === b || a.includes(b) || b.includes(a); }) : null;
      if (m) used.add(m);
      return { title: w.title.charAt(0).toUpperCase() + w.title.slice(1), place: name, description: m ? m.description : cap(w.description), wd: true };
    });
    out.wikidata = true;
    return out;
  }
  return dt.slice(0, MAX_PLACES);
}
const clip = (t, n) => { t = String(t).replace(/\s+/g, " ").trim(); if (t.length <= n) return t; t = t.slice(0, n); return t.replace(/\s+\S*$/, "") + "…"; };
function placesHtml(pl, max) {
  return "<ul>\n" + pl.slice(0, max).map((p) => "<li><span class=\"tag\">À voir</span><b>" + esc(String(p.title).slice(0, 100)) + "</b><small>" + esc(String(p.place || "").split(",").slice(-1)[0].trim().slice(0, 50)) + "</small><br><small>" + esc(clip(p.description, 170)) + "</small></li>").join("\n") + "\n</ul>\n";
}

// --- Localisation d'un événement (pages pilotes) : dans la ville elle-même, dans une commune identifiée ({ c }), ou inconnue (null).
// Règle unique, valable pour toutes les villes du pilote :
//  - le code postal ne sert qu'à donner le département ; la commune est lue dans l'adresse (le nom après/avant le code postal)
//    et doit exister dans la liste officielle des communes (communes.json) de ce département ;
//  - sans code postal (ou si rien n'est lisible autour) : nom de commune exact (une seule commune de ce nom, ou la plus proche à moins de 8 km), ou « Ville 8e arrondissement » ;
//  - un nom suivi d'un complément (« Bordeaux-Caudéran », « Marseille 8e Arrondissement », « Paris 05 ») est ramené à la commune,
//    seulement quand le département est connu.
//  Marseille (arrondissements 13001–13016), Paris (75001–75020) : les arrondissements ne sont pas des communes, ils sont ramenés à la ville.
function findCommune(byName, nm, dept, e) {
  let w = nameKey(nm).split(" ").filter(Boolean);
  if (w.length > 1 && /^(le|la|les|l)$/.test(w[0]) && !byName.has(w.join(" "))) w = w.slice(1);   // communes.json écrit « Ciotat » pour La Ciotat, « Bouscat » pour Le Bouscat
  for (let n = w.length; n >= (dept ? 1 : w.length) && n >= 1; n--) {
    let cs = byName.get(w.slice(0, n).join(" ")); if (!cs) continue;
    if (dept) cs = cs.filter((c) => c[1] === dept);
    if (!cs.length) continue;
    let best = null, bd = 1e9;
    for (const c of cs) { const d = (e.lat && e.lng) ? km(e.lat, e.lng, c[2], c[3]) : (cs.length === 1 ? 0 : 1e9); if (d < bd) { bd = d; best = c; } }
    if (best && (dept || bd <= 8)) return best;
  }
  return null;
}
function locate(byName, e, cityName) {
  const place = String(e.place || ""), cityK = nameKey(cityName);
  const segs = place.split(",").map((x) => x.trim()).filter(Boolean);
  const pcs = place.match(/\b\d{5}\b/g);
  if (pcs) {
    const pc = pcs[pcs.length - 1], dept = pc.slice(0, 2);
    const i = segs.findIndex((x) => x.includes(pc));
    const seg = segs[i], after = seg.slice(seg.indexOf(pc) + 5).trim();
    for (const nm of [after, seg.slice(0, seg.indexOf(pc)).replace(/^.*\d+\s+/, "").trim(), segs[i - 1] || ""]) {
      if (!nm) continue;
      const c = findCommune(byName, nm, dept, e); if (c) return nameKey(c[0]) === cityK ? { inCity: true } : { c };
    }
    // code postal sans commune lisible à côté (« Église de l'Estaque 13016 …, Marseille 15e Arrondissement ») : on lit la fin de l'adresse
  }
  for (const sg of segs.slice().reverse().slice(0, 2)) {
    const nm = sg.replace(/\bcedex\b.*$/i, "").trim(), k = nameKey(nm);
    if (k === cityK || new RegExp("^" + cityK + " \\d+(e|er|eme)?( arrondissement)?$").test(k)) return { inCity: true };
    const c = findCommune(byName, nm, "", e); if (c) return nameKey(c[0]) === cityK ? { inCity: true } : { c };
  }
  return null;
}
// SURPRISE : une seule ligne après la liste d'une ville du site ; elle ouvre l'enveloppe de cette ville dans l'appli (?page=surprise). Aucune idée n'est promise.
const surprise = (key, name) => "<p class=\"lead\">Tu hésites ? <a href=\"/?ville=" + encodeURIComponent(key) + "&amp;page=surprise\">Surprends-moi " + esc(A.a(name)) + "</a></p>\n";
// sortie retirée des listes d'une page pilote : emploi, don du sang, caractère cassé (�) dans le titre
function skipReason(e) {
  const t = String(e.title || "");
  if (/\uFFFD/.test(t)) return "caractère cassé";
  if (JOB_RE.test(t)) return "emploi";
  if (BLOOD_RE.test(t)) return "don du sang";
  return "";
}
const isPlainMarket = (e) => (e.category === "Marché" || e.category === "Brocante") && !MKT_RE.test(String(e.title || ""));
// titre ramené à l'essentiel pour repérer les doublons : « Marché de Noël – Treillières » ≈ « MARCHÉ DE NOËL » ; « Concert X (complet) » ≈ « Concert X »
const titleKey = (t) => nameKey(String(t || "").replace(/\s*[(\[][^)\]]*[)\]]\s*/g, " ").replace(/\s+[—–|]\s+.*$/, ""));

async function main() {
  const cities = readCities();
  const today = parisToday(), last = addDays(today, DAYS);
  const [wkA, wkB] = weekendRange(today);
  const avant = require("./pages-finies.js").lire(path.join(OUT, "evenement"));   // pages de la nuit dernière, relues avant d'être effacées
  const connus = STABLES.lire(OUT);   // adresses déjà en ligne
  const agendaAvant = AGENDA.anciennes(OUT);   // pages d'agenda déjà servies : aucune adresse perdue
  // pages ciblées que Google peut lire aujourd'hui (pas un simple renvoi) : relevées avant que sorties/ soit refait
  const lisibles = new Set(connus.sous.filter((r) => { try { return !/name="robots" content="noindex/.test(fs.readFileSync(path.join(OUT, r, "index.html"), "utf8").slice(0, 3000)); } catch (e) { return false; } }));
  const enLigne = (ville, page) => !/^(noel|halloween|carnaval|saint-valentin|nuits-de-la-lecture|vacances-d-hiver)$/.test(page) && lisibles.has(ville + "/" + page);   // les fêtes ont leur propre règle (pages-saison.js)
  const sallesAvant = SALLES.lire(OUT);   // SALLES : adresses déjà données
  const memoireNA = nouvelAn.lireMemoire(OUT);   // soirées du dernier 31 décembre, pour les pages d'attente
  const memoireSaison = SAISON.lire(OUT);   // SAISON : titres des dernières pages Noël et Halloween
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  nouvelAn.ecrireMemoire(OUT, memoireNA);
  fs.writeFileSync(path.join(OUT, "s.css"), CSS + "\n");

  // 1. lecture de tous les fichiers de villes
  const noelOuvert = {};   // SAISON : sorties de Noël déjà commencées et encore ouvertes, à leur prochain jour d'ouverture
  const hubs = {}, hubsLong = {}, hubsLoin = {}, loin = addDays(today, JOURS_LOIN); const all = new Map(); // all : événements dédoublonnés, avec la ville source
  const COORDS = readCityCoords(), saisiesLoin = [];
  for (const key of Object.keys(cities)) {
    let list = [];
    try { list = JSON.parse(fs.readFileSync(path.join("data", "events", key + ".json"), "utf8")); } catch (e) { list = null; }
    list = SAISIES.ajouter(key, list, today);   // SAISIES : sorties saisies à la main, comme sur le site
    if (!Array.isArray(list)) continue;
    // à plus de 50 km de la ville (Calvi pour Bastia), la limite des robots : pas dans la liste de la ville, seulement sur la page de sa commune
    const centre = COORDS[key], hors = (e) => e && e.saisie && centre && km(centre[0], centre[1], e.lat, e.lng) > 50;
    for (const e of list.filter(hors)) if (e.date <= last) saisiesLoin.push({ e, src: key });
    list = list.filter((e) => !hors(e));
    list = list.filter((e) => !(e && /openagenda\.com\/randodate\//i.test(e.link || "")));   // annonces en série masquées, comme sur le site
    list = MARCHES.corriger(list, today);   // MARCHÉS
    const ev = sortEv(list.filter((e) => e && e.title && e.date && e.date >= today && e.date <= last));
    hubs[key] = ev;
    const lend = [NOEL_SEASON ? NOEL_END : SAISON.finSuite("noel", today), NA_SEASON ? NA_END : "", ...SAISON.hiver(today).map((x) => x.long)].sort().pop();
    hubsLong[key] = lend ? sortEv(list.filter((e) => e && e.title && e.date && e.date >= today && e.date <= lend)) : [];
    noelOuvert[key] = !lend ? [] : list.filter((e) => e && e.title && e.date && e.date < today && estNoel(e)).map((e) => { const d = nextOpening(e, today); return d && d >= today ? Object.assign({}, e, { date: d }) : null; }).filter(Boolean);
    hubsLoin[key] = sortEv(list.filter((e) => e && e.title && e.date && e.date >= today && e.date <= loin && !e.isPlace));
    for (const e of ev) { const id = e.id || (e.title + "|" + e.date + "|" + e.place); if (!all.has(id)) all.set(id, { e, src: key }); }
  }

  // 1 bis. sorties loin de nos villes (Royan, Montluçon, Chamonix… : data/events-loin/, voir tourisme-loin.js) : elles servent SEULEMENT aux pages de communes.
  // Une activité annoncée toute l'année sans jour précis (dentelle, bistrot mémoire) n'est pas comptée ; un marché, si.
  // Pour annuler : remplacer « lointaines » par [] dans la boucle des communes.
  const lointaines = saisiesLoin;
  for (const key of Object.keys(cities)) {
    let l = []; try { l = JSON.parse(fs.readFileSync(path.join("data", "events-loin", key + ".json"), "utf8")); } catch (e) { continue; }
    if (!Array.isArray(l)) continue;
    const duree = (e) => (Date.parse(e.dateFin || e.dateEnd || e.date) - Date.parse(e.dateDebut || e.date)) / 864e5;
    for (const e of MARCHES.corriger(l.filter((e) => e && e.title && !/openagenda\.com\/randodate\//i.test(e.link || "")), today))
      if (e.date >= today && e.date <= last && e.id && !all.has(e.id) && (e.category === "Marché" || !(duree(e) >= 300))) lointaines.push({ e, src: key });
  }

  // 2. communes (hors villes déjà couvertes) : adresse de l'événement validée par la liste officielle des communes
  const hubNames = new Set(Object.values(cities).map(nameKey));
  let communes = {};
  try { communes = JSON.parse(fs.readFileSync("communes.json", "utf8")); } catch (e) { communes = []; }
  const byName = new Map();
  for (const c of communes) { const k = nameKey(c[0]); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(c); }
  const com = new Map();
  for (const { e, src } of [...all.values(), ...lointaines]) {
    const segs = String(e.place || "").split(",").map((s) => s.trim()).filter(Boolean);
    let hit = null;
    for (const s of segs.slice().reverse().slice(0, 2)) {
      const nm = s.replace(/^\d{5}\s*/, "").replace(/\s*\d{5}$/, "").replace(/\bcedex\b.*$/i, "").trim();
      const k = nameKey(nm);
      if (!k || hubNames.has(k)) continue;
      const cs = byName.get(k); if (!cs) continue;
      let best = null, bd = 1e9;
      for (const c of cs) { const d = (e.lat && e.lng) ? km(e.lat, e.lng, c[2], c[3]) : (cs.length === 1 ? 0 : 1e9); if (d < bd) { bd = d; best = c; } }
      if (best && bd <= 8) { hit = best; break; }
    }
    if (!hit) continue;
    const ck = hit[0] + "|" + hit[1];
    if (!com.has(ck)) com.set(ck, { name: hit[0], dept: hit[1], ev: [], src: {} });
    const o = com.get(ck); o.ev.push(e); o.src[src] = (o.src[src] || 0) + 1;
  }

  // 3. liste des entités qui auront des pages
  const ents = [];
  // chaque ville du site a une adresse : 9 n'en avaient aucune (Ajaccio, Fort-de-France, Saint-Tropez…). Trop peu de sorties : page légère, non proposée à Google (pages-stables.js)
  const avecPage = new Set(Object.values(connus.villes).map((v) => v[1])), sansPage = new Set(Object.keys(cities).filter((k) => !avecPage.has(k)));
  for (const k of sansPage) { const s = slugify(cities[k]); if (s && !connus.villes[s]) connus.villes[s] = [cities[k], k]; }
  const usedSlugs = new Set(["nouvel-an"]);   // sorties/nouvel-an/ : page d'index du Nouvel An
  const take = (base, dept) => { let s = slugify(base); if (!s) return null; if (usedSlugs.has(s) || STABLES.prisePar(connus.villes, s, dept)) s = s + "-" + (dept || "x"); if (usedSlugs.has(s)) return null; usedSlugs.add(s); return s; };
  for (const key of Object.keys(hubs)) {
    if (hubs[key].length < STABLES.minimum(connus.villes, slugify(cities[key]), key, sansPage.has(key) ? MIN_PREMIERE : MIN_EVENTS)) continue;
    const slug = take(cities[key], key); if (!slug) continue;
    ents.push({ kind: "ville", slug, name: cities[key], key, ev: hubs[key], evLong: hubsLong[key] || [], evLoin: hubsLoin[key] || [] });
  }
  for (const o of [...com.values()].sort((a, b) => b.ev.length - a.ev.length)) {
    if (o.ev.length < STABLES.minimum(connus.villes, slugify(o.name), o.dept, petite(o.ev) ? MIN_PETITE : variee(o.ev) ? MIN_VARIEE : MIN_COMMUNE)) continue;
    const key = Object.entries(o.src).sort((a, b) => b[1] - a[1])[0][0];
    const slug = take(o.name, o.dept); if (!slug) continue;
    ents.push({ kind: "commune", slug, name: o.name, dept: o.dept, key, loin: o.ev.filter((e) => e.loin).length * 2 > o.ev.length, ev: sortEv(o.ev) });
  }

  // pages « Nouvel An » : toutes les villes ayant au moins 1 soirée le 31 (même calcul que le bandeau), même sans page principale
  const naWrite = (rel, html) => { const dir = path.join(OUT, rel); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "index.html"), html); };
  const mainSlug = {}; for (const x of ents) if (x.kind === "ville") mainSlug[x.key] = x.slug;
  // EMAIL : formulaire du jeudi et, dans les villes peu fournies, une phrase et la ville proche mieux servie
  try { console.log("email du jeudi : villes prévenues à l'inscription", await villesEmail.preparer(today)); } catch (e) { console.log("email du jeudi : villes peu fournies non calculées :", e.message); }
  const inscrire = (k, nom) => sortiePages.inscription(k, nom, esc) + villesEmail.mot(k, nom, esc, (x) => (mainSlug[x] ? "/" + OUT + "/" + mainSlug[x] + "/#wz-mail" : ""));
  const naAdresses = {}, naAdresse = (k) => naAdresses[k] || mainSlug[k], naSlugOf = (k) => { if (mainSlug[k]) return mainSlug[k]; let s = slugify(cities[k]); if (!s) return null; if (usedSlugs.has(s)) s = s + "-" + k; if (usedSlugs.has(s)) return null; usedSlugs.add(s); return (naAdresses[k] = s); };
  const slugByName = new Map(ents.map((x) => [nameKey(x.name), x.slug]));
  // « Villes proches » : uniquement des villes qui ont bien une page principale (toutes les entrées de ents en ont une)
  const coords = readCityCoords();
  VACANCES.preparer({ cities, coords, communes, km, nameKey });   // zone scolaire de chaque ville
  const villes = ents.filter((x) => x.kind === "ville" && coords[x.key]);
  const agendaHtml = (E) => ((PAGES.agenda || []).includes(SITE + "/" + OUT + "/agenda/" + E.slug + "/") ? "<a class=\"cta\" href=\"/" + OUT + "/agenda/" + E.slug + "/\">L’agenda complet " + esc(A.de(E.name)) + ", mois par mois</a>\n" : "");
  const nearbyHtml = (E) => {
    const c = coords[E.key]; if (!c) return "";
    const near = villes.filter((x) => x !== E).map((x) => ({ x, d: km(c[0], c[1], coords[x.key][0], coords[x.key][1]) }))
      .sort((a, b) => a.d - b.d || a.x.name.localeCompare(b.x.name, "fr"))
      .filter((y, i) => y.d <= NEAR_TOP && (i < NEAR_MIN || (i < NEAR_MAX && y.d <= NEAR_KM)));
    if (near.length < NEAR_MIN) return agendaHtml(E);
    return agendaHtml(E) + "<h2>Villes proches</h2>\n<ul class=\"cities\">\n" + near.map(({ x }) => "<li><a href=\"/" + OUT + "/" + x.slug + "/\">" + esc(x.name) + "</a></li>").join("\n") + "\n</ul>\n" + voisines.communesAutour(E);
  };
  // COMMUNES : sorties proches et pages voisines au bas des pages de communes (communes-voisines.js)
  const voisines = VOISINES.creer({ ents, coords, byName, sorties: [...all.values(), ...lointaines], outils: { km, nameKey, titleKey, venueOf, locate, pickSpread, itemsHtml, esc, isUrl, skipReason, incertaine: (e) => e.__jourInconnu || MARCHES.mention(e), today, last, OUT } });
  const fetesHtml = (E) => SAISON.liensFetes(memoireSaison, E.slug, { esc, OUT });   // SAISON
  let wdCache = {};
  const famousKeys = (key) => { if (wdCache[key]) return wdCache[key]; let wd = []; try { wd = JSON.parse(fs.readFileSync(path.join("data", "wikidata", key + ".json"), "utf8")); } catch (e) { wd = []; } return (wdCache[key] = (Array.isArray(wd) ? wd : []).map((w) => nameKey(w.title)).filter((k) => k.length >= 6)); };

  // une vraie page par sortie, pour toutes les villes ; en cas de souci, les listes ouvrent les fiches de l'application
  try { PAGES = await sortiePages.build({ communeDe: COMMUNE_FICHE.creer({ byName, nameKey, km, coords, cities }), inscrire, cities, coords, citySlug: mainSlug, today, addDays, longDate, km, slugify, nameKey, titleKey, venueOf, offerOf, statusOf, endDateOf, skipReason, esc, clip, isUrl, shell, SITE, OUT, avant }); }
  catch (e) { console.log("pages de sorties : non faites cette fois (les autres pages continuent) :", e.message); }

  const uneFois = (l) => { const vus = new Set(); return l.filter((e) => { const k = nameKey(e.title) + "|" + nameKey(String(e.place || "").split(",")[0]); if (vus.has(k)) return false; vus.add(k); return true; }); };
  // pages ciblées d'une ville : [{ T, sub, from, to }], et ses lieux « à voir »
  const themesDe = (E) => {
    const { name, key, ev } = E;
    const tp = [];
    const pl = E.kind === "ville" ? readPlaces(key, name) : [];
    for (const T of THEMES) {
      if (T.places) { if (pl.length >= MIN_PLACES) tp.push({ T, sub: pl, from: today, to: last }); continue; }
      let sub, from = today, to = last;
      if (T.weekend) { sub = ev.filter((e) => e.date >= wkA && e.date <= wkB); from = wkA; to = wkB; }
      else if (T.slug === "saint-valentin") {
        const v = E.kind === "ville" ? VALENTIN.trier(E.evLong, { an: today.slice(0, 4), estDe: T.test, doute: (e) => MARCHES.mention(e) || skipReason(e) }) : null;
        if (v) tp.push({ T, sub: v.special.concat(v.idees), from: v.du, to: v.au, V: v }); continue;
      }
      else if (T.long) { if (E.kind !== "ville") continue; sub = uneFois(E.evLong.filter((e) => e.date <= T.long && T.test(e, E))); to = T.long; }   // un marché qui dure 20 jours n'apparaît qu'une fois (à sa première date)
      else if (E.kind === "ville" && LOIN_THEMES.has(T.slug)) { sub = regrouper(E.evLoin.filter(T.test), { titleKey, nameKey, venueOf, ville: name }); to = loin; }
      else sub = ev.filter(T.test);
      // moins de 8 sorties ce week-end : la page reste (ville du site, ou adresse déjà donnée) si les environs la complètent, présentés à part ; 5 suffisent pour une ville du site
      const pres = T.weekend && sub.length >= MIN_THEME_GARDE && sub.length < MIN_WEEKEND && (E.kind === "ville" || connus.sous.includes(E.slug + "/" + T.slug)) ? voisines.autour(E, { du: from, au: to, max: MAX_PRES }) : null;
      if (pres && (sub.length + pres.n >= MIN_WEEKEND || E.kind === "ville" && sub.length >= MIN_THEME)) { tp.push({ T, sub, from, to, pres: pres.html }); continue; }
      if (sub.length < (T.weekend ? MIN_WEEKEND : T.slug === "nouvel-an" ? MIN_NA : enLigne(E.slug, T.slug) ? MIN_THEME_GARDE : MIN_THEME)) continue;
      tp.push({ T, sub, from, to });
    }
    return { tp, pl };
  };
  // pages « Nouvel An » : elles renvoient aussi vers le week-end, les rubriques et l'agenda, seulement si ces pages existent
  const parVille = {}; for (const x of ents) if (x.kind === "ville") parVille[x.key] = x;
  const liens = {}, liensDe = (k) => {
    const E = parVille[k]; if (!E) return null; if (liens[k]) return liens[k];
    const { tp } = themesDe(E), we = tp.find((t) => t.T.weekend);
    return liens[k] = { slug: E.slug, name: E.name, weekend: we ? { n: we.sub.length, du: we.from, au: we.to } : null,
      agenda: (PAGES.agenda || []).includes(SITE + "/" + OUT + "/agenda/" + E.slug + "/"),
      themes: tp.filter((t) => ["concerts", "spectacles", "expos", "gratuit"].includes(t.T.slug)).map((t) => ({ slug: t.T.slug, label: t.T.label })) };
  };
  let NA = { urls: [], pages: {} };
  try { NA = nouvelAn.build({ cities, slugOf: naSlugOf, hasMain: (k) => !!mainSlug[k], coords, shell, write: naWrite, SITE, OUT, today, km, liensDe, memoire: memoireNA,
    pageDe: (e) => (PAGES.get(e.id) || {}).href || "", inscription: (k, nom) => (hubs[k] ? inscrire(k, nom) : "") }); }
  catch (e) { console.log("nouvel-an : pages non faites cette fois (les autres pages continuent) :", e.message); }

  // 4. écriture des pages
  const PHOTOS = photoPartage.lecteur(__dirname);
  const urls = [];
  const write = (rel, html) => { const dir = path.join(OUT, rel); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "index.html"), html); };
  let nMain = 0, nTheme = 0;
  for (const E of ents) {
    const { name, slug, key, ev } = E;
    const cta = E.loin ? "/" : "/?ville=" + encodeURIComponent(key) + "&amp;page=accueil", ici = E.loin ? "Voir ce qui se passe autour de moi sur Whazup" : "Voir les sorties " + A.a(name) + " sur Whazup";   // commune lointaine : l'appli ouvrirait une ville à 60 km
    const com = E.kind === "ville" ? null : (byName.get(nameKey(name)) || []).find((c) => c[1] === E.dept);
    const photo = E.photo = com ? PHOTOS.commune(key, nameKey(name), com[2], com[3]) : E.kind === "ville" ? PHOTOS.ville(key) : null;
    const { tp, pl } = themesDe(E);
    if (E.kind === "ville" && NA.pages[key]) tp.unshift({ T: { slug: "nouvel-an", label: "Nouvel An", external: true } });   // page faite par nouvel-an-pages.js
    const chips = (cur) => {
      const li = ["<li><a" + (cur === "" ? " class=\"on\"" : "") + " href=\"/" + OUT + "/" + slug + "/\">Tout</a></li>"].concat(tp.map((t) => "<li><a" + (cur === t.T.slug ? " class=\"on\"" : "") + " href=\"/" + OUT + "/" + slug + "/" + t.T.slug + "/\">" + esc(t.T.label) + "</a></li>"));
      return li.length > 1 ? "<ul class=\"chips\">\n" + li.join("\n") + "\n</ul>\n" : "";
    };

    const partage = sortiePages.partager("Que faire " + A.a(name) + " ? Regarde les sorties des prochains jours", esc) + "\n";
    // page principale
    if (E.kind === "ville" && PILOT.has(key)) {   // Lot B : nouvelle page (Paris d'abord)
      pilotPage(E, tp, pl, chips, partage);
      urls.push({ u: SITE + "/" + OUT + "/" + slug + "/", p: "0.7" }); nMain++;
    } else {
    const top = rubriques(ev);
    // au plus 2 marchés ordinaires par jour dans la liste : ils commencent tôt et cachaient les concerts et spectacles (ils restent tous dans la page Marchés)
    const I = ideesSemaine(ev, E.kind === "ville" ? coords[key] : com && [com[2], com[3]], today), pris = new Set(I.map((x) => x.e.id));
    const parJour = {}, shown = ev.filter((e) => !pris.has(e.id)).filter((e) => !isPlainMarket(e) || (parJour[e.date] = (parJour[e.date] || 0) + 1) <= MAX_MKT_SEL);
    if (!I.length) shown.sort((a, b) => a.date.localeCompare(b.date) || isPlainMarket(a) - isPlainMarket(b));   // pas de sélection : au moins, pas un marché en premier
    const intro = ev.length + " sorties " + A.a(name) + " et autour dans les " + DAYS + " prochains jours" + (top.length ? ", surtout des " + joinFr(top) : "") + ". Mise à jour chaque jour.";
    let html = "<p class=\"crumb\"><a href=\"/\">Accueil</a> › <a href=\"/" + OUT + "/\">Sorties</a> › " + esc(name) + "</p>\n<h1>Que faire " + esc(A.a(name)) + " cette semaine ?</h1>\n<p class=\"lead\">" + esc(intro) + "</p>\n" + chips("") +
      "<a class=\"cta\" href=\"" + cta + "\">" + esc(ici) + "</a>" + partage + (I.length ? ideesHtml(I, "À ne pas manquer cette semaine") + "<h2>Le programme, jour par jour</h2>\n" : "") + itemsHtml(shown, today, MAX_LISTED);
    const reste = ev.length - I.length - Math.min(shown.length, MAX_LISTED);
    if (reste > 0) html += "<p class=\"lead\">… et " + reste + " autres sorties sur Whazup.</p>\n<a class=\"cta\" href=\"" + cta + "\">" + (E.loin ? "Chercher autour de moi" : "Tout voir") + " sur Whazup</a>\n";
    if (E.kind === "ville") html += surprise(key, name);
    if (pl.length >= MIN_PLACES) html += "<h2>À voir " + esc(A.a(name)) + "</h2>\n" + placesHtml(pl, 5) + "<a class=\"cta\" href=\"/" + OUT + "/" + slug + "/a-voir/\">Tous les lieux à visiter " + esc(A.a(name)) + "</a>\n";
    if (E.kind === "ville") html += inscrire(key, name) + nearbyHtml(E) + fetesHtml(E);
    else html += voisines.autour(E) + voisines.liens(E);
    const canonical = SITE + "/" + OUT + "/" + slug + "/";
    write(slug, shell({
      title: "Que faire " + A.a(name) + " cette semaine ?" + (enTitre(ev) ? " " + enTitre(ev) : "") + " | Whazup",
      desc: "Que faire " + A.a(name) + " cette semaine ? " + nFr(ev.length) + " sorties dans la ville et autour pour les " + DAYS + " prochains jours" + (top.length ? " : " + joinFr(top) : "") + ". Dates, lieux et horaires, mis à jour chaque jour.",
      canonical, photo, body: html, ld: ldFil(ldList(name, I.map((x) => x.e).concat(shown), "Sorties à"), name, slug)
    }));
    urls.push({ u: canonical, p: "0.7" }); nMain++;
    }

    // pages ciblées ; formulaire de l'email du jeudi : seulement pour les villes du site, qui ont une sélection
    const mail = E.kind === "ville" && hubs[key] ? inscrire(key, name) : "";
    for (const { T, sub, from, to, V, pres } of tp) {
      if (T.external) continue;
      if (T.places) {
        const can = SITE + "/" + OUT + "/" + slug + "/a-voir/";
        const body = "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › <a href=\"/" + OUT + "/" + slug + "/\">" + esc(name) + "</a></p>\n<h1>Que visiter " + esc(A.a(name)) + " ? Les lieux à ne pas manquer</h1>\n<p class=\"lead\">" + sub.length + " lieux à voir " + esc(A.a(name)) + " et autour : monuments, musées, patrimoine et sites remarquables.</p>\n" + chips("a-voir") + placesHtml(sub, MAX_PLACES) + (sub.wikidata ? "<p class=\"lead\">Sélection établie à partir de Wikidata (données libres) et de DATAtourisme.</p>\n" : "") +
          "<a class=\"cta\" href=\"" + cta + "\">" + esc(ici) + "</a>\n" + mail;
        const ld = { "@context": "https://schema.org", "@type": "ItemList", name: "À voir " + A.a(name), itemListElement: sub.slice(0, MAX_LD).map((p, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "TouristAttraction", name: String(p.title).slice(0, 100), description: clip(p.description, 200), address: String(p.place || "").slice(0, 160) } })) };
        write(slug + "/a-voir", shell({ title: "Que visiter " + A.a(name) + " ? " + sub.length + " lieux à ne pas manquer | Whazup", desc: "Que voir " + A.a(name) + " : " + sub.slice(0, 3).map((p) => p.title).join(", ") + " et " + (sub.length - 3) + " autres lieux à visiter.", canonical: can, photo, body, ld: ldFil(ld, name, slug, "À voir", can) }));
        urls.push({ u: can, p: "0.6" }); nTheme++;
        continue;
      }
      const n = sub.length;
      const days = new Set(sub.map((e) => e.date)).size;
      const places = [...new Set(sub.map((e) => lieu(e.place)).filter((x) => x && x.length < 50 && !/^\d/.test(x)))].slice(0, 3);
      let h1, title, desc, intro2;
      if (T.weekend) {
        h1 = "Que faire " + A.a(name) + " ce week-end ?";
        title = "Que faire " + A.a(name) + " ce week-end, " + duAu(from, to) + " | Whazup";
        desc = n + " sorties " + A.a(name) + " ce week-end, " + duAu(from, to) + (rubriques(sub).length ? " : " + joinFr(rubriques(sub, 4)) : "") + (pres ? ", et d’autres à moins de 20 km" : "") + ". Dates, lieux et horaires, mis à jour chaque jour.";
        intro2 = n + " sorties " + A.a(name) + " " + duAu(from, to) + (places.length ? ", notamment " + joinFr(places) : "") + (pres ? ", et d’autres à moins de 20 km, plus bas" : "") + ".";
      } else if (T.slug === "soirees") {
        h1 = "Soirées " + A.a(name) + " : clubs, DJ, bars";
        title = "Soirées " + A.a(name) + " ce soir et ce week-end : " + n + " soirées | Whazup";
        desc = n + " soirées " + A.a(name) + " dans les " + DAYS + " prochains jours : clubs, DJ sets, techno, house, rap, afro, bars et afterworks. Mis à jour chaque jour.";
        intro2 = n + " soirées " + A.a(name) + " dans les " + DAYS + " prochains jours, réparties sur " + days + " jour" + (days > 1 ? "s" : "") + (places.length ? ", notamment " + joinFr(places) : "") + ".";
      } else if (T.slug === "noel" || T.slug === "nouvel-an") {
        const yr = NOW_D.getFullYear(), isN = T.slug === "noel";
        const mk = isN ? sub.filter((e) => /march[ée]s? (de )?(no[eë]l|d.hiver)|village (de )?no[eë]l|chalets?/i.test(String(e.title || ""))).length : 0;
        const first = sub[0] && sub[0].date, lastD = sub[sub.length - 1] && sub[sub.length - 1].date;
        const span = first && lastD ? duAu(first, lastD) : "";
        if (isN) {
          h1 = (mk >= 5 ? "Marchés de Noël " : "Noël ") + yr + " " + A.a(name) + " : " + (mk >= 5 ? "marchés, concerts et animations" : "sorties et animations");
          title = (mk >= 5 ? "Marchés de Noël " : "Noël ") + yr + " " + A.a(name) + " : " + n + " sorties et animations | Whazup";
          desc = "Que faire pour Noël " + A.a(name) + " ? " + n + " " + (mk >= 5 ? "marchés de Noël, " : "") + "spectacles, concerts et animations de Noël " + span + ". Dates, horaires et lieux.";
          intro2 = n + " sorties de Noël " + A.a(name) + (span ? " " + span : "") + (mk ? ", dont " + mk + " marché" + (mk > 1 ? "s" : "") + " de Noël" : "") + ".";
        } else {
          const yn = NOW_D.getMonth() === 0 ? yr - 1 : yr;
          h1 = "Nouvel An " + (yn + 1) + " " + A.a(name) + " : réveillons et soirées";
          title = "Nouvel An " + (yn + 1) + " " + A.a(name) + " : " + n + " réveillons et soirées | Whazup";
          desc = "Où fêter le Nouvel An " + A.a(name) + " ? " + n + " réveillons, soirées et sorties de la Saint-Sylvestre. Dates, horaires et lieux.";
          intro2 = n + " réveillons et soirées du Nouvel An " + A.a(name) + ".";
        }
      } else if (T.slug === "saint-valentin") {
        const an = today.slice(0, 4), q = duAu(V.du, V.au), k = V.special.length;
        h1 = "Que faire pour la Saint-Valentin " + an + " " + A.a(name) + " ?";
        title = "Saint-Valentin " + an + " " + A.a(name) + " : " + n + " idées de sortie à deux | Whazup";
        desc = "Que faire pour la Saint-Valentin " + A.a(name) + " ? " + n + " concerts, spectacles et soirées " + A.a(name) + " et autour, " + q + ". Dates, horaires, lieux et prix quand ils sont connus.";
        intro2 = (k ? pluriel(k, "sortie prévue", "sorties prévues") + " spécialement pour la Saint-Valentin " + A.a(name) + " et autour" + (V.idees.length ? ", et " + pluriel(V.idees.length, "autre idée", "autres idées") + " " + q : "")
          : "Aucune sortie annoncée spécialement pour la Saint-Valentin " + A.a(name) + " pour l’instant, à notre connaissance. Voici " + n + " idées pour sortir à deux " + q) + ".";
      } else if (T.slug === "vacances-d-hiver") {
        const v = VACANCES.de(key, today), an = today.slice(0, 4), q = duAu(v.du, v.au), z = v.zone === "Corse" ? "Corse" : "zone " + v.zone;
        h1 = "Vacances d’hiver " + an + " " + A.a(name) + " : que faire avec les enfants ?";
        title = "Vacances d’hiver " + an + " " + A.a(name) + " : " + n + " sorties avec les enfants | Whazup";
        desc = "Vacances de février " + an + " " + A.a(name) + " (" + z + ", " + q + ") : " + n + " sorties pour les enfants ou en famille déjà annoncées. Dates, lieux et horaires quand ils sont connus.";
        intro2 = "Vacances d’hiver, " + z + " : " + q + ", retour en classe le lundi " + shortDate(v.reprise).replace(/^1 /, "1er ") + ". " + n + " sorties pour les enfants ou à faire en famille " + A.a(name) + " et autour sont déjà annoncées. L’âge conseillé est à vérifier auprès de l’organisateur.";
      } else if (T.fete) {
        const F = SAISON.FETES[T.slug], fin1 = sub[sub.length - 1].date, du = shortDate(sub[0].date).replace(/^1 /, "1er "), au = shortDate(fin1).replace(/^1 /, "1er ");
        const quand = sub[0].date === fin1 ? "le " + du : "du " + du + " au " + au;
        h1 = F.nom + " " + today.slice(0, 4) + " " + A.a(name) + " : " + F.quoi;
        title = F.nom + " " + today.slice(0, 4) + " " + A.a(name) + " : " + n + " sorties | Whazup";
        desc = n + " sorties " + F.de + " " + A.a(name) + " et autour, " + quand + ". Dates, lieux et horaires quand ils sont connus. Mis à jour chaque jour.";
        intro2 = n + " sorties " + F.de + " " + A.a(name) + " et autour, " + quand + ".";
      } else if (T.slug === "halloween") {
        const yr = NOW_D.getFullYear();
        h1 = "Halloween " + yr + " " + A.a(name) + " : soirées et sorties";
        title = "Halloween " + yr + " " + A.a(name) + " : " + n + " soirées et sorties | Whazup";
        desc = "Que faire pour Halloween " + A.a(name) + " ? " + n + " soirées, fêtes et sorties Halloween jusqu'au 1er novembre : clubs, bars, animations en famille.";
        intro2 = n + " soirées et sorties Halloween " + A.a(name) + (places.length ? ", notamment " + joinFr(places) : "") + ".";
      } else if (T.slug === "en-famille") {
        h1 = "Que faire avec des enfants " + A.a(name) + " ?";
        title = "Que faire avec des enfants " + A.a(name) + " ? " + n + " sorties en famille | Whazup";
        desc = n + " sorties avec des enfants " + A.a(name) + " et autour dans les " + DAYS + " prochains jours : spectacles jeune public, ateliers, contes, visites. L’âge conseillé est à vérifier auprès de l’organisateur.";
        intro2 = n + " sorties pour les enfants ou à faire en famille " + A.a(name) + " et autour dans les " + DAYS + " prochains jours. L’âge conseillé est à vérifier auprès de l’organisateur.";
      } else if (T.slug === "gratuit") {
        h1 = "Sorties gratuites " + A.a(name);
        title = "Sorties gratuites " + A.a(name) + " : " + n + " idées à venir | Whazup";
        desc = n + " sorties gratuites " + A.a(name) + " dans les " + DAYS + " prochains jours" + (rubriques(sub).length ? " : " + joinFr(rubriques(sub)) : "") + ". Dates, lieux et horaires, mis à jour chaque jour.";
        intro2 = n + " sorties gratuites " + A.a(name) + " dans les " + DAYS + " prochains jours, réparties sur " + days + " jour" + (days > 1 ? "s" : "") + (places.length ? ", notamment " + joinFr(places) : "") + ".";
      } else {
        const L = T.label, long = E.kind === "ville" && LOIN_THEMES.has(T.slug);
        h1 = L + " " + A.a(name);
        title = L + " " + A.a(name) + " : " + n + " à venir | Whazup";
        desc = n + " " + T.one + " " + A.a(name) + " dans les " + DAYS + " prochains jours, avec dates, horaires et lieux. Mis à jour chaque jour.";
        intro2 = n + " " + T.one + " " + A.a(name) + " dans les " + DAYS + " prochains jours, " + (T.slug === "expos" ? "réparties" : "répartis") + " sur " + days + " jour" + (days > 1 ? "s" : "") + (places.length ? ", notamment " + joinFr(places) : "") + ".";
        if (long) {
          const nb = new Map(); for (const e of sub) { const x = lieu(e.place); if (x && x.length < 40 && !/^\d|m[ée]diath|biblioth|\b(rue|place|avenue|boulevard)\b/i.test(x)) nb.set(x, (nb.get(x) || 0) + 1); }
          const places = [...nb.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);   // les salles les plus actives
          const mois = parMois(sub).map((x) => x.titre), my = mois.length > 1 ? mois[0].toLowerCase() + " à " + mois[mois.length - 1].toLowerCase() : mois[0].toLowerCase();
          title = L + " " + A.a(name) + " : " + nFr(n) + " à venir, dates et horaires | Whazup";
          desc = nFr(n) + " " + T.one + " " + A.a(name) + " et autour, de " + my + (places.length ? " : " + joinFr(places) + "…" : "") + " Dates, horaires, lieux et prix quand ils sont connus. Mis à jour chaque jour.";
          intro2 = nFr(n) + " " + T.one + " " + A.a(name) + " et autour d'ici au " + shortDate(to).replace(/^1 /, "1er ") + (places.length ? ", notamment " + joinFr(places) : "") + ". Une sortie qui se joue plusieurs fois est montrée à sa prochaine date.";
        }
      }
      // Noël : les marchés d'abord, puis les autres animations.
      let listing, rest, ordered = sub;
      const mkts = T.slug === "noel" ? sub.filter((e) => MKT_RE.test(String(e.title || ""))) : [];
      if (mkts.length >= 5) {
        const others = sub.filter((e) => !MKT_RE.test(String(e.title || "")));
        const a = Math.min(mkts.length, MAX_MARKETS), b = Math.min(others.length, MAX_OTHERS);
        listing = "<h2>Marchés de Noël " + esc(A.a(name)) + "</h2>\n" + itemsHtml(mkts, today, a) +
          (others.length ? "<h2>Autres animations de Noël</h2>\n" + itemsHtml(others, today, b) : "");
        rest = n - a - b;
        ordered = mkts.concat(others);
      } else if (V) {
        const reste1 = Math.max(0, MAX_THEME_LISTED - V.special.length);
        listing = (V.special.length ? "<h2>Prévues pour la Saint-Valentin</h2>\n" + itemsHtml(V.special, today, MAX_THEME_LISTED) : "") + (V.idees.length ? "<h2>" + (V.special.length ? "Autres idées" : "Idées") + " de sortie à deux, " + esc(duAu(V.du, V.au)) + "</h2>\n" + itemsHtml(V.idees, today, reste1) : "");
        rest = V.idees.length - reste1;
      } else if (E.kind === "ville" && LOIN_THEMES.has(T.slug)) {
        const M = parMois(sub), id = (x) => slugify(x.titre);
        listing = (M.length > 1 ? "<ul class=\"chips\" aria-label=\"Aller au mois\">\n" + M.map((x) => "<li><a href=\"#" + id(x) + "\">" + esc(x.titre.split(" ")[0]) + " (" + nFr(x.l.length + x.reste) + ")</a></li>").join("\n") + "\n</ul>\n" : "") +
          M.map((x) => "<h2 id=\"" + id(x) + "\" style=\"scroll-margin-top:96px\">" + esc(T.label + " en " + x.titre.toLowerCase()) + "</h2>\n" + itemsHtml(x.l, today, x.l.length) + (x.reste ? "<p class=\"lead\">… et " + nFr(x.reste) + " autres en " + esc(x.titre.toLowerCase()) + " sur Whazup.</p>\n" : "")).join("");
        rest = 0;
      } else if (T.weekend) {
        const com1 = E.kind === "ville" ? null : (byName.get(nameKey(name)) || []).find((c) => c[1] === E.dept);
        const I = ideesWeekend(sub, E.kind === "ville" ? coords[key] : com1 && [com1[2], com1[3]], today, wkB), pris = new Set(I.map((x) => x.e.id));
        const suite = marchesApres(sub.filter((e) => !pris.has(e.id)));
        listing = (I.length ? ideesHtml(I) + "<h2>Le programme, jour par jour</h2>\n" : "") + itemsHtml(suite, today, MAX_THEME_LISTED);
        rest = suite.length - MAX_THEME_LISTED;
        if (pres) listing += pres;
        ordered = I.map((x) => x.e).concat(suite);
      } else {
        listing = itemsHtml(sub, today, MAX_THEME_LISTED);
        rest = n - MAX_THEME_LISTED;
      }
      const body = "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › <a href=\"/" + OUT + "/" + slug + "/\">" + esc(name) + "</a></p>\n<h1>" + esc(h1) + "</h1>\n<p class=\"lead\">" + esc(intro2) + " Mise à jour chaque jour.</p>\n" + chips(T.slug) +
        "<a class=\"cta\" href=\"" + cta + "\">" + esc(ici) + "</a>" + partage + listing +
        (rest > 0 ? "<p class=\"lead\">… et " + rest + " autres sur Whazup.</p>\n<a class=\"cta\" href=\"" + cta + "\">Tout voir sur Whazup</a>\n" : "") + (T.weekend && E.kind === "ville" ? surprise(key, name) : "") + mail;
      const can = SITE + "/" + OUT + "/" + slug + "/" + T.slug + "/";
      if (SAISON.FETES[T.slug]) SAISON.retenir(memoireSaison, T.slug, { slug, name, key, dept: E.dept }, ordered, today, lieu);   // SAISON
      write(slug + "/" + T.slug, shell({ title, desc, canonical: can, photo, body, ld: ldFil(ldList(name, ordered, T.label + " à"), name, slug, T.label, can) }));
      urls.push({ u: can, p: "0.6" }); nTheme++;
    }
    E.themes = tp.length;
  }

  function pilotPage(E, tp, pl, chips, partage) {
    const { name, slug, key, ev } = E, cityK = nameKey(name);
    const center = (byName.get(cityK) || []).find((c) => c[4]) || (byName.get(cityK) || [])[0];
    const inCity = [], around = [];
    for (const e of ev) {
      const L = locate(byName, e, name); if (!L) continue;
      if (L.inCity) inCity.push(e);
      else if (center && km(center[2], center[3], L.c[2], L.c[3]) <= AROUND_KM) around.push({ e, c: L.c });
    }
    const famous = famousKeys(key);
    const vStat = new Map();
    for (const e of inCity) { const v = nameKey(venueOf(e)); if (!v) continue; if (!vStat.has(v)) vStat.set(v, new Set()); vStat.get(v).add(e.source); }
    const isFamous = (e) => { const v = nameKey(venueOf(e)).replace(/^(le|la|les|l) /, ""); return v.length >= 4 && famous.some((f) => v === f || (f.includes(" ") && v.startsWith(f + " "))) || extraFamous(key, e); };   // « Musée du Louvre », « Le Bataclan » ; pas « Théâtre Montmartre Galabru »
    const multi = (e) => (vStat.get(nameKey(venueOf(e))) || new Set()).size >= 2;
    const score = (e) => (isFamous(e) ? 4 : 0) + (multi(e) ? 2 : 0) + (e.source === "ticketmaster" ? 1 : 0) + (isUrl(e.photo) && !e.photoGeneric ? 0.5 : 0) + (e.time ? 0 : -0.5) -
      (e.category === "Divers" || !e.category ? 1 : 0) - ((e.category === "Marché" || e.category === "Brocante") && e.jours ? 2 : 0) - (e.dateEnd && daySpan(e.date, e.dateEnd) > 31 ? 3 : 0);
    // listes de la page : sans les sorties « emploi », « don du sang » ni les titres à caractère cassé ; « Divers » seulement en renfort
    const skipped = { "emploi": 0, "don du sang": 0, "caractère cassé": 0 };
    const keep = (e) => { const r = skipReason(e); if (r) skipped[r]++; return !r; };
    const pool = inCity.filter(keep);
    const notDivers = pool.filter((e) => e.category && e.category !== "Divers");
    const I = ideesSemaine(pool, coords[key], today), pris = new Set(I.map((x) => x.e.id));
    const sel = pickSpread((notDivers.length >= MAX_LISTED ? notDivers : pool).filter((e) => !pris.has(e.id)), MAX_LISTED, score, { maxMkt: MAX_MKT_SEL });
    const n = inCity.length;

    // introduction écrite à partir des données
    const cat = new Map();
    for (const e of inCity) { if (!e.category || e.category === "Divers") continue; const l = CAT_PLURAL[e.category] || String(e.category).toLowerCase(); cat.set(l, (cat.get(l) || 0) + 1); }
    const top = [...cat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => "des " + x[0]);
    const s1 = "Dans les " + DAYS + " prochains jours, Whazup recense " + nFr(n) + " sorties dans " + name + " même" + (top.length ? ", surtout " + joinFr(top) : "") + ".";
    const nWk = inCity.filter((e) => e.date >= wkA && e.date <= wkB).length;
    const s2 = !nWk ? "" : (today >= wkA ? "Ce week-end, jusqu’au " + longDate(wkB) + ", " + nFr(nWk) + " sorties sont encore au programme." : "Pour le week-end du " + longDate(wkA) + " au " + longDate(wkB) + ", " + nFr(nWk) + " sorties sont déjà annoncées.");
    let s3 = "", noelLink = "";
    if (NOEL_SEASON) {
      const seen = new Set();
      const mk = (E.evLong || []).filter((e) => e.date >= today && e.date <= NOEL_END && MKT_RE.test(String(e.title || "")) && !NOEL_EXC_RE.test(String(e.title || "")) && (locate(byName, e, name) || {}).inCity)
        .filter((e) => { const k = nameKey(e.title) + "|" + nameKey(venueOf(e)); if (seen.has(k)) return false; seen.add(k); return true; }).length;
      if (mk) { s3 = "Saison oblige, " + nFr(mk) + " marché" + (mk > 1 ? "s" : "") + " de Noël " + (mk > 1 ? "sont annoncés" : "est annoncé") + " d’ici au " + shortDate(NOEL_END) + "."; if (tp.some((t) => t.T.slug === "noel")) noelLink = " <a href=\"/" + OUT + "/" + slug + "/noel/\">Voir Noël " + esc(A.a(name)) + "</a>."; }
    }
    // lieux cités : ceux de la sélection présents dans plusieurs agendas (grandes salles), les plus actifs d'abord
    const vCount = new Map(); for (const e of inCity) { const k = nameKey(venueOf(e)); vCount.set(k, (vCount.get(k) || 0) + 1); }
    const vn = [], vs = new Set();
    for (const e of sel.filter(multi).sort((a, b) => vStat.get(nameKey(venueOf(b))).size - vStat.get(nameKey(venueOf(a))).size || vCount.get(nameKey(venueOf(b))) - vCount.get(nameKey(venueOf(a))))) { const v = venueOf(e), k = nameKey(v); if (k && !vs.has(k) && v.length < 50) { vs.add(k); vn.push(v); } if (vn.length >= 3) break; }
    const s4 = vn.length ? "Parmi les lieux à l’affiche : " + vn.join(", ") + "." : "";
    const intro = [esc(s1), esc(s2), s3 ? esc(s3) + noelLink : "", esc(s4)].filter(Boolean).join(" ") + " Mise à jour chaque jour.";

    const crumb = "<p class=\"crumb\"><a href=\"/\">Accueil</a> › <a href=\"/" + OUT + "/\">Sorties</a> › " + esc(name) + "</p>\n";
    const cta = "<a class=\"cta\" href=\"/?ville=" + encodeURIComponent(key) + "&amp;page=accueil\">";
    let html = crumb + "<h1>Que faire " + esc(A.a(name)) + " cette semaine ?</h1>\n<p class=\"lead\">" + intro + "</p>\n" + chips("") +
      cta + "Voir les sorties " + esc(A.a(name)) + " sur Whazup</a>" + partage + (I.length ? ideesHtml(I, "À ne pas manquer cette semaine") : "") + "<h2>La sélection jour par jour</h2>\n" + itemsHtml(sel, today, MAX_LISTED);
    if (n > sel.length + I.length) html += "<p class=\"lead\">… et " + nFr(n - sel.length - I.length) + " autres sorties " + esc(A.a(name)) + " sur Whazup.</p>\n" + cta + "Tout voir sur Whazup</a>\n";
    html += surprise(key, name);

    // autour de la ville
    if (around.length) {
      const byC = new Map();
      for (const { e, c } of around) { const k = c[0] + "|" + c[1]; if (!byC.has(k)) byC.set(k, { c, n: 0 }); byC.get(k).n++; }
      const cName = new Map(around.map(({ e, c }) => [e, c[0]]));
      const aPool = around.map((x) => x.e).filter(keep), aND = aPool.filter((e) => e.category && e.category !== "Divers");
      const aSel = pickSpread(aND.length >= MAX_AROUND ? aND : aPool, MAX_AROUND, score, { maxMkt: Math.max(0, MAX_MKT_SEL - sel.filter(isPlainMarket).length), usedTitles: sel.map((e) => titleKey(e.title)) }).map((e) => ({ ...e, place: venueOf(e) + " (" + cName.get(e) + ")" }));
      const cl = [...byC.values()].sort((a, b) => b.n - a.n || a.c[0].localeCompare(b.c[0], "fr")).map(({ c, n: k }) => { const sl = slugByName.get(nameKey(c[0])); return (sl ? "<a href=\"/" + OUT + "/" + sl + "/\">" + esc(c[0]) + "</a>" : esc(c[0])) + " (" + k + ")"; });
      html += "<h2>Autour " + esc(A.de(name)) + "</h2>\n<p class=\"lead\">" + nFr(around.length) + " sorties dans les communes voisines : " + cl.join(", ") + ".</p>\n" + itemsHtml(aSel, today, MAX_AROUND);
    }
    if (pl.length >= MIN_PLACES) html += "<h2>À voir " + esc(A.a(name)) + "</h2>\n" + placesHtml(pl, 5) + "<a class=\"cta\" href=\"/" + OUT + "/" + slug + "/a-voir/\">Tous les lieux à visiter " + esc(A.a(name)) + "</a>\n";
    html += inscrire(key, name) + nearbyHtml(E) + fetesHtml(E);

    const canonical = SITE + "/" + OUT + "/" + slug + "/";
    const ld = { "@context": "https://schema.org", "@graph": [
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: SITE + "/" },
        { "@type": "ListItem", position: 2, name: "Sorties", item: SITE + "/" + OUT + "/" },
        { "@type": "ListItem", position: 3, name: name, item: canonical }] },
      { "@type": "ItemList", name: "Que faire " + A.a(name) + " cette semaine", itemListElement: ldLinks(I.map((x) => x.e).concat(sel)) }
    ] };
    console.log("page pilote", slug, ":", n, "sorties dans la ville,", around.length, "autour · retirées des listes :", JSON.stringify(skipped), "· Divers en renfort :", notDivers.length < MAX_LISTED ? "oui" : "non");
    write(slug, shell({
      title: "Que faire " + A.a(name) + " cette semaine ? Concerts, expos, spectacles | Whazup",
      desc: "Que faire " + A.a(name) + " cette semaine ? " + nFr(n) + " sorties dans les " + DAYS + " prochains jours" + (top.length ? " : " + joinFr(top.map((x) => x.slice(4))) : "") + ". Ce soir, ce week-end et autour " + A.de(name) + ".",
      canonical, body: html, ld, photo: E.photo
    }));
  }

  // SAISON : Noël et Halloween gardent leur adresse (fête passée, ou trop peu de sorties), voir pages-saison.js
  try {
    const debut = SITE + "/" + OUT + "/", fin = NOEL_SEASON ? NOEL_END : SAISON.finSuite("noel", today);
    const n = SAISON.completer({ m: memoireSaison, faites: new Set(urls.map((x) => x.u.slice(debut.length, -1))), ents, cities, coords, today,
      liveDe: (fete, slug, s) => (fete === "noel" ? (fin ? uneFois(sortEv((hubsLong[s.cle] || []).concat(noelOuvert[s.cle] || [])).filter((e) => e.date <= fin && estNoel(e) && !e.isPlace)) : [])
        : SAISON.FETES[fete].test ? uneFois((hubsLong[s.cle] || []).filter((e) => SAISON.phase(fete, today, s.cle) === "saison" && SAISON.estDe(fete, e, s.cle, today)))
        : HW_SEASON ? (s.dept ? sortEv((com.get(s.nom + "|" + s.dept) || { ev: [] }).ev) : hubs[s.cle] || []).filter(estHalloween) : []),
      autrement: (k, nom) => nouvelAn.autrement({ key: k, name: nom }, { coords, km, liensDe, OUT, attente: true }),
      nouvelAn: (k) => (NA.pages[k] ? { n: NA.pages[k], href: "/" + OUT + "/" + naAdresse(k) + "/nouvel-an/" } : null),
      inscription: (k, nom) => (hubs[k] ? inscrire(k, nom) : ""),
      outils: { shell, esc, km, itemsHtml, ldList, shortDate, write, SITE, OUT } });
    urls.push(...n.urls);
    console.log("fêtes gardées : avec des sorties", n.encore, "· passées", n.passees);
  } catch (e) { console.log("fêtes gardées : non faites cette fois (les autres pages continuent) :", e.message); }
  SAISON.ecrire(OUT, memoireSaison);

  // CARNAVAL : une page pour toute la France, avec la commune et le département de chaque carnaval
  let carnavals = 0;
  try {
    const loinC = []; for (const key of Object.keys(cities)) { try { const l = JSON.parse(fs.readFileSync(path.join("data", "events-loin", key + ".json"), "utf8")); if (Array.isArray(l)) loinC.push(...l.filter((e) => e && e.title && CARNAVAL.vrai(e.title))); } catch (e) {} }
    const debut = SITE + "/" + OUT + "/", faites = new Set(urls.map((x) => x.u));
    const r = CARNAVAL.page(Object.values(hubsLong).flat().concat(loinC), { byName, nameKey, km, coords, cities, today, shell, esc, itemsHtml, shortDate, SITE, OUT, doute: (e) => MARCHES.mention(e) || skipReason(e),
      villes: ents.filter((E) => faites.has(debut + E.slug + "/carnaval/")).map((E) => ({ nom: E.name, href: "/" + OUT + "/" + E.slug + "/carnaval/" })).sort((a, b) => a.nom.localeCompare(b.nom, "fr")) });
    write("carnaval", r.html); if (r.google) { urls.push({ u: debut + "carnaval/", p: "0.7" }); carnavals = r.n; }
    console.log("carnavals en France :", r.n, "dans", r.lieux, "communes");
  } catch (e) { console.log("page des carnavals : non faite cette fois (les autres pages continuent) :", e.message); }

  // SALLES : une page par salle assez fournie, avec tout ce que le catalogue connaît (pas seulement 14 ou 90 jours)
  let salles = 0;
  try {
    const tout = [];
    for (const d of ["events", "events-loin"]) for (const key of Object.keys(cities)) { try { let l = null; try { l = JSON.parse(fs.readFileSync(path.join("data", d, key + ".json"), "utf8")); } catch (e) {} if (d === "events") l = SAISIES.ajouter(key, l, today); if (Array.isArray(l)) tout.push(...l.filter((e) => e && e.title && e.date && e.date >= today)); } catch (e) {} }
    const villes = {}; for (const x of ents) if (x.kind === "ville") villes[x.key] = "/" + OUT + "/" + x.slug + "/"; else villes[x.name + "|" + x.dept] = "/" + OUT + "/" + x.slug + "/";
    const hab = new Map(); try { for (const c of JSON.parse(fs.readFileSync("communes-recherche.json", "utf8"))) { const k = nameKey(c[0]); hab.set(k + "|" + c[1], c[4]); hab.set(k, Math.max(hab.get(k) || 0, c[4])); } } catch (e) {}
    const habitants = (nom, dept) => { for (const k of [nameKey(nom), nameKey(nom).replace(/^(le|la|les|l) /, "")]) { const n = hab.get(k + (dept ? "|" + dept : "")); if (n) return n; } return 0; };   // « près de Toulouse » : seulement si la ville est bien plus grande
    const r = SALLES.pages({ sorties: tout, connus: sallesAvant, villes, o: { shell, esc, itemsHtml, parMois, rubriques, joinFr, shortDate, slugify, ldList: (n, l) => Object.assign(ldList(n, l, ""), { name: n }), today, km, coords, cities, habitants, SITE, OUT, ordre: sortEv, doute: (e) => MARCHES.mention(e) || skipReason(e),
      communes: byName, nameKey, commune: (e) => CARNAVAL.commune(e, { byName, nameKey, km, coords, cities }), regrouper: (l, v) => regrouper(l, { titleKey, nameKey, venueOf: () => "", ville: v }) } });
    urls.push(...r.urls.map((u) => ({ u, p: "0.6" }))); salles = r.urls.length;
    console.log("salles :", r.liste.length, "pages,", r.urls.length, "proposées à Google · reliées depuis", SALLES.relier({ parVille: r.parVille, villes, cities, esc, OUT }), "pages de villes et", SALLES.relierFiches({ liste: r.liste, adresse: (id) => (PAGES.get(id) || {}).href, esc, OUT }), "fiches");
  } catch (e) { console.log("pages des salles : non faites cette fois (les autres pages continuent) :", e.message); }

  // 4 bis. adresses déjà en ligne qui n'ont plus assez de sorties : page légère ou renvoi, jamais une page introuvable (voir pages-stables.js)
  try {
    const n = STABLES.completer({ dossier: OUT, connus, voisines: voisines.liens, ents, communes, cities, hubs, coords, lointaines: lointaines.map((x) => x.e), propres: (nom, dept) => sortEv((com.get(nom + "|" + dept) || { ev: [] }).ev),
      outils: { shell, esc, km, itemsHtml, nameKey, sortEv, today, SITE, DAYS } });
    console.log("adresses gardées : pages légères", n.legeres, "· renvois", n.renvois);
  } catch (e) { console.log("adresses gardées : non faites cette fois (les autres pages continuent) :", e.message); }
  STABLES.ecrire(OUT, connus.villes, ents);
  console.log("anciennes pages d'agenda renvoyées :", AGENDA.renvoyer({ rels: agendaAvant, shell, SITE, OUT }));

  // 5. page « toutes les villes »
  const byAlpha = (a, b) => a.name.localeCompare(b.name, "fr");
  const V = ents.filter((x) => x.kind === "ville").sort(byAlpha), C = ents.filter((x) => x.kind === "commune").sort(byAlpha);
  const lis = (l) => "<ul class=\"cities\">\n" + l.map((p) => "<li><a href=\"/" + OUT + "/" + p.slug + "/\">" + esc(p.name) + "</a></li>").join("\n") + "\n</ul>\n";
  fs.writeFileSync(path.join(OUT, "index.html"), shell({
    title: "Sorties en France, ville par ville | Whazup",
    desc: "Concerts, expositions, spectacles, marchés et sorties gratuites dans " + ents.length + " villes et communes de France, mis à jour chaque jour.",
    canonical: SITE + "/" + OUT + "/",
    body: "<h1>Sorties en France, ville par ville</h1>\n<p class=\"lead\">Choisis ta ville pour voir les sorties des prochains jours.</p>\n" +
      (NA.urls.length ? "<p class=\"lead\"><a href=\"/" + OUT + "/nouvel-an/\">Nouvel An : les soirées du 31 décembre, ville par ville</a></p>\n" : "") +
      (carnavals ? "<p class=\"lead\"><a href=\"/" + OUT + "/carnaval/\">Carnaval : " + carnavals + " dates déjà annoncées</a></p>\n" : "") +
      (salles ? "<p class=\"lead\"><a href=\"/" + OUT + "/salle/\">Salles de concert et théâtres : leur programme</a></p>\n" : "") +
      ((PAGES.agenda || []).length ? "<p class=\"lead\"><a href=\"/" + OUT + "/agenda/\">L’agenda complet, mois par mois</a></p>\n" : "") + lis(V) +
      (C.length ? "<h2>Autres communes</h2>\n" + lis(C) : "")
  }));

  // 6. plan du site
  const all2 = [{ u: SITE + "/", p: "1.0" }, { u: SITE + "/" + OUT + "/", p: "0.8" }].concat(NA.urls, urls, (PAGES.agenda || []).map((u) => ({ u, p: "0.5" })));
  const xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n" +
    all2.map((x) => "  <url>\n    <loc>" + x.u + "</loc>\n    <lastmod>" + today + "</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>" + x.p + "</priority>\n  </url>").join("\n") + "\n</urlset>\n";
  fs.writeFileSync("sitemap.xml", xml);
  console.log("pages villes :", V.length, "· communes :", C.length, "· pages principales :", nMain, "· pages ciblées :", nTheme, "· total URLs :", all2.length);
  // 7. aperçus de partage : une mini-page par sortie (sorties/e/). Un souci ici ne bloque pas les autres pages.
  require("./partage-pages.js").main(today).catch((e) => console.log("aperçus de partage : échec,", e.message));
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
else module.exports = { offerOf, statusOf, FAMOUS_EXTRA, extraFamous, locate, findCommune, skipReason, titleKey, isPlainMarket, nameKey, ideesWeekend, ideesSemaine, marchesApres, prixCourt, duAu };
