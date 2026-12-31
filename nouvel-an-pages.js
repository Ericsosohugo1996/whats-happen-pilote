// Whazup — pages « Nouvel An » lisibles par Google (une par ville + une page d'index), fabriquées par city-pages.js.
// Mêmes règles que le bandeau Nouvel An de l'accueil (nouvel-an.js) :
//   - le 31 décembre à partir de 17 h (ou heure inconnue), ou la nuit du 31 au 1er avant 6 h ;
//   - rubrique « Soirée » OU titre qui parle du réveillon / Nouvel An / Saint-Sylvestre… ;
//   - sans les annulés, sans les doublons (même titre le même jour) ;
//   - seulement les événements de la ville elle-même.
// Comme dans le navigateur, on passe d'abord la liste dans divers-rescue.js (annulés/reportés retirés, rubriques corrigées)
// puis dans dedupe.js (même sortie annoncée par deux robots). Ces deux fichiers sont LUS tels quels, jamais modifiés.
// Les données des robots (data/events/*.json) sont seulement lues.
// Pages écrites : sorties/<ville>/nouvel-an/ (une par ville ayant au moins 1 soirée le 31) et sorties/nouvel-an/ (index).
// Saison : du 15 novembre au 31 décembre. Le reste de l'année, chaque ville garde son adresse avec une page d'attente (attente()) :
// ce que l'on sait du prochain 31 décembre, la liste datée du dernier, puis le week-end, les rubriques et l'agenda de la ville.
// Mémoire : sorties/nouvel-an.json, { ville: { y, n, l: [[titre, lieu, repas]] } }, écrite chaque jour de la saison, relue avant que sorties/ soit refait.
// Pour tout retirer : enlever l'appel à nouvel-an-pages.js dans city-pages.js et supprimer ce fichier.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const NY = /reveillon|nouvel an|saint.?sylvestre|new.?year|\bnye\b|31 dec|nuit du 31|bonne annee|countdown|compte a rebours/;
const CANC = /(^|[^a-z])(annule[es]?|cancel(l)?ed)([^a-z]|$)/;
const REPAS = /menu|diner|repas|restaurant|brasserie|bistro|table\b|gastronom|cocktail dinatoire|buffet/;
const NOTE = "Programmes et tarifs à confirmer auprès des organisateurs.";
const DAYS_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const fold = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nFr = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// saison des pages et nuit visée, d'après la date du jour à Paris (AAAA-MM-JJ)
function season(today) {
  const m = +today.slice(5, 7), d = +today.slice(8, 10);
  return (m === 11 && d >= 15) || m === 12;
}
function nights(today) { const y = +today.slice(0, 4); return { d31: y + "-12-31", d1: (y + 1) + "-01-01", y }; }

// mêmes règles que nouvel-an.js : réveillon sur plusieurs jours qui a lieu le 31, « Réveillon » annoncé vers 16 h 30
const REC = require("./recurrence.js"), { limiteResa } = require("./jours-marche.js");
const { banque } = require("./photo-regles.js");
let auj = "";   // jour des pages, pour les réservations closes
const fermee = (e) => (/\bcomplet\b/i.test(e.title) || limiteResa(e, auj) ? 1 : 0);   // complet ou date limite passée : après les autres
const VUS = /^dt-43581c57-c89a-312d-bc07-21d2dc208a72$/;   // affiche regardée : « Carte à emporter » (Les 7, Tulle)
const EMPORTER = /a emporter/;   // un menu à emporter n'est pas une soirée
const PAS_SUR_PLACE = /\bmarches?\b|retransmission|marionnette/, TOT = /concert|\bbains?\b|baignade|atelier|\bcours\b|enfants?|dejeuner|\bmidi\b/;
const COMPLET = /\bcomplet\b|sold.?out/;
function plusieursJours(e, n) {
  const t = fold(e.title);
  if (VUS.test(e.id) || e.date >= n.d31 || (e.dateFin || e.dateEnd || "") < n.d31 || !NY.test(t) || PAS_SUR_PLACE.test(t) || (EMPORTER.test(fold(e.description)) && !/sur place/.test(fold(e.description))) || TOT.test(t)) return false;
  if (e.time && e.time < "16:00" && !REPAS.test(t)) return false;
  try { return REC.isOpenOn(e, n.d31); } catch (x) { return false; }
}
function isNY(e, n) {
  if (!e || e.isPlace || !e.date) return false;
  const h = String(e.time || ""), t = fold(e.title);
  if (CANC.test(t) || EMPORTER.test(t) && !/sur place/.test(t)) return false;
  if (!(e.category === "Soirée" || NY.test(t))) return false;
  if (COMPLET.test(t)) return false;   // déjà complet : pas proposé dans ces pages
  if (plusieursJours(e, n)) return true;
  if (e.date === n.d31 && h >= "16:00" && h < "17:00" && NY.test(t) && !TOT.test(t)) return true;
  if (e.date === n.d31) return !h || h >= "17:00";
  if (e.date === n.d1) return !!h && h < "06:00";
  return false;
}
const kindOf = (e) => (REPAS.test(fold(e.title)) ? "repas" : "fete");

// les filtres du navigateur (divers-rescue.js puis dedupe.js), chargés sans modification dans un bac à sable
function browserFilters() {
  const code = ["divers-rescue.js", "dedupe.js"].map((f) => new vm.Script(fs.readFileSync(f, "utf8"), { filename: f }));
  // un bac à sable neuf pour chaque ville (dedupe.js garde un cache qui dépend de la longueur de la liste)
  return (list) => {
    const ctx = { console: { log() {}, warn() {}, error() {} }, __list: list };
    ctx.window = ctx;
    vm.createContext(ctx);
    vm.runInContext("var allEvents = function () { return __list; };", ctx);
    for (const c of code) c.runInContext(ctx);
    return vm.runInContext("allEvents()", ctx);
  };
}

// sorties saisies à la main (SEED_EVENTS de app.js), comme dans le navigateur
function readSeed() {
  try {
    const src = fs.readFileSync("app.js", "utf8");
    const a = src.indexOf("const SEED_EVENTS = ["), b = src.indexOf("\n];", a);
    if (a < 0 || b < 0) return [];
    const out = vm.runInNewContext("(" + src.slice(a + "const SEED_EVENTS = ".length, b + 2) + ")", {});
    return Array.isArray(out) ? out : [];
  } catch (e) { console.log("nouvel-an : SEED_EVENTS illisible, ignoré :", e.message); return []; }
}

// soirées du 31 d'une ville (même calcul que items() de nouvel-an.js)
function itemsFor(key, n, filters, seed) {
  let list = [];
  try { list = JSON.parse(fs.readFileSync(path.join("data", "events", key + ".json"), "utf8")); } catch (e) { list = []; }
  if (!Array.isArray(list)) list = [];
  list = list.filter((e) => !(e && /openagenda\.com\/randodate\//i.test(e.link || "")));   // annonces en série masquées, comme sur le site
  const mine = seed.filter((e) => e && e.city === key).concat(list).map((e) => Object.assign({}, e));
  const seen = new Set();
  return filters(mine).filter((e) => {
    if (!isNY(e, n)) return false;
    if (e.city && e.city !== key) return false;
    const k = String(e.title).toLowerCase().replace(/[^a-z0-9]+/g, "") + "|" + e.date;
    if (seen.has(k)) return false; seen.add(k); return true;
  }).map((e) => (e.date < n.d31 ? Object.assign({}, e, { date: n.d31, time: "" }) : e)).sort((a, b) => {
    const real = (e) => (e.photo && !e.photoGeneric ? 0 : 1);
    return fermee(a) - fermee(b) || (a.date + (a.time || "18:00")).localeCompare(b.date + (b.time || "18:00")) || (real(a) - real(b)) || String(a.title).localeCompare(String(b.title), "fr");
  });
}

function dayName(iso) { const d = new Date(iso + "T12:00:00Z"); return DAYS_FR[d.getUTCDay()]; }
function longDate(iso) { const d = new Date(iso + "T12:00:00Z"); return DAYS_FR[d.getUTCDay()] + " " + (d.getUTCDate() === 1 ? "1er" : d.getUTCDate()) + " " + MONTHS_FR[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
const prep = (nm) => (/^Le /.test(nm) ? "au " + nm.slice(3) : /^Les /.test(nm) ? "aux " + nm.slice(4) : "à " + nm);
const placeOf = (e) => REC.lieu(e.place).slice(0, 70);
// commune tirée de l'adresse (« …, 47150 Monflanquin, France » → Monflanquin), affichée si ce n'est pas la ville elle-même
function townOf(e) {
  const segs = String(e.place || "").split(",").map((x) => x.trim()).filter((x) => x && !/^france$/i.test(x));
  for (let i = segs.length - 1; i >= 1; i--) { const m = segs[i].match(/^\d{5}\s+(.+)$/); if (m) return m[1].replace(/\s+cedex.*$/i, "").trim(); }
  const last = segs.length > 1 ? segs[segs.length - 1] : "";
  return last && !/\d/.test(last) && last.length < 40 ? last : "";
}
const sameTown = (a, b) => fold(a).replace(/[^a-z]/g, "") === fold(b).replace(/[^a-z]/g, "");
// prix : seulement s'il y a un montant ou « gratuit / payant / entrée libre » (pas « Billetterie en ligne »)
function priceOf(e) {
  const p = String(e.price || "").replace(/\s+/g, " ").trim();
  if (!p || /voir sur place|non pr/i.test(p)) return "";
  if (!/\d|gratuit|payant|entr[ée]e libre|libre participation|prix libre/i.test(p)) return "";
  if (p.length <= 50) return p;
  const cut = p.slice(0, 50), sp = cut.lastIndexOf(" ");
  return (sp > 30 ? cut.slice(0, sp) : cut).replace(/[\s,;:·-]+$/, "") + "…";
}

// image de la carte : seulement l'affiche ou la photo donnée par l'organisateur (jamais une illustration, une banque d'images
// ou la photo d'un autre lieu) ; sinon un dessin de fête, clairement un dessin
function photoOf(e) {
  const u = String(e.photo || "");
  if (!/^https:\/\/[^\s"'<>]+$/.test(u) || e.photoGeneric) return "";
  if (/pexels|unsplash|pixabay|wikimedia|wikipedia/i.test(u) || /illustration|pexels|unsplash|pixabay/i.test(e.photoCredit || "") || banque(e)) return "";
  return u;
}
// adresse envoyée aux amis : la mini-page de la sortie (partage-pages.js), pour que WhatsApp montre son affiche, son titre et sa date.
// Mêmes sorties que dans share-event.js ; les autres (saisies à la main) gardent l'adresse de leur fiche.
function shareHref(e, key) {
  return /^(oa|dt|tm|sg|pq|onoel|pfidee|nice|pbroc)-[\w.-]+$/.test(e.id) ? "/sorties/e/" + e.id + "?v=" + encodeURIComponent(e.city || key) : "/?ev=" + encodeURIComponent(e.id) + "&amp;v=" + encodeURIComponent(e.city || key);
}
function cardHtml(e, meta, key) {
  const u = photoOf(e), t = esc(String(e.title).slice(0, 120)), repas = kindOf(e) === "repas";
  const href = e.page || "/?ev=" + encodeURIComponent(e.id) + "&amp;v=" + encodeURIComponent(e.city || key);   // la page de la sortie s'affiche tout de suite, et le retour ramène à la liste ; sinon, sa fiche dans l'application
  const cr = u && e.photoCredit ? "<span class=\"ny-cr\">" + esc(String(e.photoCredit).slice(0, 60)) + "</span>" : "";
  return "<li class=\"ny-card\"><div class=\"ny-im" + (repas ? " r" : "") + "\" aria-hidden=\"true\"><i>" + (repas ? "🍽️" : "🎆") + "</i>" +
    (u ? "<img src=\"" + esc(u) + "\" alt=\"\" loading=\"lazy\" decoding=\"async\" referrerpolicy=\"no-referrer\" onerror=\"this.parentNode.classList.add('ko')\">" : "") + cr + "</div>" +
    "<div class=\"ny-tx\"><b><a class=\"ny-go\" href=\"" + href + "\">" + t + "</a></b><small>" + esc(meta) + "</small>" + (limiteResa(e, auj) ? "<small><b>" + esc(limiteResa(e, auj)) + "</b> : appelle avant d’y aller</small>" : "") +
    "<div class=\"ny-bt\"><span class=\"ny-see\" aria-hidden=\"true\">Voir la soirée</span><button type=\"button\" class=\"ny-sh\" data-u=\"" + shareHref(e, key) + "\" data-t=\"" + t + "\" aria-label=\"Envoyer à mes amis : " + t + "\">Envoyer</button></div></div></li>\n";
}
const CARD_CSS = "<style>.ny-list{align-items:stretch}.ny-card{position:relative;display:flex;flex-direction:column;padding:0;overflow:hidden}" +
  ".ny-im{position:relative;aspect-ratio:4/3;overflow:hidden;background:radial-gradient(circle at 30% 20%,#3b3f9a,#14122B 70%);display:flex;align-items:center;justify-content:center}.ny-im.r{background:radial-gradient(circle at 30% 20%,#a8752a,#2a1a3a 72%)}.ny-im i{font-style:normal;font-size:54px;line-height:1}" +
  ".ny-im img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 35%;margin:0;border-radius:0;aspect-ratio:auto}#autour{scroll-margin-top:96px}.ny-im.ko img,.ny-im.ko .ny-cr{display:none}.ny-cr{position:absolute;right:0;bottom:0;max-width:90%;padding:2px 8px;font-size:11px;line-height:1.5;color:#fff;background:rgba(11,13,36,.72);border-radius:8px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".ny-tx{display:flex;flex-direction:column;flex:1;padding:14px 16px 16px}.ny-go{color:inherit;text-decoration:none}.ny-go::after{content:\"\";position:absolute;inset:0;border-radius:18px}.ny-go:focus-visible{outline:0}.ny-card:focus-within{border-color:#5B5CF0}" +
  ".ny-bt{display:flex;gap:9px;margin-top:auto;padding-top:14px}.ny-see,.ny-sh{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 15px;border-radius:12px;font:700 15px/1.2 'Inter',system-ui,sans-serif}.ny-see{flex:1;background:var(--ink);color:#fff}" +
  ".ny-sh{position:relative;z-index:1;border:1px solid var(--line);background:#fff;color:var(--ink);cursor:pointer}.ny-sh.big{min-height:54px;font-size:16px;padding:0 22px;border-radius:15px;margin:10px 0 6px 9px}.ny-sh:focus-visible{outline:3px solid #5B5CF0;outline-offset:2px}@media(max-width:480px){.ny-sh.big{margin-left:0;width:100%}.cta.ny-w{display:flex;justify-content:center}}</style>\n";
const shareAll = (can, ou) => "<button type=\"button\" class=\"ny-sh big\" data-u=\"" + esc(can) + "\" data-t=\"" + esc("Les soirées du 31 décembre " + ou) + "\">Envoyer la liste à mes amis</button>\n";

// lieu affiché, avec la commune si ce n'est pas la ville elle-même
function lieuDe(e, name) {
  const town = townOf(e), pl = placeOf(e);
  return town && !sameTown(town, name) && !fold(pl).includes(fold(town)) ? (pl ? pl + " (" + town + ")" : town) : pl;
}
function listHtml(list, n, name, key) {
  let html = "<ul class=\"ny-list\">\n";
  for (const e of list) {
    const when = e.date === n.d1 ? "nuit du 31 au 1er, " + e.time.replace(":", "h") : e.time ? e.time.replace(":", "h") : "horaire : voir avec l'organisateur";
    const meta = [when, lieuDe(e, name), priceOf(e)].filter(Boolean).join(" · ");
    html += cardHtml(e, meta, key);
  }
  return html + "</ul>\n";
}

// Page peu fournie (moins de PEU soirées) : on montre aussi les soirées des villes proches, à part, avec leur commune et la distance.
// 60 km d'abord ; 100 km seulement s'il y en a trop peu. Au plus 4 par ville, pour ne pas remplir la page avec une seule grande ville.
const PEU = 5, PROCHE = 60, LOIN = 100, MAX_AUTOUR = 12, MAX_PAR_VILLE = 4;
function autourDe(C, all, coords, km) {
  const c = coords[C.key]; if (!c || C.it.length >= PEU) return [];
  const cle = (e) => fold(e.title).replace(/[^a-z0-9]+/g, ""), vus = new Set(C.it.flatMap((e) => [e.id, cle(e)])), l = [];
  for (const x of all) {
    const v = coords[x.key]; if (x === C || !v || km(c[0], c[1], v[0], v[1]) > LOIN + 40) continue;
    for (const e of x.it) {
      const la = parseFloat(e.lat), ln = parseFloat(e.lng), sur = isFinite(la) && isFinite(ln) && km(v[0], v[1], la, ln) < 60;   // position absente ou aberrante : celle de la ville
      l.push({ e, x, ville: townOf(e) || ((sur && km(v[0], v[1], la, ln) > 4 ? "vers " : "") + x.name), d: sur ? km(c[0], c[1], la, ln) : km(c[0], c[1], v[0], v[1]) });
    }
  }
  l.sort((a, b) => fermee(a.e) - fermee(b.e) || a.d - b.d || String(a.e.title).localeCompare(String(b.e.title), "fr"));
  const prendre = (max) => {
    const pris = new Set(vus), par = {}, out = [];
    for (const o of l) {
      const k = cle(o.e);
      if (o.d > max || pris.has(o.e.id) || pris.has(k) || (par[o.x.key] || 0) >= MAX_PAR_VILLE || out.length >= MAX_AUTOUR) continue;
      pris.add(o.e.id); pris.add(k); par[o.x.key] = (par[o.x.key] || 0) + 1; out.push(o);
    }
    return out;
  };
  const pres = prendre(PROCHE);
  return pres.length >= 4 ? pres : prendre(LOIN);
}
function autourHtml(l, n, name) {
  let html = "<h2 id=\"autour\">Autour " + esc(/^Les? /.test(name) ? prep(name).replace(/^au /, "du ").replace(/^aux /, "des ") : (/^[AEIOUYÉÈÊÎÂ]/i.test(name) ? "d’" : "de ") + name) + " (" + l.length + ")</h2>\n" +
    "<p class=\"lead\"><small>Distances à vol d’oiseau : par la route, c’est souvent plus long.</small></p>\n<ul class=\"ny-list\">\n";
  for (const { e, x, d, ville } of l) {
    const when = e.date === n.d1 ? "nuit du 31 au 1er, " + e.time.replace(":", "h") : e.time ? e.time.replace(":", "h") : "horaire : voir avec l'organisateur";
    html += cardHtml(e, ["📍 " + ville + ", à environ " + Math.max(1, Math.round(d)) + " km", when, placeOf(e), priceOf(e)].filter(Boolean).join(" · "), x.key);
  }
  return html + "</ul>\n";
}

// Après le 31, ou avant : le week-end, les rubriques et l'agenda de la ville. l : { slug, name, weekend, themes, agenda } (city-pages.js), seulement des pages qui existent.
// Ville sans page « ce week-end » : celle de la ville la plus proche (40 km au plus), avec la distance.
const VOISINE = 40;
function autrement(C, { coords, km, liensDe, OUT, attente }) {
  const lien = (href, t) => "<li><a href=\"/" + OUT + "/" + href + "/\">" + esc(t) + "</a></li>";
const jour = (iso) => longDate(iso).replace(/ \d{4}$/, ""), mois = (iso) => jour(iso).split(" ").pop();
  // « du vendredi 25 au dimanche 27 décembre »
  const span = (w) => (w.du === w.au ? jour(w.du) : "du " + (mois(w.du) === mois(w.au) ? jour(w.du).replace(/ \S+$/, "") : jour(w.du)) + " au " + jour(w.au));
  const l = liensDe(C.key), li = []; let w = l && l.weekend, ou = C.name, slug = l && l.slug, loin = 0;
  if (!w && coords[C.key]) {
    const c = coords[C.key];
    for (const x of Object.keys(coords).filter((k) => k !== C.key).map((k) => ({ k, d: km(c[0], c[1], coords[k][0], coords[k][1]) })).filter((x) => x.d <= VOISINE).sort((a, b) => a.d - b.d)) {
      const v = liensDe(x.k); if (v && v.weekend) { w = v.weekend; slug = v.slug; ou = v.name; loin = Math.max(1, Math.round(x.d)); break; }
    }
  }
  if (w) li.push(lien(slug + "/ce-week-end", "Ce week-end" + (loin ? " " + prep(ou) : "") + " (" + w.n + ")"));
  if (l) {
    li.push(lien(l.slug, "Toutes les sorties " + prep(C.name)));
    for (const t of l.themes) li.push(lien(l.slug + "/" + t.slug, t.label));
    if (l.agenda) li.push(lien("agenda/" + l.slug, attente ? "L’agenda des prochains mois" : "L’agenda de janvier et après"));
  }
  if (!li.length) return { haut: "", bas: "" };
  return {
    haut: w ? "<p class=\"lead\"><a href=\"/" + OUT + "/" + slug + "/ce-week-end/\">Et ce week-end ? " + w.n + " sorties " + esc(prep(ou)) + (loin ? ", à environ " + loin + " km" : "") + "</a> <small>(" + esc(span(w)) + ")</small></p>\n" : "",
    bas: "<h2>" + (attente ? "En ce moment " : "Avant et après le réveillon ") + esc(prep(C.name)) + "</h2>\n<ul class=\"cities\">\n" + li.join("\n") + "\n</ul>\n"
  };
}

// ----- Hors saison : page d'attente de chaque ville, à la même adresse -----
const MEMOIRE = "nouvel-an.json", MAX_MEMOIRE = 20;
const MIN_GOOGLE = 5;   // moins de 5 soirées la dernière fois : page gardée pour les visiteurs, mais pas proposée à Google (trop peu de contenu)
const PAS_GOOGLE = (html) => html.replace("<meta charset=\"utf-8\">", "<meta charset=\"utf-8\">\n<meta name=\"robots\" content=\"noindex,follow\">");
function lireMemoire(dossier) { try { return JSON.parse(fs.readFileSync(path.join(dossier, MEMOIRE), "utf8")) || {}; } catch (e) { return {}; } }
function ecrireMemoire(dossier, m) {
  if (Object.keys(m).length) fs.writeFileSync(path.join(dossier, MEMOIRE), "{\n" + Object.keys(m).sort().map((k) => JSON.stringify(k) + ":" + JSON.stringify(m[k])).join(",\n") + "\n}\n");
}
const souvenir = (C, n) => ({ y: n.y, n: C.it.length, l: C.it.slice(0, MAX_MEMOIRE).map((e) => [String(e.title).slice(0, 120), lieuDe(e, C.name), kindOf(e) === "repas" ? 1 : 0]) });

// C : { key, name, slug } ; m : souvenir de cette ville. Ni prix, ni horaire, ni lien vers les soirées passées : ils ne valent plus.
function attente(C, m, n, { hasMain, coords, km, liensDe, inscription, OUT, canonical }) {
  const ou = prep(C.name), nuit = longDate(n.d31), saison = n.d31.slice(0, 4) + "-11-15";
  const A = liensDe ? autrement(C, { coords, km, liensDe, OUT, attente: true }) : { haut: "", bas: "" };
  const ouverte = n.today < saison;
  const nb = m.n > 1 ? m.n + " soirées" : "1 soirée";
  const body = "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › <a href=\"/" + OUT + "/nouvel-an/\">Nouvel An</a> › " +
    (hasMain(C.key) ? "<a href=\"/" + OUT + "/" + C.slug + "/\">" + esc(C.name) + "</a>" : esc(C.name)) + "</p>\n" +
    "<h1>Nouvel An " + (n.y + 1) + " " + esc(ou) + " : les soirées du 31 décembre</h1>\n" +
    "<p class=\"lead\">" + (ouverte ? "Le programme du " + nuit + " sera publié sur cette page à partir de mi-novembre, dès que les organisateurs l’annoncent."
      : "Aucune soirée annoncée " + esc(ou) + " pour le " + nuit + ", à notre connaissance. Cette page est mise à jour chaque jour.") + "</p>\n" + A.haut +
    "<a class=\"cta\" href=\"/?ville=" + encodeURIComponent(C.key) + "&amp;page=accueil\">Voir les sorties du moment</a>\n" +
    "<h2>Le 31 décembre " + m.y + ", pour mémoire</h2>\n<p class=\"lead\">" + nb + (m.n > 1 ? " figuraient dans notre liste. Elles sont passées" : " figurait dans notre liste. Elle est passée") + " : rien ne dit qu’on les retrouvera au prochain réveillon.</p>\n" +
    "<ul class=\"ny-avant\">\n" + m.l.map(([t, l, r]) => "<li><b>" + esc(t) + "</b><small>" + esc([r ? "Réveillon ou dîner" : "", l].filter(Boolean).join(" · ")) + "</small></li>").join("\n") + "\n</ul>\n" +
    (m.n > m.l.length ? "<p class=\"lead\"><small>Et " + (m.n - m.l.length) + " autre" + (m.n - m.l.length > 1 ? "s" : "") + ".</small></p>\n" : "") +
    (inscription ? inscription(C.key, C.name) : "") + A.bas + "<p class=\"lead\"><a href=\"/" + OUT + "/nouvel-an/\">Le Nouvel An dans toutes les villes</a></p>\n";
  return { canonical, body, title: "Nouvel An " + (n.y + 1) + " " + ou + " : les soirées du 31 décembre | Whazup",
    desc: (ouverte ? "Le programme du 31 décembre " + n.y + " " + ou + " sera publié ici à partir de mi-novembre." : "Les soirées du 31 décembre " + n.y + " " + ou + ", dès qu’elles sont annoncées.") +
      " En attendant : " + (m.n > 1 ? "les soirées" : "la soirée") + " du 31 décembre " + m.y + " et les sorties du moment." };
}

// statut de l'événement pour Google : « annulé » ou « reporté » seulement si le titre le dit, sinon « prévu »
function statusOf(e) {
  const t = String((e && e.title) || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\bannule(e|s|es)?\b|\bcancel(l)?ed\b/.test(t)) return "https://schema.org/EventCancelled";
  if (/\breporte(e|s|es)?\b|\bpostponed\b/.test(t)) return "https://schema.org/EventPostponed";
  return "https://schema.org/EventScheduled";
}
function ld(name, list, n, canonical) {
  return {
    "@context": "https://schema.org", "@type": "ItemList", name: "Soirées du Nouvel An " + prep(name), url: canonical,
    numberOfItems: list.length,
    itemListElement: list.slice(0, 20).map((e, i) => ({
      "@type": "ListItem", position: i + 1,
      item: {
        "@type": "Event", name: String(e.title).slice(0, 110),
        startDate: e.date + (e.time ? "T" + e.time : ""),
        eventStatus: statusOf(e),
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: { "@type": "Place", name: placeOf(e) || name, address: String(e.place || name).slice(0, 160) }
      }
    }))
  };
}

// recherche de la page d'index (ville ou village, ou position) : animée par sorties-nouvel-an.js ; masquée sans JavaScript
const FINDER = "<div id=\"ny-find\" hidden><label for=\"ny-q\">Ta ville ou ton village</label><div class=\"ny-row\"><input id=\"ny-q\" type=\"search\" placeholder=\"Ex. : Lyon, Annecy, Cassel…\" autocomplete=\"off\" enterkeyhint=\"search\"><button type=\"button\" id=\"ny-geo\">📍 Près de moi</button></div><div id=\"ny-res\" aria-live=\"polite\"></div></div>\n";

// image montrée quand on partage la page (Facebook, WhatsApp…) : partage/nouvel-an/<ville>.jpg, sinon celle de la France entière
function shareImg(slug) { const f = "partage/nouvel-an/" + slug + ".jpg"; return fs.existsSync(f) ? f : fs.existsSync("partage/nouvel-an/france.jpg") ? "partage/nouvel-an/france.jpg" : undefined; }
const withSize = (html, img) => (img ? html.replace(/(<meta property="og:image" content="[^"]*">)/, "$1\n<meta property=\"og:image:width\" content=\"1200\">\n<meta property=\"og:image:height\" content=\"630\">\n<meta name=\"twitter:card\" content=\"summary_large_image\">") : html);

// Point d'entrée, appelé par city-pages.js.
//   cities : { clé: nom } (CITIES de app.js) ; slugOf(clé) : adresse de la ville (ou null) ; hasMain(clé) : la ville a-t-elle une page « Sorties » ;
//   pageDe(e) : adresse de la page de la sortie, ou vide ; inscription(clé, nom) : place du formulaire de l'email du jeudi ;
//   coords : { clé: [lat, lng] } ; shell, write, SITE, OUT, today : outils de city-pages.js.
// Rend { urls, pages: { clé: nombre } }.
function build({ cities, slugOf, hasMain, coords, shell, write, SITE, OUT, today, km, liensDe, memoire, pageDe, inscription }) {
  auj = today;
  const n = Object.assign(nights(today), { today }), mem = Object.assign({}, memoire), urls = [], pages = {};
  const idxCan = SITE + "/" + OUT + "/nouvel-an/";
  // villes sans soirée à montrer, mais dont la page Nouvel An existe déjà : page d'attente
  const attendre = () => {
    const l = [];
    for (const key of Object.keys(mem)) {
      const slug = !pages[key] && cities[key] && Array.isArray(mem[key].l) && mem[key].l.length ? slugOf(key) : null; if (!slug) continue;
      const C = { key, name: cities[key], slug }, canonical = SITE + "/" + OUT + "/" + slug + "/nouvel-an/", google = mem[key].n >= MIN_GOOGLE;
      const html = shell(attente(C, mem[key], n, { hasMain, coords, km, liensDe, inscription, OUT, canonical }));
      write(slug + "/nouvel-an", google ? html : PAS_GOOGLE(html));
      if (google) urls.push({ u: canonical, p: "0.4" });
      l.push(C);
    }
    return l.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  };
  if (!season(today)) {
    const l = attendre(), page = shell({
      title: "Nouvel An : les soirées du 31 décembre, ville par ville | Whazup",
      desc: "Les soirées du 31 décembre ville par ville, à partir de mi-novembre.",
      canonical: idxCan,
      body: "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › Nouvel An</p>\n<h1>Nouvel An : les soirées du 31 décembre</h1>\n" +
        "<p class=\"lead\">Les soirées du prochain 31 décembre seront listées ici ville par ville à partir de mi-novembre, dès que les organisateurs les annoncent.</p>\n" +
        "<a class=\"cta\" href=\"/" + OUT + "/\">Voir les sorties par ville</a>\n" +
        (l.length ? "<h2>Ville par ville</h2>\n<ul class=\"cities\">\n" + l.map((x) => "<li><a href=\"/" + OUT + "/" + x.slug + "/nouvel-an/\">" + esc(x.name) + "</a></li>").join("\n") + "\n</ul>\n" : "")
    });
    write("nouvel-an", l.length ? page : PAS_GOOGLE(page));   // sans aucune ville à montrer : pas dans Google
    if (l.length) urls.unshift({ u: idxCan, p: "0.5" });
    console.log("nouvel-an : hors saison, pages d'attente :", l.length, "· proposées à Google :", urls.length);
    return { urls, pages };
  }
  const filters = browserFilters(), seed = readSeed();
  const per = {};
  for (const key of Object.keys(cities)) {
    const it = itemsFor(key, n, filters, seed);
    const slug = it.length ? slugOf(key) : null;
    if (slug) { per[key] = { key, name: cities[key], slug, it }; pages[key] = it.length; }
  }
  const all = Object.values(per);
  for (const C of all) mem[C.key] = souvenir(C, n);
  if (pageDe) for (const C of all) for (const e of C.it) e.page = pageDe(e);
  ecrireMemoire(OUT, mem);
  const updated = longDate(today).replace(/^\S+ /, "");   // « 17 décembre 2026 »
  const nightLong = longDate(n.d31);                       // « jeudi 31 décembre 2026 »
  for (const C of all) {
    const { key, name, slug, it } = C;
    const N = it.length, fete = it.filter((e) => kindOf(e) === "fete"), repas = it.filter((e) => kindOf(e) === "repas");
    const nNight = it.filter((e) => e.date === n.d1).length;
    const can = SITE + "/" + OUT + "/" + slug + "/nouvel-an/";
    const cta = "/?ville=" + encodeURIComponent(key) + "&amp;page=accueil";
    const sw = N > 1 ? "soirées" : "soirée";
    const autour = autourDe(C, all, coords, km), plus = autour.length ? " et " + autour.length + " autour" : "";
    let near = "";
    const c = coords[key];
    if (c) {
      const nb = all.filter((x) => x !== C && coords[x.key]).map((x) => ({ x, d: km(c[0], c[1], coords[x.key][0], coords[x.key][1]) }))
        .sort((a, b) => a.d - b.d).slice(0, 6);
      if (nb.length) near = "<h2>Nouvel An dans les villes proches</h2>\n<ul class=\"cities\">\n" + nb.map(({ x }) => "<li><a href=\"/" + OUT + "/" + x.slug + "/nouvel-an/\">" + esc(x.name) + " (" + x.it.length + ")</a></li>").join("\n") + "\n</ul>\n";
    }
    const outside = it.filter((e) => { const t = townOf(e); return t && !sameTown(t, name); }).length;
    const lead = N + " " + sw + " " + prep(name) + (outside ? " et autour" : "") + " le " + nightLong +
      (repas.length ? ", dont " + repas.length + " réveillon" + (repas.length > 1 ? "s" : "") + " ou dîner" + (repas.length > 1 ? "s" : "") : "") +
      (nNight ? " ; " + nNight + " commence" + (nNight > 1 ? "nt" : "") + " dans la nuit du 31 au 1er" : "") +
      ". Liste établie à partir des sorties rassemblées par Whazup, mise à jour le " + updated + ".";
    const suite = autour.length ? "<p class=\"lead\"><a href=\"#autour\">+ " + autour.length + " soirée" + (autour.length > 1 ? "s" : "") + " à moins de " + (autour.some((o) => o.d > PROCHE) ? LOIN : PROCHE) + " km</a></p>\n" : "";
    const apres = liensDe ? autrement(C, { coords, km, liensDe, OUT }) : { haut: "", bas: "" };
    let body = "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › <a href=\"/" + OUT + "/nouvel-an/\">Nouvel An</a> › " +
      (hasMain(key) ? "<a href=\"/" + OUT + "/" + slug + "/\">" + esc(name) + "</a>" : esc(name)) + "</p>\n" +
      "<h1>Nouvel An " + (n.y + 1) + " " + esc(prep(name)) + " : les soirées du 31 décembre</h1>\n" +
      "<p class=\"lead\">" + esc(lead) + "</p>\n" + suite + "<p class=\"lead\"><small>" + esc(NOTE) + "</small></p>\n" + CARD_CSS +
      "<a class=\"cta ny-w\" href=\"" + cta + "\">Voir sur Whazup</a>\n" + shareAll(can, prep(name)) + apres.haut;
    const mail = inscription ? inscription(key, name) : "";   // entre les deux listes, sinon après : sur une longue page, le bas se voit peu
    if (fete.length && repas.length) {
      body += "<h2>Soirées, concerts, spectacles (" + fete.length + ")</h2>\n" + listHtml(fete, n, name, key) + mail +
        "<h2>Réveillons et dîners (" + repas.length + ")</h2>\n" + listHtml(repas, n, name, key);
    } else body += "<h2>" + (N > 1 ? "Les soirées" : "La soirée") + " du 31 décembre</h2>\n" + listHtml(it, n, name, key) + mail;
    if (autour.length) body += autourHtml(autour, n, name);
    body += apres.bas + "<p class=\"lead\"><small>" + esc(NOTE) + " Horaires et prix tels qu'annoncés ; « voir avec l'organisateur » quand l'heure n'est pas donnée.</small></p>\n" +
      "<a class=\"cta\" href=\"" + cta + "\">Voir sur Whazup</a>\n" + near +
      "<p class=\"lead\"><a href=\"/" + OUT + "/nouvel-an/\">Le Nouvel An dans toutes les villes</a></p>\n" +
      "<script defer src=\"/sorties-partage.js\"></script>\n";
    const img = shareImg(slug);
    write(slug + "/nouvel-an", withSize(shell({ image: img,
      title: "Nouvel An " + (n.y + 1) + " " + prep(name) + " : " + N + " " + sw + (plus || " le 31 décembre") + " | Whazup",
      desc: "Réveillon de la Saint-Sylvestre " + prep(name) + " : " + N + " " + sw + plus + " le 31 décembre " + n.y +
        (repas.length ? ", dont " + repas.length + " réveillon" + (repas.length > 1 ? "s" : "") + " ou dîner" + (repas.length > 1 ? "s" : "") : "") +
        ". Horaires, lieux et prix quand ils sont connus. Mis à jour chaque jour.",
      canonical: can, body, ld: ld(name, it, n, can)
    }), img));
    urls.push({ u: can, p: "0.7" });
  }
  attendre();
  // page d'index
  const byAlpha = all.slice().sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const byCount = byAlpha.slice().sort((a, b) => b.it.length - a.it.length).slice(0, 10);
  const li = (x) => "<li><a href=\"/" + OUT + "/" + x.slug + "/nouvel-an/\">" + esc(x.name) + " (" + x.it.length + ")</a></li>";
  const total = all.reduce((s, x) => s + x.it.length, 0);
  const imgFr = shareImg("france");
  write("nouvel-an", withSize(shell({ image: imgFr,
    title: "Nouvel An " + (n.y + 1) + " : les soirées du 31 décembre partout en France | Whazup",
    desc: "Où fêter le Nouvel An ? " + nFr(total) + " soirées le 31 décembre " + n.y + " partout en France, ville par ville. Horaires, lieux et prix quand ils sont connus.",
    canonical: idxCan,
    body: "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › Nouvel An</p>\n<h1>Nouvel An " + (n.y + 1) + " : les soirées du 31 décembre, ville par ville</h1>\n" +
      "<p class=\"lead\">" + nFr(total) + " soirées déjà trouvées pour le " + nightLong + ", partout en France (mise à jour le " + updated + "). Tape ta ville ou ton village.</p>\n" + CARD_CSS + FINDER +
      "<p class=\"lead\"><small>" + esc(NOTE) + "</small></p>\n" +
      shareAll(idxCan, "partout en France") + "<div id=\"ny-all\"><h2>Le plus de choix</h2>\n<ul class=\"cities\">\n" + byCount.map(li).join("\n") + "\n</ul>\n" +
      "<h2>Toutes les villes, de A à Z</h2>\n<ul class=\"cities\">\n" + byAlpha.map(li).join("\n") + "\n</ul></div>\n" +
      "<script>window.NY_V=" + JSON.stringify(byAlpha.filter((x) => coords[x.key]).map((x) => [x.name, x.slug, x.it.length, +coords[x.key][0].toFixed(3), +coords[x.key][1].toFixed(3)])).replace(/</g, "\\u003c") + "</script>\n<script defer src=\"/sorties-nouvel-an.js\"></script>\n<script defer src=\"/sorties-partage.js\"></script>\n"
  }), imgFr));
  urls.unshift({ u: idxCan, p: "0.8" });
  console.log("nouvel-an : pages de villes :", all.length, "· soirées :", total);
  return { urls, pages };
}

module.exports = { build, lireMemoire, ecrireMemoire, autourDe, autrement, isNY, itemsFor, nights, season, browserFilters, readSeed };
