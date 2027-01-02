// salles.js — pages « programme d'une salle » (janv. 2027) : sorties/salle/<commune>-<salle>/, et sorties/salle/ (toutes les salles). Utilisé par city-pages.js.
// On cherche « programme Transbordeur », « concerts Olympia »… : chaque salle assez fournie a sa page, avec tous les rendez-vous du catalogue, mois par mois.
//   - nom(place) : le nom de la salle, sans l'adresse ; "" quand ce n'est pas une vraie salle (rue, salle des fêtes, cinéma, médiathèque…) ;
//   - reunir(...) : une salle = un nom proche au même endroit ; une pièce jouée 20 fois compte pour UN rendez-vous ;
//   - la page dit toujours que la liste n'est pas forcément complète ; cinémas et médiathèques écartés (on ne connaît pas leur programme).
// Une adresse déjà en ligne reste : sous MIN_GOOGLE rendez-vous elle n'est plus proposée à Google. Mémoire : sorties/salle/salles.json.
// Pour annuler : retirer les lignes « SALLES » de city-pages.js. Testé par tests/salles.test.js
"use strict";
const fs = require("fs"), path = require("path"), A = require("./a-ville.js");
const MIN = 8, MIN_GOOGLE = 5, MAX_PAR_MOIS = 60, DOSSIER = "salle", FICHIER = "salles.json";
const plat = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`´]/g, "'").toLowerCase();
const cle = (t) => plat(t).replace(/[^a-z0-9]+/g, " ").trim();

const VOIE = "(?:rue|avenue|av\\.?|boulevard|bd\\.?|blvd|place|pl\\.?|quai|route|chemin|all[ée]es?|cours|impasse|square|esplanade|traverse|chauss[ée]e|faubourg|promenade|parvis|passage|zac|rond-point|voie)";
const DEBUT_VOIE = new RegExp("^(?:\\d+(?:\\s*[-/]\\s*\\d+)?\\s*(?:bis|ter|[a-d])?\\s*,?\\s+)?" + VOIE + "\\s", "i");
const SUITE_VOIE = new RegExp("(?:\\s*[-–,/(]\\s*|\\s+)(?:\\d+(?:\\s*[-/]\\s*\\d+)?\\s*(?:bis|ter)?\\s*,?\\s+" + VOIE + "\\s|(?<!\\b(?:de la|de l|du|des|de|la|le|les|l['’]|d['’])\\s*)(?:rue|avenue|boulevard|quai|place|route)\\s).*$", "i");
const MOT = "(?:Th[ée][âa]tre|Z[ée]nith|Op[ée]ra|Auditorium|Com[ée]die|Ar[ée]na|Palais|Espace|Casino|Galaxie|Gare du Midi|Centre Culturel|Caf[ée]-Th[ée][âa]tre|Ldlc|Sc[èe]ne)";
const PAS = /^(salle (des fetes|polyvalente|communale|municipale|festive|paroissiale|du conseil|omnisports?|d animation)|eglise|cathedrale|basilique|chapelle|abbaye|temple|collegiale|mairie|hotel de ville|centre ville|parc|jardin|domaine|chateau|stade|piscine|patinoire|gymnase|halles?|marche|ecole|college|lycee|universite|campus|parking|gare|port|plage|foyer|maison (de l environnement|des associations|de quartier|du livre|pour tous)|office de tourisme|online|en ligne|hall|mjc|arena|zenith|opera|centre culturel|le cap d agde|d\d+|salle de spectacles?|grande|cabaret|lieu a confirmer|bistrot|brasserie|restaurant|village|camping|hippodrome|devant|divers lieux|plusieurs lieux|lieux divers|salle|theatre|le theatre|auditorium|comedie|espace|bibliotheque|secret|lieu secret)$|^(eglise|cathedrale|basilique|chapelle|abbaye|temple|collegiale|mairie|salle des fetes|salle polyvalente|salle communale|salle municipale|devant|maison de l environnement|maison du livre|espace animation|espace multi loisirs)\b|\b(cine\w*|cafe des images|mediatheque|bibliotheque|conservatoire|universite|musee|memorial|ehpad|restaurant|brasserie|billy bowling|office de tourisme|lycee|college|universitaire|ateliers des arts|mail|enm|crr|crd|village chapiteaux|archives|stade|maison de quartier|maison des sports|palais des sports|patinoire|station|ferme|fablab|tiers lieu|palais des beaux arts|maison paris nature)\b/;
// accents et capitales perdus par certaines billetteries
const ACCENTS = [[/\btheatre\b/gi, "Théâtre"], [/\bcomedie\b/gi, "Comédie"], [/\bzenith\b/gi, "Zénith"], [/\bopera\b/gi, "Opéra"], [/\bcooperative\b/gi, "Coopérative"], [/\betoiles\b/gi, "Étoiles"], [/\belysee\b/gi, "Élysée"], [/\belectrique\b/gi, "Électrique"], [/\bgaite\b/gi, "Gaîté"], [/\bsebastopol\b/gi, "Sébastopol"], [/\bmetropole\b/gi, "Métropole"], [/\bcongres\b/gi, "Congrès"], [/\bcafe\b/gi, "Café"], [/\bbergere\b/gi, "Bergère"], [/\bscene\b/gi, "Scène"], [/\bfemina\b/gi, "Fémina"], [/\bdome\b/gi, "Dôme"], [/\bsiecle\b/gi, "Siècle"],
  [/\bliberte\b/gi, "Liberté"], [/\brepublique\b/gi, "République"], [/\bodeon\b/gi, "Odéon"], [/\bpepiniere\b/gi, "Pépinière"], [/\bsalinieres\b/gi, "Salinières"], [/\bbarriere\b/gi, "Barrière"], [/\bcarre\b/gi, "Carré"], [/\bcolisee\b/gi, "Colisée"], [/\bnouveautes\b/gi, "Nouveautés"],
  [/\bmutualite\b/gi, "Mutualité"], [/\bhebertot\b/gi, "Hébertot"], [/\bbruyere\b/gi, "Bruyère"], [/\bchateau\b/gi, "Château"], [/\bakteon\b/gi, "Aktéon"], [/\bamelie\b/gi, "Amélie"], [/\bldlc\b/gi, "LDLC"]];
// noms que les sources écrivent mal : organisateur à la place de la salle, début du nom perdu
const CORRIGE = { "spectacles en velay": "Théâtre du Puy-en-Velay", "ferrieres theatre des salins": "Théâtre des Salins", "scene nationale de marseille a cour": "Le Zef", "le zef": "Le Zef", "sunside": "Sunset-Sunside", "sunset": "Sunset-Sunside", "sunset sunside": "Sunset-Sunside", "le lucernaire": "Le Lucernaire", "lucernaire": "Le Lucernaire", "theatre noir du lucernaire": "Le Lucernaire", "theatre rouge du lucernaire": "Le Lucernaire", "theatre paradis du lucernaire": "Le Lucernaire",
  "comedie club": "Caméo Comédie Club", "3t d a cote": "3T d’à côté" };

function nom(place) {
  let s = String(place || "").split(/[,\n]/)[0].replace(/[\u00ad\u200b]/g, "").replace(/\s+/g, " ").trim();
  const lieu = s;
  if (DEBUT_VOIE.test(s) || /^\d{1,5}\s/.test(s) && new RegExp(" " + MOT + "\\b").test(s)) {   // « 23 Avenue Foch Gare du Midi », « Rue X Zénith de Pau » : le nom vient après l'adresse
    // un mot de liaison juste avant (« rue de La Fontaine », « place du Théâtre ») : c'est encore la rue, on cherche plus loin
    const bon = (m) => m && !/(?:^|\s|')(de|du|des|d['’]|de l['’]|de la|la|le|les|l['’]|à|et)\s*$/i.test(s.slice(0, m.index)) && !new RegExp("^(?:\\d+\\S*\\s+)?" + VOIE + "$", "i").test(s.slice(0, m.index).trim());
    const m = [...s.matchAll(new RegExp("\\s(?=(" + MOT + "(?![\\p{L}]).*)$)", "gu"))].find(bon) || [...s.matchAll(/\s(?=((?:La|Le|Les|L['’])\s?[A-ZÉÈÀ][\p{L}'’-]+(?:\s(?:[A-ZÉÈÀ][\p{L}'’-]+|de|du|des|d['’][\p{L}]+|la|le|aux?|et)){0,5})$)/gu)].find(bon);
    if (!m) return "";
    s = m[1];
  }
  s = s.replace(SUITE_VOIE, "").replace(/\s*\([^)]*\)?\s*$/, "").replace(/\s+\d{5}\b.*$/, "")
    .replace(/\s+[-–/]\s*(?:(?:grande|petite)?\s*salle\b.*|salle \d+|l'etage|site d[eu].*|sc[èe]ne nationale.*|cdn.*|th[ée][âa]tre d'humour.*|[a-z]$)/i, "").replace(/\s+[-–]\s*$/, "").trim();
  for (const [re, par] of ACCENTS) s = s.replace(re, par);
  s = s.replace(/\bà l'ouest\b/i, "À l’Ouest").replace(/\bThéâtre A L'Ouest\b/i, "Théâtre à l’Ouest").replace(/'/g, "’").replace(/^(la|le|les|l’)(?=[ \p{Lu}])/u, (x) => x[0].toUpperCase() + x.slice(1));
  s = s.replace(/^à (?=l[ae’])/, "").replace(/\s+BP ?\d+$/, "").replace(/\s+\d{2,}[A-Z]$/, "").replace(/\s+(Avenur|Rond-point) .*$/, "").replace(/\s+(Petite|Grande)$/, "").replace(/\s+Parvis d.*$/, "").replace(/^([^(]*)\)$/, "$1").replace(/\b(\p{L}{4,}) \1$/u, "$1").trim();
  s = CORRIGE[cle(s)] || s.charAt(0).toUpperCase() + s.slice(1);
  const c = cle(s);
  if (c.length < 3 && !/^le k$/.test(c) || /^\d+ /.test(c) || s.length > 48 || /^\d+( |$)/.test(c) && !/[a-z]{3}/.test(c) || DEBUT_VOIE.test(s) || PAS.test(c) || /^\d/.test(s) && DEBUT_VOIE.test(lieu)) return "";
  return s;
}
const VIDES = new Set(["le", "la", "les", "l", "de", "du", "des", "d", "a", "au", "aux", "et", "salle"]);
// mots qui séparent deux salles voisines : le Petit Palais des Glaces n'est pas le Palais des Glaces
const PROPRES = new Set(["petit", "petite", "grand", "grande", "cafe", "foyer", "club", "maison", "musee", "bar", "cote", "1", "2", "3"]);
// un de ces mots tout seul (« Théâtre de Caen », « Casino de Paris ») ne suffit pas à reconnaître une salle dans un nom plus long
const GENRE = new Set(["theatre", "opera", "comedie", "auditorium", "scene", "casino", "palais", "espace", "centre", "culturel", "congres", "place", "gare", "club", "bar", "maison", "theatres", "cabaret", "studio", "national", "nationale", "dramatique", "municipal"]);
const mots = (n, commune) => { const v = new Set(cle(commune).split(" ")), t = cle(n).split(" ").filter((m) => m && !VIDES.has(m)), s = t.filter((m) => !v.has(m)); return s.length ? s : t; };
const TYPES = ["theatre", "comedie", "opera", "casino", "auditorium", "zenith", "arena"], types = (m) => (m.includes("comedie") ? ["comedie"] : TYPES.filter((t) => m.includes(t)));   // « Théâtre Comédie Bastille » : la comédie, pas le Théâtre de la Bastille
const autre = (a, b) => { const x = types(a), y = types(b); return x.length > 0 && y.length > 0 && !x.some((t) => y.includes(t)); };   // un théâtre et une comédie du même quartier
const memes = (a, b) => {
  const [p, g] = a.length <= b.length ? [a, b] : [b, a], propre = (l) => l.find((m) => !GENRE.has(m)) || "";
  if (!p.every((m) => g.includes(m))) return false; if (p.length === g.length) return true;
  return !!propre(p) && propre(p) === propre(g) && !g.some((m) => !p.includes(m) && PROPRES.has(m));   // le nom propre vient en premier : « Le Rouge » n'est pas « La Machine du Moulin Rouge »
};
// deux sources, deux titres pour le même rendez-vous, le même jour : « NTO » et « NTO (nouveau live) - Toulouse ! ». Mots de la salle, de la ville et mots passe-partout ignorés.
const COURANTS = new Set("the and avec pour dans sur par une des les aux du de la le un et en au tournee tour live concert concerts spectacle spectacles theatre comedie musique soiree nouveau nouvelle show one man woman premiere partie jeudi vendredi samedi dimanche janvier fevrier mars avril mai juin 2026 2027".split(" "));
const sujet = (titre, hors) => [...new Set(cle(titre).split(" ").filter((m) => m.length > 1 && !COURANTS.has(m) && !hors.has(m)))];
const minutes = (h) => +h.slice(0, 2) * 60 + +h.slice(3, 5);
function double(a, b, hors) {
  if (a.date !== b.date) return false;
  const ecart = a.time && b.time ? Math.abs(minutes(a.time) - minutes(b.time)) : 0; if (ecart > 60) return false;
  const x = sujet(a.title, hors), y = sujet(b.title, hors), n = x.filter((m) => y.includes(m)).length, p = Math.min(x.length, y.length);
  return n > 0 && (n === p || ecart === 0 && a.time && b.time && n * 2 > p);
}
const FILM = /^\s*(film|cin[ée]|cin[ée]ma|projection|s[ée]ance|vm|vo|diffusion|match)\b\s*[-:–]/i;
const debutDe = (a, b) => (a + " ").startsWith(b + " ") || (b + " ").startsWith(a + " ");   // « La Gare », « La Gare - Le Gore »
const SPECTACLE = /^(Musique|Spectacles|Soirée|Festival|Famille)$/;

// sorties : toutes, de toutes les villes → [{ nom, commune, dept, cle (ville du site), lat, lng, ev }]
function reunir(sorties, o) {
  const { km, commune, ordre, doute } = o, groupes = new Map(), vus = new Set();
  const connus = o.communes || new Map();
  for (const e of sorties) {
    if (e.isPlace || !e.lat || !e.lng || !(e.date >= o.today) || /^(Expo|Exposition|Marché|Brocante)$/.test(e.category) || (e.id && vus.has(e.id)) || FILM.test(e.title) || (doute && doute(e))) continue;
    const n = nom(e.place); if (!n || connus.has(o.nameKey(n))) continue;   // « Saint-Lary-Soulan » : une commune, pas une salle
    const c = commune(e); if (!c) continue; if (e.id) vus.add(e.id);
    const k = c[0] + "|" + c[1]; if (!groupes.has(k)) groupes.set(k, []);
    const l = groupes.get(k), m = mots(n, c[0]), j = m.slice().sort().join(" ");
    const pres = (x, d) => km(x.lat, x.lng, +e.lat, +e.lng) <= d, libre = (x) => !x.ms.some((y) => autre(y, m));
    const g = l.find((x) => x.js.has(j) && pres(x, 1.5)) || l.find((x) => pres(x, 1.5) && libre(x) && x.ms.some((y) => memes(y, m))) || l.find((x) => pres(x, 0.1) && libre(x) && [...x.noms.keys()].some((y) => debutDe(cle(y), cle(n)))) ||
      (l.push({ ms: [], js: new Set(), lat: +e.lat, lng: +e.lng, noms: new Map(), villes: new Map(), ev: [], commune: c[0], dept: c[1] }), l[l.length - 1]);
    if (!g.js.has(j)) { g.js.add(j); g.ms.push(m); }
    g.noms.set(n, (g.noms.get(n) || 0) + 1); g.villes.set(e.city, (g.villes.get(e.city) || 0) + 1); g.ev.push(e);
  }
  const plus = (m, f) => [...m].sort((a, b) => b[1] - a[1] || (f ? f(b[0]) - f(a[0]) : 0))[0][0], accents = (s) => (s.match(/[à-ÿÀ-ß]/g) || []).length;
  return [...groupes.values()].flat().map((g) => {
    const noms = [...g.noms].filter(([n]) => !/^[^a-z]+$/.test(n) || g.noms.size === 1);
    const hors = new Set([...g.noms.keys(), g.commune, o.cities[plus(g.villes)]].flatMap((x) => cle(x).split(" ")));
    const un = []; for (const e of ordre(g.ev)) { let d = -1; for (let i = un.length - 1; i >= 0 && un[i].date === e.date; i--) if (double(un[i], e, hors)) { d = i; break; } if (d < 0) un.push(e); else if (!un[d].time && e.time) un[d] = e; }
    return { nom: plus(noms.length ? noms : g.noms, accents), commune: g.commune, dept: g.dept, cle: plus(g.villes), lat: g.lat, lng: g.lng, ids: g.ev.map((e) => e.id), ev: un, part: un.length ? un.filter((e) => SPECTACLE.test(e.category)).length / un.length : 0 };
  });
}
function lire(dossier) { try { return JSON.parse(fs.readFileSync(path.join(dossier, DOSSIER, FICHIER), "utf8")); } catch (e) { return {}; } }

// écrit toutes les pages ; rend { urls, parVille: { ville: [{ nom, href, n }] } }
function pages({ sorties, connus, villes, o }) {
  const { shell, esc, itemsHtml, regrouper, parMois, rubriques, joinFr, shortDate, slugify, ldList, today, km, coords, cities, habitants, SITE, OUT } = o;
  const jour = (d) => shortDate(d).replace(/^1 /, "1er "), base = "/" + OUT + "/" + DOSSIER + "/", urls = [], parVille = {}, memoire = Object.assign({}, connus), prises = new Set(), liste = [];
  const ecrire = (rel, html) => { const d = path.join(OUT, DOSSIER, rel); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, "index.html"), html); };
  const sansGoogle = (h) => h.replace("<meta charset=\"utf-8\">", "<meta charset=\"utf-8\">\n<meta name=\"robots\" content=\"noindex,follow\">");
  for (const s of reunir(sorties, o)) {
    // adresse déjà donnée à cette salle, même si son nom a un peu changé
    const m = mots(s.nom, s.commune), ancien = Object.keys(connus).find((k) => !prises.has(k) && connus[k][1] === s.commune && connus[k][2] === s.dept && km(connus[k][3], connus[k][4], s.lat, s.lng) <= 1.5 && memes(mots(connus[k][0], s.commune), m));
    s.l = regrouper(s.ev, s.commune); if (s.l.length < (ancien ? 1 : MIN) || !ancien && s.part < 0.43) continue;   // surtout des ateliers ou de matchs : pas une salle de spectacle
    s.slug = ancien || slugify(cle(s.nom).includes(cle(s.commune)) ? s.nom : s.commune + " " + s.nom); if (!s.slug || prises.has(s.slug)) continue;
    prises.add(s.slug); memoire[s.slug] = [s.nom, s.commune, s.dept, +s.lat.toFixed(5), +s.lng.toFixed(5), s.cle]; liste.push(s);
  }
  for (const s of liste) {
    const ville = cities[s.cle], d = coords[s.cle] ? km(s.lat, s.lng, coords[s.cle][0], coords[s.cle][1]) : 99, pres = cle(ville) !== cle(s.commune) && d <= 20 && habitants(ville, "") > 2 * habitants(s.commune, s.dept) && !cle(s.nom).includes(cle(ville));
    s.ou = cle(s.nom).includes(cle(s.commune)) ? "" : pres ? "près de " + ville : A.a(s.commune); s.titre = s.nom + (s.ou ? (pres ? ", " : " ") + s.ou : ""); s.google = s.l.length >= MIN_GOOGLE;
    if (s.google) (parVille[s.cle] = parVille[s.cle] || []).push({ nom: s.nom, href: base + s.slug + "/", n: s.l.length });
  }
  for (const k of Object.keys(parVille)) parVille[k].sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, "fr"));
  for (const s of liste) {
    const { l } = s, n = l.length, r = rubriques(l, 2), quoi = r.length ? joinFr(r) : "sorties", fin = l.map((e) => e.__fin || e.date).sort().pop(), ville = cities[s.cle], V = villes[s.cle], C = !s.ou.startsWith("près") && villes[s.commune + "|" + s.dept], ici = C ? s.commune : ville, H = C || V;
    const rdv = n + " rendez-vous", voisines = (parVille[s.cle] || []).filter((x) => x.href !== base + s.slug + "/").slice(0, 8), can = SITE + base + s.slug + "/";
    const body = "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › " + (H ? "<a href=\"" + H + "\">" + esc(ici) + "</a> › " : "") + "<a href=\"" + base + "\">Salles</a> › " + esc(s.nom) + "</p>\n<h1>" + esc(s.titre) + " : le programme à venir</h1>\n" +
      "<p class=\"lead\">" + rdv + (n > 1 ? " déjà annoncés" : " déjà annoncé") + " dans cette salle" + (s.ou && cle(ville) !== cle(s.commune) ? ", à " + esc(s.commune) : "") + (n > 1 ? ", du " + jour(l[0].date) + " au " + jour(fin) : ", le " + jour(l[0].date)) + ". Cette liste vient de notre catalogue et n’est pas forcément complète\u00a0: vérifie auprès de la salle avant de partir.</p>\n" +
      parMois(l, MAX_PAR_MOIS).map((m) => "<h2>" + m.titre + "</h2>\n" + itemsHtml(m.l.map((e) => Object.assign({}, e, { __ou: "" })), today, MAX_PAR_MOIS) + (m.reste ? "<p class=\"lead\">… et " + m.reste + " autres en " + m.titre.toLowerCase() + ".</p>\n" : "")).join("") +
      (voisines.length ? "<h2>D’autres salles " + esc(A.a(ville)) + " et autour</h2>\n<ul class=\"cities\">\n" + voisines.map((x) => "<li><a href=\"" + x.href + "\">" + esc(x.nom) + "</a></li>").join("\n") + "\n</ul>\n" : "") +
      (H ? "<a class=\"cta\" href=\"" + H + "\">Que faire " + esc(A.a(ici)) + " cette semaine ?</a>\n" : "");
    const html = shell({ canonical: can, title: s.titre + " : programme, " + rdv + " à venir | Whazup", ld: ldList(s.nom, l),
      desc: s.titre + " : le programme des " + quoi + " déjà annoncés" + (n > 1 ? ", du " + jour(l[0].date) + " au " + jour(fin) : "") + ". Dates, horaires et prix quand ils sont connus. Mis à jour chaque jour.", body });
    ecrire(s.slug, s.google ? html : sansGoogle(html)); if (s.google) urls.push(can);
  }
  // salle connue, plus aucun rendez-vous : l'adresse reste ouverte, avec un lien vers la ville
  for (const k of Object.keys(connus)) if (!prises.has(k)) {
    const [n, c, , , , v] = connus[k], V = villes[v] || "/" + OUT + "/";
    ecrire(k, sansGoogle(shell({ canonical: SITE + base + k + "/", title: n + " " + A.a(c) + " | Whazup", desc: "Les prochains rendez-vous de cette salle, dès qu’ils sont annoncés.", body: "<h1>" + esc(n) + "</h1>\n<p class=\"lead\">Aucun rendez-vous annoncé dans cette salle en ce moment, à notre connaissance.</p>\n<a class=\"cta\" href=\"" + V + "\">Voir les autres sorties</a>\n" })));
  }
  const ks = Object.keys(parVille).sort((a, b) => cities[a].localeCompare(cities[b], "fr")), tot = ks.reduce((t, k) => t + parVille[k].length, 0);
  if (ks.length) {
    ecrire("", shell({ canonical: SITE + base, title: "Salles de concert et théâtres : le programme de " + tot + " lieux | Whazup", desc: "Le programme à venir de " + tot + " salles de concert, théâtres et clubs en France, ville par ville. Mis à jour chaque jour.",
      body: "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › Salles</p>\n<h1>Salles de concert et théâtres, ville par ville</h1>\n<p class=\"lead\">Le programme à venir de " + tot + " lieux.</p>\n" + ks.map((k) => "<h2>" + esc(cities[k]) + " et autour</h2>\n<ul class=\"cities\">\n" + parVille[k].slice().sort((a, b) => a.nom.localeCompare(b.nom, "fr")).map((x) => "<li><a href=\"" + x.href + "\">" + esc(x.nom) + "</a></li>").join("\n") + "\n</ul>\n").join("") }));
    urls.unshift(SITE + base);
  }
  fs.mkdirSync(path.join(OUT, DOSSIER), { recursive: true });
  fs.writeFileSync(path.join(OUT, DOSSIER, FICHIER), "{\n" + Object.keys(memoire).sort().map((k) => JSON.stringify(k) + ":" + JSON.stringify(memoire[k])).join(",\n") + "\n}\n");
  return { urls, parVille, liste };
}
// pages de la ville (accueil, concerts, spectacles, soirées) : un lien vers ses salles les plus fournies
function relier({ parVille, villes, cities, esc, OUT, MAX = 12 }) {
  let n = 0;
  for (const k of Object.keys(parVille)) for (const sous of ["", "concerts", "spectacles", "soirees"]) {
    const f = villes[k] && path.join(OUT, path.basename(villes[k]), sous, "index.html"); if (!f || !fs.existsSync(f)) continue;
    const h = fs.readFileSync(f, "utf8"), i = h.lastIndexOf("\n<footer>"); if (i < 0 || /http-equiv="refresh"/.test(h.slice(0, 1500))) continue;
    fs.writeFileSync(f, h.slice(0, i) + "\n<h2>Le programme des salles " + esc(A.a(cities[k])) + " et autour</h2>\n<ul class=\"cities\">\n" + parVille[k].slice(0, MAX).map((x) => "<li><a href=\"" + x.href + "\">" + esc(x.nom) + "</a></li>").join("\n") + "\n</ul>\n" + (parVille[k].length > MAX ? "<a class=\"cta\" href=\"/" + OUT + "/" + DOSSIER + "/\">Toutes les salles</a>\n" : "") + h.slice(i)); n++;
  }
  return n;
}
// fiche d'une sortie : sous le lieu, un lien vers le programme de sa salle ; adresse(id) = la page de cette sortie
function relierFiches({ liste, adresse, esc, OUT }) {
  const but = new Map(); let n = 0;
  for (const s of liste) if (s.google) for (const id of s.ids) { const h = adresse(id); if (h) but.set(h, but.has(h) && but.get(h) !== s ? null : s); }
  for (const [h, s] of but) {
    if (!s) continue;   // une même page pour deux salles : aucun lien plutôt qu'un faux
    const f = path.join(OUT, h.split("/").slice(2).join("/") + ".html"); if (!fs.existsSync(f)) continue;
    const t = fs.readFileSync(f, "utf8"), d = t.search(/<h2>Où(\s|&nbsp;)*\?<\/h2>/), i = d < 0 ? -1 : t.indexOf("</p>", d); if (i < 0) continue;
    fs.writeFileSync(f, t.slice(0, i) + "<br><a href=\"/" + OUT + "/" + DOSSIER + "/" + s.slug + "/\">" + esc(s.nom) + " : " + s.l.length + " rendez-vous à venir</a>" + t.slice(i)); n++;
  }
  return n;
}
module.exports = { nom, mots, memes, reunir, lire, pages, relier, relierFiches, double, MIN, MIN_GOOGLE };
