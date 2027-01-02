// pages-saison.js — les pages « Noël à … » et « Halloween à … » gardent leur adresse toute l'année (déc. 2026). Utilisé par city-pages.js.
// Avant : le dossier sorties/ est refait chaque nuit, et ces pages n'étaient plus écrites une fois la fête passée. Leur adresse, déjà bien
// placée dans Google, menait à une page introuvable (Halloween 2026), puis à un simple renvoi non proposé à Google (pages-stables.js).
//   - pendant la saison, assez de sorties : page normale (city-pages.js) ; on retient ses titres ;
//   - pendant la saison, trop peu de sorties : la page reste, elle le dit et montre celles qui restent ;
//   - Noël, du 27 décembre au 31 janvier : la page dit que Noël est passé, et montre les sorties de Noël encore ouvertes ;
//   - ensuite : la page dit que la fête est passée, puis propose le week-end, les rubriques et l'agenda de la ville.
// L'ancienne liste est datée et sans prix, sans horaire et sans lien : ils ne valent plus rien. Aucune date n'est annoncée pour l'année suivante.
// Mémoire : sorties/<fete>.json, { adresse: { nom, cle, dept, y, n, l: [[titre, lieu]] } }, relue avant que sorties/ soit refait.
// pages-saison-depart.json : la même chose pour l'automne 2026, relevée dans les pages publiées à l'époque (avant cette mémoire).
// Pour annuler : retirer les lignes « SAISON » de city-pages.js.
"use strict";
const fs = require("fs");
const path = require("path");
const VACANCES = require("./vacances-hiver.js"), CARNAVAL = require("./carnaval.js");
const DEPART = "pages-saison-depart.json", MAX_L = 12, PROCHES = 6;
const FETES = {
  noel: { nom: "Noël", de: "de Noël", debut: "11-01", fin: "12-26", suite: "01-31", quoi: "marchés et animations", des: "novembre", passe: (y) => "Noël " + y + " est passé." },
  halloween: { nom: "Halloween", de: "d’Halloween", debut: "10-10", fin: "11-01", suite: "", quoi: "soirées et sorties", des: "mi-octobre", passe: (y) => "Halloween " + y + " est passé." },
  // janvier à avril : une page seulement dans les villes où au moins 5 vraies sorties sont annoncées (city-pages.js), jamais avant
  "nuits-de-la-lecture": { nom: "Nuits de la lecture", de: "des Nuits de la lecture", debut: "01-02", fin: "01-31", suite: "", quoi: "lectures, contes et animations", des: "début janvier", passe: (y) => "Les Nuits de la lecture " + y + " sont passées.", test: /nuits? de la lecture/ },
  "carnaval": { nom: "Carnaval", de: "de carnaval", debut: "01-02", fin: "04-15", suite: "", quoi: "défilés, bals et animations", des: "début janvier", passe: (y) => "Le carnaval " + y + " est passé.", test: { test: CARNAVAL.vrai } },   // CARNAVAL : cavalcades comprises, sans « Le Carnaval des animaux »
  "saint-valentin": { nom: "Saint-Valentin", de: "de la Saint-Valentin", debut: "01-02", fin: "02-15", suite: "", quoi: "concerts, dîners et spectacles", des: "début janvier", passe: (y) => "La Saint-Valentin " + y + " est passée.", test: /(^|[^a-z])(saint|st)[ .-]{1,2}valentin/ },
  // vacances scolaires d'hiver : dates de la zone de chaque ville, sorties pour les enfants seulement (vacances-hiver.js)
  "vacances-d-hiver": { nom: "Vacances d’hiver", de: "des vacances d’hiver", debut: "01-02", fin: "03-07", suite: "", quoi: "que faire avec les enfants ?", des: "début janvier", passe: (y) => "Les vacances d’hiver " + y + " sont passées.",
    finie: (ici, y) => "Vacances d’hiver " + ici + " : celles de " + y + " sont passées", zone: true, test: VACANCES.pendant }
};
// fêtes de l'hiver : reconnues par le titre, sans les appels à exposants, bénévoles et stages de préparation
const HORS = /(^|[^a-z])(stages?|benevoles?|exposants?|candidatures?|preparation|repetitions?|reunion|annule|reporte|complet)/;
const plat = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const estDe = (fete, e, cle, today) => { if (FETES[fete].zone) return VACANCES.pendant(e, cle, today); const t = plat(e.title); return !e.isPlace && FETES[fete].test.test(t) && !HORS.test(t); };
const hiver = (today) => Object.keys(FETES).filter((f) => FETES[f].test && phase(f, today) === "saison").map((f) => ({ slug: f, label: FETES[f].nom, fete: true, long: today.slice(0, 4) + "-" + FETES[f].fin, test: (e, E) => estDe(f, e, E && E.key, today) })).filter((x) => x.slug !== "vacances-d-hiver" || VACANCES.DATES[today.slice(0, 4)]);
const cleTitre = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const prep = (nm) => (/^Le /.test(nm) ? "au " + nm.slice(3) : /^Les /.test(nm) ? "aux " + nm.slice(4) : "à " + nm);
// lieu court : sans signe en tête, et jamais coupé au milieu d'un mot
const court = (l) => { const t = String(l || "").replace(/^[\s/,;·-]+/, "").replace(/\s+/g, " ").trim(); return t.length < 60 ? t : t.slice(0, 60).replace(/\s+\S*$/, ""); };
const pl = (n, un, des) => n + " " + (n > 1 ? des : un);

// « saison », « suite » (la fête est passée, mais des sorties continuent) ou « attente »
function phase(fete, today, cle) {
  const F = FETES[fete], md = today.slice(5);
  if (F.zone && cle) { const v = VACANCES.de(cle, today); return v && md >= F.debut && today <= v.au ? "saison" : "attente"; }   // la saison finit avec les vacances de la zone
  if (md >= F.debut && md <= F.fin) return "saison";
  return F.suite && (md > F.fin || md <= F.suite) ? "suite" : "attente";
}
// dernier jour des sorties encore montrées après la fête
const finSuite = (fete, today) => { const F = FETES[fete]; return phase(fete, today) === "suite" ? (+today.slice(0, 4) + (today.slice(5) > F.fin ? 1 : 0)) + "-" + F.suite : ""; };

function lire(dossier) {
  const m = {}; for (const k of Object.keys(FETES)) m[k] = {};
  try { const d = JSON.parse(fs.readFileSync(path.join(__dirname, DEPART), "utf8")); for (const k of Object.keys(m)) Object.assign(m[k], d[k]); } catch (e) {}
  for (const k of Object.keys(m)) { try { Object.assign(m[k], JSON.parse(fs.readFileSync(path.join(dossier, k + ".json"), "utf8"))); } catch (e) {} }
  return m;
}
function ecrire(dossier, m) {
  for (const k of Object.keys(m)) if (Object.keys(m[k]).length) fs.writeFileSync(path.join(dossier, k + ".json"), "{\n" + Object.keys(m[k]).sort().map((s) => JSON.stringify(s) + ":" + JSON.stringify(m[k][s])).join(",\n") + "\n}\n");
}
// page normale écrite aujourd'hui : on ajoute ses titres à ceux déjà vus cette année (la liste raccourcit à l'approche de la fête)
function retenir(m, fete, { slug, name, key, dept }, sub, today, lieu) {
  const y = +today.slice(0, 4), a = m[fete][slug], l = a && a.y === y && Array.isArray(a.l) ? a.l.slice() : [], vus = new Set(l.map((x) => cleTitre(x[0])));
  for (const e of sub) { const c = cleTitre(e.title); if (l.length >= MAX_L) break; if (!c || vus.has(c)) continue; vus.add(c); l.push([String(e.title).slice(0, 120), court(lieu(e.place))]); }
  m[fete][slug] = Object.assign({ nom: name, cle: key }, dept ? { dept } : {}, { y, n: Math.max(sub.length, a && a.y === y ? a.n : 0), l });
}

// Pages des villes qui n'ont pas eu leur page normale aujourd'hui.
//   faites : adresses « ville/fete » déjà écrites ; ents : villes et communes ayant une page ; liveDe(fete, adresse, souvenir) : sorties de la fête encore à venir
function completer({ m, faites, ents, cities, coords, today, liveDe, autrement, nouvelAn, inscription, outils }) {
  const { shell, esc, km, itemsHtml, ldList, shortDate, write, SITE, OUT } = outils, urls = [], n = { encore: 0, passees: 0 };
  const pages = new Map(ents.map((E) => [E.slug, E]));
  for (const fete of Object.keys(FETES)) {
    const F = FETES[fete], an = +today.slice(0, 4), noms = Object.entries(m[fete] || {}).filter(([, s]) => s && s.nom && cities[s.cle] && Array.isArray(s.l) && s.l.length);
    for (const [slug, s] of noms) {
      if (faites.has(slug + "/" + fete)) continue;
      const ph = phase(fete, today, s.cle), ici = prep(s.nom), ville = cities[s.cle], live = liveDe(fete, slug, s), encore = live.length, vus = new Set(live.map((e) => cleTitre(e.title)));
      const passe = ph !== "saison", fin = encore ? live.map((e) => String(e.dateFin || e.dateEnd || e.date).slice(0, 10)).sort().pop() : "";
      const h1 = !passe ? F.nom + " " + an + " " + ici : encore ? F.nom + " " + ici + " : ce qui continue après " + F.nom : F.finie ? F.finie(ici, s.y) : F.nom + " " + ici + " : l’édition " + s.y + " est passée";
      const lead = !passe ? (encore ? pl(encore, "sortie", "sorties") + " " + F.de + " " + (encore > 1 ? "restent annoncées " : "reste annoncée ") + ici + "." : "Aucune sortie " + F.de + " annoncée " + ici + " en ce moment, à notre connaissance.") + " Cette page est mise à jour chaque jour."
        : "<strong>" + F.passe(s.y) + "</strong> " + (encore ? pl(encore, "sortie", "sorties") + " " + F.de + " " + (encore > 1 ? "continuent " : "continue ") + ici + " et autour. Vérifie les jours d’ouverture auprès de l’organisateur."
          : "Voici ce que tu peux faire " + ici + " maintenant. Les prochaines sorties " + F.de + " seront publiées ici à partir de " + F.des + ", dès qu’elles sont annoncées.");
      const A = autrement(s.cle, ville), can = SITE + "/" + OUT + "/" + slug + "/" + fete + "/", E = pages.get(slug), avant = s.y <= an ? s.l.filter((x) => !vus.has(cleTitre(x[0]))) : [];
      const na = passe && today.slice(5) > "12-26" ? nouvelAn(s.cle) : null;   // du 27 au 31 décembre, la suite logique est le réveillon
      const soiree = na ? "<p class=\"lead\"><a href=\"" + na.href + "\">Et pour le 31 décembre ? " + pl(na.n, "soirée", "soirées") + " " + esc(prep(ville)) + "</a></p>\n" : "";
      const c = coords[s.cle], proches = c ? noms.filter(([k, x]) => k !== slug && coords[x.cle]).map(([k, x]) => ({ k, x, d: km(c[0], c[1], coords[x.cle][0], coords[x.cle][1]) })).sort((a, b) => a.d - b.d || a.x.nom.localeCompare(b.x.nom, "fr")).slice(0, PROCHES) : [];
      const body = "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › " + (E ? "<a href=\"/" + OUT + "/" + slug + "/\">" + esc(s.nom) + "</a>" : esc(s.nom)) + "</p>\n<h1>" + esc(h1) + "</h1>\n<p class=\"lead\">" + lead.replace(/&(?!\w+;)/g, "&amp;") + "</p>\n" + soiree + A.haut +
        "<a class=\"cta\" href=\"/?ville=" + encodeURIComponent(s.cle) + "&amp;page=accueil\">Voir les sorties du moment</a>\n" +
        (encore ? "<h2>" + (passe ? "Encore à l’affiche" : "Les sorties " + F.de) + "</h2>\n" + itemsHtml(live, today, 30) : "") +
        (E && E.kind === "commune" ? "<p class=\"lead\"><a href=\"/" + OUT + "/" + slug + "/\">Toutes les sorties " + esc(ici) + "</a></p>\n" : "") + A.bas + inscription(s.cle, ville) +
        (avant.length ? "<h2>" + F.nom + " " + s.y + ", pour mémoire</h2>\n<p class=\"lead\">Ces sorties figuraient dans notre liste en " + s.y + ". Rien ne dit qu’elles reviendront.</p>\n<ul class=\"ny-avant\">\n" +
          avant.map(([t, l]) => "<li><b>" + esc(t) + "</b><small>" + esc(l || "") + "</small></li>").join("\n") + "\n</ul>\n" : "") +
        (proches.length ? "<h2>" + F.nom + " dans d’autres villes</h2>\n<ul class=\"cities\">\n" + proches.map(({ k, x }) => "<li><a href=\"/" + OUT + "/" + k + "/" + fete + "/\">" + esc(x.nom) + "</a></li>").join("\n") + "\n</ul>\n" : "");
      const title = (!passe ? F.nom + " " + an + " " + ici + " : " + F.quoi : encore ? F.nom + " " + ici + " : " + pl(encore, "sortie continue", "sorties continuent") + " après " + F.nom : F.nom + " " + ici + " : " + F.quoi) + " | Whazup";
      const desc = !passe ? "Les sorties " + F.de + " " + ici + ", mises à jour chaque jour." : F.passe(s.y) + " " + (encore ? pl(encore, "sortie", "sorties") + " " + F.de + " " + (encore > 1 ? "continuent " : "continue ") + ici + (fin ? ", la dernière jusqu’au " + shortDate(fin).replace(/^1 /, "1er ") : "") + "." : "Les sorties du moment " + ici + ", et la liste de " + s.y + " pour mémoire.");
      write(slug + "/" + fete, shell({ title, desc, canonical: can, body, ld: encore ? ldList(s.nom, live, F.nom + " à") : undefined }));
      urls.push({ u: can, p: encore >= 5 ? "0.6" : "0.4" }); n[encore ? "encore" : "passees"]++;
    }
  }
  return Object.assign(n, { urls });
}
// lien discret, en bas de la page de la ville, vers ses pages de fêtes gardées
function liensFetes(m, slug, { esc, OUT }) {
  const l = Object.keys(FETES).filter((f) => m[f] && m[f][slug]);
  return l.length ? "<p class=\"lead\"><small>Les fêtes " + (l.some((f) => FETES[f].zone) ? "et vacances " : "") + esc(prep(m[l[0]][slug].nom)) + " : " + l.map((f) => "<a href=\"/" + OUT + "/" + slug + "/" + f + "/\">" + FETES[f].nom + "</a>").join(" · ") + "</small></p>\n" : "";
}
module.exports = { FETES, estDe, hiver, phase, finSuite, lire, ecrire, retenir, completer, liensFetes, cleTitre, court };
