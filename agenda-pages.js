// Whazup — l'agenda complet de chaque ville : sorties/agenda/<ville>/, mois par mois (déc. 2026). Utilisé par sortie-pages.js.
// Les pages de ville montrent les sorties des 14 prochains jours : plus de la moitié des pages de sorties n'étaient reliées à aucune liste.
// Google les trouvait seulement par le plan du site, et un visiteur ne pouvait pas y arriver en cliquant.
// Une ligne simple par sortie (titre, date, lieu), sans photo : ces pages restent légères. Au plus PAR_PAGE sorties par page.
// Pour annuler : dans sortie-pages.js, retirer l'appel à agenda().
"use strict";
const fs = require("fs"), path = require("path"), A = require("./a-ville.js");
const PAR_PAGE = 300, MIN_GOOGLE = 5,   // un mois avec moins de 5 sorties : page gardée pour les visiteurs, pas proposée à Google
   MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

// villes : [{ nom, slug, pageVille (adresse ou ""), sorties: [{ titre, href, date, fin, lieu }] }]  →  adresses écrites
function agenda({ villes, today, longDate, esc, shell, SITE, OUT }) {
  const urls = [], base = "/" + OUT + "/agenda/", nb = (n) => n.toLocaleString("fr-FR") + " sortie" + (n > 1 ? "s" : "");
  const ecrire = (rel, o, google) => {
    const dir = path.join(OUT, "agenda", rel); fs.mkdirSync(dir, { recursive: true });
    const html = shell(Object.assign({ canonical: SITE + base + (rel ? rel + "/" : "") }, o));
    fs.writeFileSync(path.join(dir, "index.html"), google === false ? html.replace("<meta charset=\"utf-8\">", "<meta charset=\"utf-8\">\n<meta name=\"robots\" content=\"noindex,follow\">") : html);
    if (google !== false) urls.push(SITE + base + (rel ? rel + "/" : ""));
  };
  const ligne = (s) => "<li><a href=\"" + esc(s.href) + "\">" + esc(s.titre.slice(0, 110)) + "</a><small>" + esc((s.fin > s.date ? "jusqu’au " + longDate(s.fin) : longDate(s.date)) + (s.lieu ? " · " + s.lieu.slice(0, 60) : "")) + "</small></li>\n";
  const liste = (l) => "<ul class=\"plain agenda\">\n" + l.map(ligne).join("") + "</ul>\n";
  const nomMois = (m) => MOIS[+m.slice(5) - 1] + " " + m.slice(0, 4);
  const faites = villes.filter((v) => v.sorties.length).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  for (const v of faites) {
    const mois = new Map(), n = v.sorties.length;
    // une sortie déjà commencée est rangée dans le mois en cours
    for (const s of v.sorties.slice().sort((a, b) => a.date.localeCompare(b.date) || a.titre.localeCompare(b.titre, "fr"))) { const m = (s.date < today ? today : s.date).slice(0, 7); if (!mois.has(m)) mois.set(m, []); mois.get(m).push(s); }
    const fil = "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › " + (v.pageVille ? "<a href=\"" + esc(v.pageVille) + "\">" + esc(v.nom) + "</a>" : esc(v.nom)) + " › ";
    const retour = v.pageVille ? "<a class=\"cta\" href=\"" + esc(v.pageVille) + "\">Les sorties " + esc(A.a(v.nom)) + " cette semaine</a>\n" : "", desc = (quand, k) => nb(k) + " " + A.a(v.nom) + " et autour" + quand + ", avec la date et le lieu. Mis à jour chaque jour.";
    if (n <= PAR_PAGE) {
      ecrire(v.slug, { title: "Agenda des sorties " + A.a(v.nom) + " | Whazup", desc: desc("", n), body: fil + "Agenda</p>\n<h1>Agenda des sorties " + esc(A.a(v.nom)) + "</h1>\n<p class=\"lead\">" + esc(desc("", n)) + "</p>\n" + [...mois].map(([m, l]) => "<h2>" + esc(nomMois(m).replace(/^./, (c) => c.toUpperCase())) + "</h2>\n" + liste(l)).join("") + retour });
      continue;
    }
    const pages = [];
    for (const [m, l] of mois) for (let i = 0, k = 1, tot = Math.ceil(l.length / PAR_PAGE); i < l.length; i += PAR_PAGE, k++) pages.push({ rel: v.slug + "/" + m + (k > 1 ? "-" + k : ""), nom: nomMois(m) + (tot > 1 ? " (" + k + "/" + tot + ")" : ""), l: l.slice(i, i + PAR_PAGE) });
    const menu = (cur) => "<ul class=\"chips\">\n" + pages.map((p) => "<li><a" + (p === cur ? " class=\"on\"" : "") + " href=\"" + base + p.rel + "/\">" + esc(p.nom) + "</a></li>").join("\n") + "\n</ul>\n";
    ecrire(v.slug, { title: "Agenda des sorties " + A.a(v.nom) + ", mois par mois | Whazup", desc: desc("", n), body: fil + "Agenda</p>\n<h1>Agenda des sorties " + esc(A.a(v.nom)) + "</h1>\n<p class=\"lead\">" + esc(desc("", n)) + "</p>\n" + menu() + retour });
    for (const p of pages) ecrire(p.rel, { title: "Sorties " + A.a(v.nom) + " en " + p.nom + " | Whazup", desc: desc(" en " + p.nom, p.l.length), body: fil + "<a href=\"" + base + v.slug + "/\">Agenda</a></p>\n<h1>Sorties " + esc(A.a(v.nom)) + " en " + esc(p.nom) + "</h1>\n" + menu(p) + liste(p.l) + retour }, p.l.length >= MIN_GOOGLE);
  }
  if (faites.length) ecrire("", { title: "Agenda des sorties en France, ville par ville | Whazup", desc: "Toutes les sorties annoncées pour les deux prochains mois dans " + faites.length + " villes de France, mois par mois.",
    body: "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › Agenda</p>\n<h1>Agenda des sorties, ville par ville</h1>\n<ul class=\"cities\">\n" + faites.map((v) => "<li><a href=\"" + base + v.slug + "/\">" + esc(v.nom) + "</a></li>").join("\n") + "\n</ul>\n" });
  return urls;
}
module.exports = { agenda, PAR_PAGE, MIN_GOOGLE };
