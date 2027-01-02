// carnaval.js — les vrais carnavals (janv. 2027). Utilisé par pages-saison.js (pages « Carnaval à … ») et city-pages.js (page « Carnavals en France »).
//   - vrai(titre) : carnaval, cavalcade, corso, bataille de fleurs ; pas « Le Carnaval des animaux », le musée Carnavalet, une conférence, un loto ou un opéra ;
//   - fete(e) : défilé, bal ou fête de carnaval, sans les ateliers, spectacles, soirées de club et rendez-vous de bibliothèque ;
//   - page(...) : sorties/carnaval/, les carnavals du catalogue, jour par jour, avec la commune et le département. Même une fois la fête passée, l'adresse reste.
// Rien n'est inventé : la page ne montre que des sorties du catalogue, et dit qu'elle n'est pas complète. Testé par tests/carnaval.test.js
// Pour annuler : retirer les lignes « CARNAVAL » de city-pages.js et remettre l'ancien test dans pages-saison.js.
"use strict";
const plat = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").toLowerCase();
const OUI = /(^|[^a-z])(carnavals?|carnavalesques?|carnavalina|cavalcades?|corso (fleuri|nocturne|illumine|carnavalesque|d[eu]s?)|batailles? de fleurs)([^a-z]|$)/;
const PAS = /carnaval des animaux|carnaval de (la petite taupe|venise)|monsieur carnaval|carnavalet|cavalcade en coca[sz]ie|\b(conferences?|exposition|expo|s'expose|loto|opera|projection|cine|cin'|votez|voter|rencontre avec|dans tous ses etats|decoration de|tribune)\b/;
const PAS_FETE = /^contes?\b|^masques?\b|\bmon masque\b|\b(ateliers?|fabrication|rio|ressaca|art pour le dire|spectacles?|concert|jeux|glacon|animee?|djs?|baile|dancehall|nation|samba|barranquilla|brasil|pre.?carnaval|party|fiesta|salsa|loup garou|musee|chateau|ouverture du qg|petit carnavaleux|crepes?|p'tite vadrouille|ecole|patinoire|festival|coachellito|course des garcons|frenchys)\b/;
const vrai = (titre) => { const t = plat(titre); return OUI.test(t) && !PAS.test(t); };
const HORS = /(^|[^a-z])(stages?|benevoles?|exposants?|candidatures?|preparation|repetitions?|reunion|annule|reporte|complet)/;
const fete = (e) => { const t = plat(e.title); return !e.isPlace && vrai(e.title) && !HORS.test(t) && !PAS_FETE.test(t) && e.category !== "Expo" && (e.category !== "Soirée" || /\b(bals?|cavalcade|defile|enfants|carnavalesques?)\b/.test(t)); };
const MIN = 10, DEBUT = "01-02", FIN = "04-30", MAX = 300;

// commune écrite dans l'adresse, confirmée par la position (8 km au plus) ; sinon rien
function commune(e, { byName, nameKey, km, coords, cities }) {
  const segs = String(e.place || "").replace(/ (\d{5}) (?=\p{Lu})/gu, ", ").split(",").map((s) => s.trim()).filter(Boolean);
  for (const s of segs.reverse().slice(0, 3)) {
    const nom = s.replace(/^\d{5}\s*/, "").replace(/\s*\(?\d{2,5}\)?$/, "").replace(/\b(cedex|\d+e arrondissement)\b.*$/i, "").trim(), art = (/^(le |la |les |l['’])/i.exec(nom) || [""])[0];
    for (const [cle, debut] of [[nom, ""], [nom.slice(art.length), art]]) {   // « Les Mathes » s'écrit « Mathes » dans la liste officielle
      const l = (byName.get(nameKey(cle)) || []).map((c) => ({ c, d: e.lat && e.lng ? km(+e.lat, +e.lng, c[2], c[3]) : 1e9 })).sort((a, b) => a.d - b.d);
      if (l[0] && l[0].d <= 8) return debut ? [debut + l[0].c[0]].concat(l[0].c.slice(1)) : l[0].c;
    }
  }
  // « Centre ville, Centre ville » : la ville du site, si la sortie est bien chez elle (5 km au plus)
  const v = coords && coords[e.city], nom = v && cities[e.city], c = nom && e.lat && e.lng && km(+e.lat, +e.lng, v[0], v[1]) <= 5 ? (byName.get(nameKey(nom)) || []).map((x) => ({ x, d: km(v[0], v[1], x[2], x[3]) })).sort((a, b) => a.d - b.d)[0] : null;
  return c && c.d <= 8 ? c.x : null;
}
// sorties : toutes, de toutes les villes ; une même fête vue par deux villes voisines n'apparaît qu'une fois
function choisir(sorties, o) {
  const an = o.today.slice(0, 4), vus = new Set(), l = [];
  for (const e of sorties) {
    const fin = String(e.dateFin || e.dateEnd || e.date).slice(0, 10), long = (Date.parse(fin) - Date.parse(e.date)) / 864e5;
    if (!e.date || e.date < o.today || e.date > an + "-" + FIN || !fete(e) || long > 60 || (o.doute && o.doute(e))) continue;
    const c = commune(e, o); if (!c) continue;
    const t = plat(e.title).replace(new RegExp("\\b(de |d'|du |a )?(" + [an, plat(c[0]).replace(/[^a-z0-9]+/g, ".")].join("|") + ")\\b", "g"), " ").replace(/[^a-z0-9]+/g, " ").trim(), k = c[0] + c[1] + "|" + e.date + "|";
    if (vus.has(k + t) || (e.id && vus.has(e.id))) continue; vus.add(k + t); if (e.id) vus.add(e.id);
    l.push({ e, c });
  }
  return l.sort((a, b) => a.e.date.localeCompare(b.e.date) || (a.e.time || "99").localeCompare(b.e.time || "99") || a.c[0].localeCompare(b.c[0], "fr")).slice(0, MAX);
}
// rend { html, google } : hors saison, ou presque sans date, la page reste ouverte mais n'est pas proposée à Google
function page(sorties, o) {
  const { shell, esc, itemsHtml, shortDate, today, SITE, OUT, villes } = o, md = today.slice(5), saison = md >= DEBUT && md <= FIN, l = saison ? choisir(sorties, o) : [], ouverte = l.length >= MIN;
  const an = +today.slice(0, 4), can = SITE + "/" + OUT + "/carnaval/", jour = (d) => shortDate(d).replace(/^1 /, "1er "), lieux = new Set(l.map((x) => x.c[0] + x.c[1])).size;
  const ev = l.map(({ e, c }) => { const fin = String(e.dateFin || e.dateEnd || "").slice(0, 10); return Object.assign({}, e, { category: "Carnaval", __ou: c[0] + " (" + c[1] + ")" + (fin > e.date ? ", jusqu’au " + jour(fin) : "") }); });
  const liens = villes.length ? "<h2>Carnaval, ville par ville</h2>\n<ul class=\"cities\">\n" + villes.map((v) => "<li><a href=\"" + v.href + "\">" + esc(v.nom) + "</a></li>").join("\n") + "\n</ul>\n" : "";
  const fil = "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › Carnaval</p>\n", bas = "<a class=\"cta\" href=\"/" + OUT + "/\">Les sorties, ville par ville</a>\n";
  const html = ouverte ? shell({ canonical: can, title: "Carnaval " + an + " : " + l.length + " dates de défilés et cavalcades déjà annoncées | Whazup",
    desc: "Carnaval " + an + " : " + l.length + " défilés, cavalcades, bals et fêtes déjà annoncés dans " + lieux + " communes, du " + jour(ev[0].date) + " au " + jour(ev[ev.length - 1].date) + ". Dates, communes et horaires quand ils sont connus.",
    body: fil + "<h1>Carnaval " + an + " : les dates déjà annoncées</h1>\n<p class=\"lead\">" + l.length + " défilés, cavalcades, bals et fêtes dans " + lieux + " communes, jour par jour, avec le département. La liste grandit chaque jour mais n’est pas complète : si ton carnaval n’y est pas, sa date ne nous est pas encore connue. Vérifie l’horaire auprès de l’organisateur avant de partir.</p>\n" + liens + itemsHtml(ev, today, MAX) + bas })
    : shell({ canonical: can, title: "Carnaval : dates des défilés et cavalcades en France | Whazup", desc: "Les dates des carnavals en France, dès qu’elles sont annoncées.",
      body: fil + "<h1>Carnaval : les dates des défilés et cavalcades</h1>\n<p class=\"lead\">" + (saison ? "Peu de carnavals sont annoncés en ce moment." : "Les prochaines dates seront publiées ici à partir de début janvier, dès qu’elles sont annoncées.") + "</p>\n" + (ev.length ? itemsHtml(ev, today, MAX) : "") + liens + bas }).replace("<meta charset=\"utf-8\">", "<meta charset=\"utf-8\">\n<meta name=\"robots\" content=\"noindex,follow\">");
  return { html, google: ouverte, n: l.length, lieux, ev };
}
module.exports = { vrai, fete, commune, choisir, page };
