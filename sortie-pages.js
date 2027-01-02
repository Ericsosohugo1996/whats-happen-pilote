// Whazup — une vraie page par sortie, lisible par Google : sorties/evenement/<titre>-<code>.html, dans toute la France.
// Lancé par city-pages.js, qui vide et refait « sorties/ » chaque nuit et relie ses listes à ces pages.
// - Une seule page par sortie : même titre + même lieu = même page, avec toutes ses dates. L'adresse ne dépend pas de la date, elle ne change donc pas chaque nuit.
// - Pas de page quand on n'a rien d'utile à dire (ni vraie description, ni billetterie avec horaire) : dans les listes, la sortie ouvre alors sa fiche dans l'application.
// - Rien n'est inventé : prix ou horaire inconnu, on l'écrit ; date de début incertaine, on ne donne pas de balise Event à Google.
// - Photo : la même que sur la fiche (règles de partage-pages.js). Photo d'illustration : pas de photo.
// Les mini-pages de partage (sorties/e/) ne changent pas.
// POUR ANNULER : dans city-pages.js, remplacer l'appel à build() par « new Map() », et retirer sorties/sitemap.xml de robots.txt.
const SAISIES = require("./saisies.js");
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const A = require("./a-ville.js");   // « à Lyon », « au Havre »
const GOOGLE = require("./titre-google.js");   // titre court pour Google : la ville et la date toujours lisibles
const TITRES = require("./titres-clairs.js");   // TITRES : « Marché » devient « Marché – Kilstett »
const REC = require("./recurrence.js"), MARCHES = require("./jours-marche.js");
const { image, lecteur } = require("./partage-pages.js");
const FINIES = require("./pages-finies.js"), { agenda } = require("./agenda-pages.js");

const DIR = "evenement", JOURS = 60, MAX_DATES = 12, MAX_AUTRES = 3;
const SERIE = /openagenda\.com\/randodate\//i;
const VIDE = /^(source : datatourisme|événement importé depuis datatourisme|billetterie : [^\n]{1,90}$)/i;
const COUPES = [160, 200, 255, 300, 400, 500];   // longueurs auxquelles les sources coupent leurs textes (voir fiche-texte.js)

const plat = (s) => String(s || "").replace(/[\u{1D400}-\u{1D7FF}]/gu, (c) => c.normalize("NFKC")).replace(/\s+/g, " ").trim();   // fausses lettres « 𝗚𝗥𝗔𝗦 » : illisibles pour Google et les lecteurs d'écran
function texte(e) {
  const brut = String(e.description || "");
  let t = plat(brut.replace(/<[^>]*>/g, " ").replace(/!?\[([^\]\n]*)\]\([^)\s]*\)/g, "$1").replace(/[*_#\\]{1,}/g, "")).replace(/^[.\s…]+/, "");
  t = t.replace(/\.?\s*(…|\.{3,})$/, "…");
  if (VIDE.test(t)) return "";
  t = t.replace(/\s*Pensez à vérifier (la date|les horaires) avant de vous déplacer.*$/i, "").trim();
  if (t.length > 60 && !/[.!?…»")\]]$/.test(t) && COUPES.some((c) => brut.length <= c && brut.length >= c - 4)) t = t.replace(/\s+\S*$/, "").replace(/[\s,;:(–-]+$/, "") + "…";   // jamais un mot ou une adresse coupés en deux
  return t;
}

async function build({ communeDe, inscrire, cities, coords, citySlug, today, addDays, longDate: longue, km, slugify, nameKey, titleKey, venueOf, offerOf, statusOf, endDateOf, skipReason, esc, clip, isUrl, shell, SITE, OUT, avant }) {
  const longDate = (d) => longue(d).replace(/ 1 /, " 1er ") + (d >= addDays(today, 300) && !/\b20\d\d$/.test(longue(d)) ? " " + String(d).slice(0, 4) : "");   // loin : l'année est dite (voir recurrence.js)
  const robots = lecteur(), lire = async (key) => SAISIES.ajouter(key, await robots(key).catch(() => null), today);   // SAISIES : sorties saisies à la main
  const last = addDays(today, JOURS), byId = new Map();
  for (const key of Object.keys(cities)) {
    let l; try { l = await lire(key); } catch (e) { continue; }
    for (const e of Array.isArray(l) ? l : []) {
      if (!e || !e.id || !e.title || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || "") || !venueOf(e) || SERIE.test(e.link || "") || skipReason(e) || e.date > last) continue;
      if ((e.dateFin || e.dateEnd || e.date) < today || (e.date < today && !(e.dateFin || e.dateEnd))) continue;
      const c = coords[key], d = c && e.lat && e.lng ? km(c[0], c[1], e.lat, e.lng) : 1e9, vu = byId.get(e.id);
      if (!vu || d < vu.d) byId.set(e.id, { e, key, d });   // sortie présente dans plusieurs villes : rattachée à la plus proche
    }
  }

  // même titre et même lieu = une seule page. Le nom de la ville ne compte pas : « Bourse du Travail Lyon » = « Bourse du Travail »
  const salle = (x) => { const v = nameKey(venueOf(x.e)), c = nameKey(cities[x.key]); return v.replace(new RegExp("\\b" + c + "\\b", "g"), " ").replace(/\s+/g, " ").trim() || v; };
  const groups = new Map();
  for (const x of [...byId.values()].sort((a, b) => (a.e.date + (a.e.time || "99") + a.e.id).localeCompare(b.e.date + (b.e.time || "99") + b.e.id))) {
    const t = titleKey(x.e.title) || nameKey(x.e.title);
    // titre trop vague (« Concert », « Brocante ») : deux dates peuvent être deux sorties différentes, on compare aussi le texte
    const k = t + "|" + salle(x) + "|" + x.key + (t.split(" ").length < 3 ? "|" + nameKey(texte(x.e)).slice(0, 40) : "");
    if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x);
  }
  const pages = [], link = new Map();
  for (const [k, l] of groups) {
    const best = l.slice().sort((a, b) => texte(b.e).length - texte(a.e).length)[0], desc = texte(best.e), x = l[0], e = x.e;
    if (desc.length < 60 && !(e.time && isUrl(e.link) && /^(ticketmaster|shotgun)$/.test(e.source))) continue;
    const slug = (slugify(e.title).slice(0, 70).replace(/-[^-]*$/, (m) => (slugify(e.title).length > 70 ? "" : m)) || "sortie") + "-" + crypto.createHash("sha1").update(k).digest("hex").slice(0, 8);
    const ph = l.find((y) => image(y.e)), p = { slug, l, e, key: x.key, desc, photo: ph ? image(ph.e) : "", credit: ph ? plat(ph.e.photoCredit) : "" };
    pages.push(p);
    for (const y of l) link.set(y.e.id, { href: "/" + OUT + "/" + DIR + "/" + slug, photo: p.photo });
  }

  const parVille = new Map();
  for (const p of pages) { if (!parVille.has(p.key)) parVille.set(p.key, []); parVille.get(p.key).push(p); }
  const hm = (h) => (/^\d\d:\d\d$/.test(h || "") && h !== "00:00" ? +h.slice(0, 2) + " h" + (h.slice(3) === "00" ? "" : " " + h.slice(3)) : "");
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const finDe = (e) => e.dateFin || e.dateEnd || "";
  fs.mkdirSync(path.join(OUT, DIR), { recursive: true });
  // titre pour Google ; deux pages au même titre (même atelier dans deux médiathèques) : le lieu les départage
  const dateDe = ({ e, l }) => { const j = [...new Set(l.map((y) => y.e.date))].sort(), fin = l.map((y) => finDe(y.e) || y.e.date).sort().pop();
    return l.some((y) => finDe(y.e) > y.e.date) ? "jusqu’au " + longDate(fin) : j.length > 1 ? "du " + longDate(j[0]) + " au " + longDate(j[j.length - 1]) : longDate(e.date); };
  // la vraie commune (commune-fiche.js) : « Molsheim », jamais la grande ville voisine à sa place ; la grande ville est rappelée si tout tient
  const ouEst = (p) => { const quoi = plat(TITRES.clair(p.e)), v = cities[p.key]; return communeDe ? communeDe(p.e, p.key, quoi) : { nom: v, grande: "", dit: nameKey(quoi).includes(nameKey(v)) }; };
  const pourGoogle = (p, lieu, entier) => {
    const quoi = plat(TITRES.clair(p.e)), o = p.ou, faire = (ville) => GOOGLE.titre({ quoi, ville: TITRES.commune(p.e) || o.dit ? "" : ville, quand: dateDe(p), lieu, entier });
    const long = o.grande ? faire(o.nom + " (" + o.grande + ")") : ""; return long && long.length <= GOOGLE.MAX && !long.includes("…") ? long : faire(o.nom);
  };
  for (const p of pages) { p.ou = ouEst(p); p.google = pourGoogle(p); }
  // d'abord le nom complet, puis le lieu, puis les deux : on garde ce qui rend chaque titre du groupe unique
  const groupe = new Map(); for (const p of pages) { if (!groupe.has(p.google)) groupe.set(p.google, []); groupe.get(p.google).push(p); }
  for (const g of groupe.values()) if (g.length > 1) for (const [avecLieu, entier] of [[0, 1], [1, 0], [1, 1]]) {
    const t = g.map((p) => pourGoogle(p, avecLieu ? plat(venueOf(p.e)) : "", entier));
    if (new Set(t).size === g.length || avecLieu && entier) { g.forEach((p, i) => { p.google = t[i]; }); break; }
  }
  for (const p of pages) {
    const { e, l } = p, ville = cities[p.key], vs = citySlug[p.key], fin = l.map((y) => finDe(y.e) || y.e.date).sort().pop(), long = l.some((y) => finDe(y.e) > y.e.date), recur = REC.hasRecurrence(e);
    const dates = [...new Set(l.map((y) => y.e.date + "|" + (y.e.time || "")))].sort().map((s) => s.split("|"));
    const court = long ? "jusqu’au " + longDate(fin) : dates[0][0] !== dates[dates.length - 1][0] ? "du " + longDate(dates[0][0]) + " au " + longDate(dates[dates.length - 1][0]) : longDate(e.date);
    const meme = new Set(dates.map((d) => d[0])).size === 1;
    const h = hm(e.time) || hm(e.horaires && e.horaires.debut);
    // plusieurs jours : une ligne par fiche, car un même spectacle peut avoir un autre horaire certains jours (dimanche à 16 h)
    const ligne = (v) => { const f = finDe(v), hv = hm(v.time) || hm(v.horaires && v.horaires.debut), r = REC.hasRecurrence(v) ? REC.label(v, today) : ""; return (f > v.date ? r || "Jusqu’au " + longDate(f) : maj(longDate(v.date))) + (hv ? " · " + hv : ""); };
    const lignes = long ? [...new Set(l.map((y) => ligne(y.e)))] : [];
    const quand = long ? lignes.slice(0, MAX_DATES).map((t) => "<li>" + esc(t) + "</li>").join("")
      : dates.slice(0, MAX_DATES).map((d) => "<li>" + esc(maj(longDate(d[0]))) + (hm(d[1]) ? " · " + hm(d[1]) : "") + "</li>").join("") + (dates.length > MAX_DATES ? "<li>et " + (dates.length - MAX_DATES) + " autres dates</li>" : "");
    const inconnus = l.length === 1 ? MARCHES.joursInconnus(e) : "", limite = MARCHES.limiteResa(e, today);
    const venue = venueOf(e), adresse = plat(String(e.place).split(",").map((x) => x.trim()).filter((x) => x && x !== venue && !venue.startsWith(x + " ") && !(/^\d/.test(venue) && venue.endsWith(" " + x))).join(", "));
    const prix = /\d|gratuit|libre/i.test(e.price || "") ? plat(e.price) : "";
    const app = "/?ev=" + encodeURIComponent(e.id) + "&v=" + encodeURIComponent(e.city || p.key) + "&d=" + e.date;
    const url = SITE + "/" + OUT + "/" + DIR + "/" + p.slug, vUrl = vs ? "/" + OUT + "/" + vs + "/" : "";
    // autres sorties de la ville : d'abord la même catégorie, puis les dates les plus proches
    const autres = parVille.get(p.key).filter((q) => q !== p && !TITRES.complet(q.e)).map((q) => ({ q, s: (q.e.category === e.category ? 0 : 20) + (q.photo ? 0 : 5) + Math.abs(Date.parse(q.e.date) - Date.parse(e.date)) / 864e5 }))
      .sort((a, b) => a.s - b.s || a.q.slug.localeCompare(b.q.slug)).slice(0, MAX_AUTRES).map((x) => x.q);
    const site = isUrl(e.link) ? new URL(e.link).hostname.replace(/^www\./, "") : "";

    const body = "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a>" + (vs ? " › <a href=\"" + vUrl + "\">" + esc(ville) + "</a>" : " › " + esc(ville)) + "</p>\n" +
      "<h1 class=\"ev\">" + esc(plat(TITRES.clair(e))) + "</h1>\n<div class=\"fiche\">\n" +
      (p.photo ? "<figure><img src=\"" + esc(p.photo) + "\" width=\"1200\" height=\"630\" alt=\"" + esc(plat(TITRES.clair(e))) + "\" fetchpriority=\"high\">" + (p.credit ? "<figcaption>" + (/^(photo|image|©)/i.test(p.credit) ? "" : "Photo : ") + esc(p.credit) + "</figcaption>" : "") + "</figure>\n" : "") +
      "<div class=\"infos\"><span class=\"tag\">" + esc(e.category || "Sortie") + "</span>\n<h2>Quand ?</h2>\n<ul class=\"plain\">" + quand + (h || dates.some((d) => hm(d[1])) || recur ? "" : "<li>Horaire : voir avec l’organisateur</li>") + (inconnus ? "<li>" + esc(inconnus) + "</li>" : "") + (limite ? "<li>" + esc(limite) + " : appelle l’organisateur avant d’y aller</li>" : "") + "</ul>\n" +
      "<h2>Où ?</h2>\n<p><b>" + esc(venue) + "</b>" + (adresse ? "<br>" + esc(adresse) : "") + (e.lat && e.lng ? "<br><a rel=\"noopener\" href=\"https://www.openstreetmap.org/?mlat=" + Number(e.lat) + "&amp;mlon=" + Number(e.lng) + "#map=17/" + Number(e.lat) + "/" + Number(e.lng) + "\">Voir sur la carte</a>" : "") + "</p>\n" +
      (l.every((y) => TITRES.complet(y.e)) ? "<p><b>Complet, selon l’organisateur.</b> Vérifie avant de te déplacer : une place peut se libérer.</p>\n" : "") +
      (prix || e.category !== "Marché" ? "<h2>Tarif</h2>\n<p>" + (prix ? esc(prix) : "Non précisé : à vérifier auprès de l’organisateur.") + "</p>\n" : "") +   // un marché n'a pas de billet d'entrée : comme dans l'appli
      "<a class=\"cta\" href=\"" + esc(app) + "\">J’y vais : trajet et infos sur Whazup</a>" + partager("On y va ? " + plat(TITRES.clair(e)) + ", " + court + (!long && meme && h ? " à " + h : ""), esc) + (site ? "\n<p class=\"src\"><a rel=\"nofollow noopener\" href=\"" + esc(e.link) + "\">" + (/^(ticketmaster|shotgun)$/.test(e.source) ? "Billetterie" : "Page de l’événement") + " (" + esc(site) + ")</a></p>" : "") + (isUrl(e.billetterie) ? "\n<p class=\"src\"><a rel=\"nofollow noopener\" href=\"" + esc(e.billetterie) + "\">Billetterie (" + esc(new URL(e.billetterie).hostname.replace(/^www\./, "")) + ")</a></p>" : "") + "</div>\n</div>\n" +
      (p.desc ? "<h2>À propos</h2>\n<p class=\"lead\">" + esc(p.desc) + "</p>\n" : "") +
      (autres.length ? "<h2>D’autres sorties " + esc(A.a(ville)) + "</h2>\n<ul>\n" + autres.map((q) => carte({ esc, href: "/" + OUT + "/" + DIR + "/" + q.slug, photo: q.photo, tag: q.e.category || "Sortie", titre: plat(TITRES.clair(q.e)), meta: maj(finDe(q.e) > q.e.date ? "jusqu’au " + longDate(finDe(q.e)) : longDate(q.e.date)) + " · " + venueOf(q.e).slice(0, 60) })).join("") + "</ul>\n" : "") + (inscrire ? inscrire(p.key, ville) : inscription(p.key, ville, esc)) +
      (vs ? "<a class=\"cta\" href=\"" + vUrl + "\">Toutes les sorties " + esc(A.a(ville)) + "</a>\n" : "") +
      "<p class=\"src\">Un événement peut être modifié ou annulé : vérifie auprès de l’organisateur avant de te déplacer.</p>\n" + FINIES.marque({ fin, v: p.key, ids: l.map((y) => y.e.id).slice(0, 12) });

    // Google : une balise Event seulement si la date de début est sûre (les robots avancent la date des événements déjà commencés)
    const debut = long && finDe(e) > e.date && e.dateDebut && e.dateDebut < today ? e.dateDebut : e.date, sur = !(long && debut === today), graph = [];
    const miettes = [["Sorties", SITE + "/" + OUT + "/"]].concat(vs ? [[ville, SITE + vUrl]] : [], [[plat(TITRES.clair(e)), url]]);
    graph.push({ "@type": "BreadcrumbList", itemListElement: miettes.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m[0], item: m[1] })) });
    if (sur) for (const y of (long ? [l[0]] : l).slice(0, MAX_DATES)) {
      const v = y.e, o = { "@type": "Event", name: plat(TITRES.clair(v)), url, startDate: (long ? debut : v.date) + (!long && hm(v.time) ? "T" + v.time : ""), eventStatus: statusOf(v), eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: { "@type": "Place", name: venue, address: { "@type": "PostalAddress", streetAddress: adresse || venue, addressCountry: "FR" } } };
      const pc = String(v.place).match(/\b\d{5}\b/); if (pc) o.location.address.postalCode = pc[0];
      const lo = commune(v.place, ville, v.source) || (p.ou.sure ? p.ou.nom : ""); if (lo) o.location.address.addressLocality = lo;
      if (v.lat && v.lng) o.location.geo = { "@type": "GeoCoordinates", latitude: Number(v.lat), longitude: Number(v.lng) };
      const end = long ? finDe(v) : endDateOf(v); if (end) o.endDate = end;
      if (p.desc) o.description = clip(p.desc, 300); if (p.photo) o.image = [p.photo];
      const of = offerOf(v); if (of) o.offers = TITRES.complet(v) ? { ...of, availability: "https://schema.org/SoldOut" } : of;
      graph.push(o);
    }
    const ou = TITRES.commune(e) || (p.ou.dit || nameKey(venue).includes(nameKey(p.ou.nom))) && !p.ou.grande ? "" : p.ou.nom + (p.ou.grande ? ", près " + A.de(p.ou.grande) : "");
    fs.writeFileSync(path.join(OUT, DIR, p.slug + ".html"), shell({
      title: p.google,
      desc: clip(maj(court) + (meme && h && lignes.length < 2 ? " à " + h : "") + ", " + venue + (ou ? " (" + ou + ")" : "") + ". " + (prix ? clip(prix, 40).replace(/[.\s]+$/, "") + ". " : "") + p.desc, 158),
      canonical: url, body, ld: { "@context": "https://schema.org", "@graph": graph }, image: p.photo || undefined
    }));
  }
  // sorties terminées ou retirées depuis la nuit dernière : une page utile pendant 30 jours, au lieu d'une erreur
  if (avant && avant.size) {
    const versPage = new Map(); for (const { e } of byId.values()) { const h = link.get(e.id); if (h) for (const id of [e.id].concat(e.anciensIds || [])) versPage.set(String(id), h.href); }
    const prochaines = new Map([...parVille].map(([k, ps]) => [k, ps.filter((q) => q.e.date >= today).sort((a, b) => (a.photo ? 0 : 1) - (b.photo ? 0 : 1) || a.e.date.localeCompare(b.e.date) || a.slug.localeCompare(b.slug))]));
    const n = FINIES.ecrire({ avant, faites: new Set(pages.map((p) => p.slug)), versPage, parVille: prochaines, cities, citySlug, today, addDays, longDate, esc, clip, shell, SITE, OUT, dossier: path.join(OUT, DIR), base: "/" + OUT + "/" + DIR + "/",
      carte: (q) => carte({ esc, href: "/" + OUT + "/" + DIR + "/" + q.slug, photo: q.photo, tag: q.e.category || "Sortie", titre: plat(TITRES.clair(q.e)), meta: maj(finDe(q.e) > q.e.date ? "jusqu’au " + longDate(finDe(q.e)) : longDate(q.e.date)) + " · " + venueOf(q.e).slice(0, 60) }) });
    console.log("pages gardées 30 jours :", JSON.stringify(n));
  }
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n" +
    pages.map((p) => "  <url><loc>" + SITE + "/" + OUT + "/" + DIR + "/" + p.slug + "</loc></url>").sort().join("\n") + "\n</urlset>\n");
  console.log("pages de sorties :", pages.length, "· avec photo :", pages.filter((p) => p.photo).length, "· sorties lues :", byId.size, "· villes :", parVille.size);
  // l'agenda complet de chaque ville : chaque page de sortie est reliée à au moins une liste
  link.agenda = agenda({ villes: [...parVille].map(([k, ps]) => ({ nom: cities[k], slug: citySlug[k] || slugify(cities[k]), pageVille: citySlug[k] ? "/" + OUT + "/" + citySlug[k] + "/" : "",
    sorties: ps.map((p) => ({ titre: plat(TITRES.clair(p.e)), href: "/" + OUT + "/" + DIR + "/" + p.slug, date: p.e.date, fin: finDe(p.e), lieu: venueOf(p.e) })) })), today, longDate, esc, shell, SITE, OUT });
  console.log("pages d'agenda :", link.agenda.length);
  return link;
}

// carte d'une liste : photo (petite version), catégorie, titre cliquable, date et lieu
function vignette(u) { return /^https:\/\/wsrv\.nl\//.test(u) ? u.replace("&w=1200&h=630", "&w=480&h=252").replace("&output=jpg&q=78", "&output=webp&q=70") : u; }
function carte({ esc, href, photo, tag, titre, meta }) {
  return "<li class=\"lien\">" + (photo ? "<img loading=\"lazy\" src=\"" + esc(vignette(photo)) + "\" width=\"480\" height=\"252\" alt=\"\">" : "") + "<span class=\"tag\">" + esc(tag) + "</span><b><a href=\"" + esc(href) + "\">" + esc(String(titre).slice(0, 110)) + "</a></b>" + (meta ? "<small>" + esc(meta) + "</small>" : "") + "</li>\n";
}
// « Envoyer à mes amis » (sorties-partage.js ; l'adresse envoyée est celle de la page) et place du formulaire « Reçois ton week-end » (inscription-ville.js, vide tant qu'il est éteint)
const partager = (t, esc) => "<button type=\"button\" class=\"wz-sh\" data-t=\"" + esc(t) + "\">Envoyer à mes amis</button>";
const inscription = (cle, nom, esc) => "<div id=\"wz-mail\" data-v=\"" + esc(cle) + "\" data-n=\"" + esc(nom) + "\"></div>\n";
// commune écrite dans l'adresse (« 75003 Paris », « …, Lyon ») ; rien si elle n'y est pas : la ville de la page peut être à 30 km
function commune(place, ville, source) {
  const t = String(place || ""), m = /\b\d{5},?\s+([A-ZÀ-ÖØ-ÞŒ][A-Za-zÀ-ÿŒœ'’ -]{1,44}?)\s*(?:cedex\b.*)?(?:,|\(|$)/i.exec(t);
  if (m && !/\d/.test(m[1])) return m[1].trim();
  const fin = t.split(",").map((x) => x.trim()).pop();
  if (source === "datatourisme" && t.includes(",") && /^[A-ZÀ-ÖØ-ÞŒ][^\d:]{1,44}$/.test(fin)) return fin;   // DATAtourisme : « adresse, Commune »
  return ville && fin.toLowerCase() === String(ville).toLowerCase() ? ville : "";
}
module.exports = { commune, build, carte, texte, partager, inscription };
