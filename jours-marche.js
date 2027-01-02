// jours-marche.js — jour d'ouverture des marchés (déc. 2026). La même règle pour les pages Google (city-pages.js) et pour l'appli (market-days.js).
// Problème : beaucoup de marchés arrivent avec une période (01/01 → 31/12) et sans leur jour. Le robot leur donne alors la date du jour,
// et la page affichait « Aujourd'hui vendredi » pour un marché dont le texte dit « tous les mardis ».
// Règle (demande d'Eric, 25/12/2026) : ne jamais déduire un jour sans preuve suffisante.
//   - PREUVE : le titre ou la description de l'organisateur dit « tous les mardis », « chaque mardi », « marché du mardi », « le mardi matin »,
//     « du mardi au samedi »… Le marché n'est alors annoncé qu'aux jours écrits dans ce texte.
//   - Texte qui se contredit ou qui dépend du mois, de la saison, d'une fermeture, d'un « premier samedi du mois »… : pas de preuve.
//   - Pas de preuve : le marché reste, avec « jour à vérifier », après les sorties sûres du même jour.
//   - La source donne un jour et son texte un autre : « jour à vérifier » aussi.
//   - Marchés de Noël, périodes de moins de deux semaines, jours déjà donnés par la source : inchangés.
//   - Le 1er janvier, le 1er mai et le 25 décembre : « jour férié : à vérifier ». Aussi pour les expositions et autres sorties d'une semaine ou plus,
//     annoncées d'après leurs jours habituels (30/12/2026), sauf si la source donne ce jour précis ou si l'organisateur parle de ce jour-là.
// Les données des robots ne sont pas modifiées. Pour annuler dans les pages Google : retirer les lignes « MARCHÉS » de city-pages.js.
(function () {
"use strict";
const REC = typeof module !== "undefined" && module.exports ? require("./recurrence.js") : window.WzRecurrence;
if (!REC) return;
const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’`]/g, "'");
const J = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], N = "(?:" + J.join("|") + ")s?";
const LISTE = N + "(?:(?: matins?)?(?:,| et| ou| &| et le| et les|, le|, les)? " + N + ")*", MOMENT = "(?: ?:)? (?:matins?|apres-midis?|soirs?|en matinee|de \\d|a partir de|des \\d)";
const PREUVES = [
  "(?:tous les|toutes les semaines,? les?|chaque|chaque semaine,? les?) " + LISTE,          // tous les mardis et vendredis, chaque samedi
  "marches?(?: [a-z'-]+){0,3} (?:du|des|le|les) " + LISTE + "(?! (?:\\d|1er))",             // marché du samedi, marché de producteurs le mercredi
  "(?:les?|du|:|-|\\.|\\()? ?" + LISTE + MOMENT,                                             // le vendredi matin, les samedis de 8h
  "du " + N + " au " + N + "(?! \\d)",
  // écrits sans « tous les » (31/12/2026) : « Marché de Pithiviers - Samedi », « Marché de Parthenay (samedi) », « Marché hebdomadaire de Luçon : mercredi et samedi »
  "marches?(?: [a-z'-]+){0,7} ?(?:-|:|\\() ?" + LISTE + "(?: matins?| apres-midis?| soirs?)?(?= ?(?:\\)|\\.|$))",
  // « Les mercredis et samedis, le marché s'anime », « se tient le mardi toute l'année » ; « le mardi 6 janvier » est une date, pas un jour de marché
  "(?:^|\\. ?)les? " + LISTE + "(?: ?\\.|, (?:venez|le marche)|(?: \\(\\d+ exposants\\))? (?:pour un marche|toute l'annee))",
  "(?:marche|marches)[^.]{0,60} (?:se tient|a lieu|ont lieu) (?:le|les|chaque) " + LISTE + "(?= ?(?:\\.|,|toute|sur|$))"
].map((s) => new RegExp("(?:^|[^a-z])(?:" + s + ")(?![a-z])"));
// rythmes et exceptions qu'on ne sait pas lire à coup sûr
const DOUTE = new RegExp([
  "tous les jours", "chaque jour", "tlj", "7 ?j", "quotidien", "sept jours", "toute la semaine",
  "(?:premiers?|1ers?|deuxiemes?|seconds?|2e(?:me)?s?|troisiemes?|3e(?:me)?s?|quatriemes?|4e(?:me)?s?|derniers?)(?: et [a-z0-9]+)? " + N, "du mois", "par mois", "mensuel", "bimensuel", "sur deux", "sur 2", "quinzaine", N + " (?:im)?pairs?",
  "ferme(?:e|es|ture)? (?:les? )?" + N, "sauf (?:les? )?" + N, "excepte (?:les? )?" + N, "hors " + N,
  "supplementaire", "vacances", "moins important", "petit marche le", "(?:commerces|magasins|boutiques) [^.]{0,40}" + N,
  "(?:de|d'|en|a partir de|jusqu'a|fin|debut|mi-) ?(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)", "estival", "\\bete\\b", "\\bhiver", "saison"
].map((s) => "(?:^|[^a-z0-9])" + s + "(?![a-z])").join("|"));
const NOEL = /noel|christmas|hiver|fetes|avent|lumiere|santons|creche/;

// un marché ordinaire peut parler de l'hiver ou des fêtes dans sa description : on regarde son titre
const estNoel = (e) => NOEL.test(fold(e.title)) || /(marches?|village|chalets?) (de |d')?noel/.test(fold(e.description));

// jours prouvés par le texte, ou null
function preuve(e) {
  const t = fold(e.title) + " . " + fold(e.description).replace(/\s+/g, " ");
  if (DOUTE.test(t) || !PREUVES.some((r) => r.test(t))) return null;
  const s = new Set();
  for (const m of t.matchAll(new RegExp("du (" + J.join("|") + ")s? au (" + J.join("|") + ")(?![a-z])", "g"))) for (let d = J.indexOf(m[1]), n = 0; n < 7; d = (d + 1) % 7, n++) { s.add(d); if (d === J.indexOf(m[2])) break; }
  // tout jour cité compte, même en passant : au pire le marché reste affiché un jour de trop, jamais caché un jour où le texte le nomme
  for (const m of t.matchAll(new RegExp("(?:^|[^a-z])(" + J.join("|") + ")(?=s?(?![a-z]))", "g"))) s.add(J.indexOf(m[1]));
  return s.size && s.size < 7 ? [...s].sort() : null;
}
const jours = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
const estMarche = (e) => e.category === "Marché" || /(^|[^a-z])marches?([^a-z]|$)/.test(fold(e.title));

// « tel quel », « prouvé » (jours lus), « inconnu » (aucune preuve) — pour un marché sur une longue période sans jours donnés par la source
function etat(e) {
  if (!e || e.isPlace || !estMarche(e) || REC.jours(e) || (Array.isArray(e.periodes) && e.periodes.length > 1) || estNoel(e)) return "tel quel";
  const a = e.dateDebut || e.date, b = e.dateFin || e.dateEnd;
  if (!a || !b || jours(a, b) <= 13) return "tel quel";
  return preuve(e) ? "prouvé" : e.category === "Marché" ? "inconnu" : "tel quel";
}
// 1er janvier, 1er mai, 25 décembre : beaucoup de marchés sont déplacés ou supprimés, et leur texte ne le dit pas toujours
const FERIE = /-(01-01|05-01|12-25)$/;
const FETE = { "01-01": /1er janvier|premier janvier|jour de l'an|nouvel an/, "05-01": /1er mai|premier mai|fete du travail/, "12-25": /25 decembre|jour de noel/ };
function feriePasSur(e) {
  if (!e || e.isPlace || !FERIE.test(e.date || "") || Array.isArray(e.periodes) && e.periodes.some((p) => p[0] === e.date && p[1] === e.date)) return false;   // ce jour précis donné par la source (« du mardi au dimanche » n'en est pas la preuve)
  const a = e.dateDebut || e.date, b = e.dateFin || e.dateEnd; if (!a || !b || jours(a, b) < 7) return false;
  const t = fold(e.title) + " . " + fold(e.description).replace(/\s+/g, " "), f = FETE[e.date.slice(5)];
  // le texte nomme ce jour : l'organisateur a prévu le cas, sauf s'il dit seulement qu'il ferme
  const m = f.exec(t); return !m || /(ferm|sauf|except|hors)[^.!?]{0,60}$/.test(t.slice(0, m.index)) || /^[^.!?]{0,20} ferm/.test(t.slice(m.index + m[0].length));
}
// mention à écrire à côté de la sortie, vide si la date est sûre
const mention = (e) => (e.__jourInconnu ? "jour à vérifier" : e.category === "Marché" && FERIE.test(e.date || "") && !estNoel(e) && REC.hasRecurrence(e) || e.category !== "Marché" && feriePasSur(e) ? "jour férié : à vérifier" : e.dates2027 && e.date > "2026-12-31" ? "dates 2027 à vérifier" : "");   // dates2027 : marches-2027.js
// liste d'une ville : marchés prouvés remis à leur prochain vrai jour (retirés s'il n'y en a plus avant la fin), les autres signalés
function corriger(liste, today) {
  const out = [];
  for (const e of liste) {
    const x = etat(e);
    if (x === "tel quel") {
      const v = (y) => { const p = y.category === "Marché" && !estNoel(y) ? preuve(y) : null; return p && !p.includes(REC.dow(y.date)) ? Object.assign({}, y, { __jourInconnu: true }) : y; };   // la source donne un jour, son texte en donne un autre : on ne tranche pas
      // jours donnés par la source mais date d'un autre jour : prochain vrai jour
      if (e && estMarche(e) && REC.jours(e) && e.date >= today && !REC.isOpenOn(e, e.date)) { const d = REC.nextOpening(e, e.date); if (d) out.push(v(Object.assign({}, e, { date: d }))); } else out.push(e && e.date ? v(e) : e);
    } else if (x === "inconnu") out.push(Object.assign({}, e, { __jourInconnu: true }));
    else { const c = Object.assign({}, e, { jours: preuve(e) }), d = REC.nextOpening(c, e.date > today ? e.date : today); if (d) out.push(Object.assign(c, { date: d })); }
  }
  return out;
}
// sortie d'une semaine ou plus (expo, stage, marché…) dont la source ne donne pas les jours d'ouverture : ce qu'il faut dire, ou "" si on les connaît.
// « prochaine ouverture : aujourd'hui » serait une invention.
// « Une semaine sur deux : jour exact à vérifier… », noté en tête du texte (vu-organisateur.js) : aucune « prochaine ouverture » n'est sûre
const jourExact = (e) => (/jour exact a verifier/.test(fold((e.description || "").slice(0, 220)) + " " + fold(e.resa)) ? "jour exact a verifier" : "");
function joursInconnus(e) {
  if (e && !e.isPlace && jourExact(e)) return "Jour exact à vérifier auprès de l’organisateur";
  if (!e || e.isPlace || REC.jours(e) && !e.__jourInconnu && !e.__wzDayUnknown || (Array.isArray(e.periodes) && e.periodes.length > 1)) return "";
  const a = e.dateDebut || e.date, b = e.dateFin || e.dateEnd;
  if (!a || !b || jours(a, b) < 7) return "";
  const t = fold(e.title) + " " + fold(e.description);
  if (/tous les jours|chaque jour|\btlj\b|7 ?j(ours)? ?(sur|\/) ?7|7 jours|quotidien/.test(t)) return "";
  return new RegExp("(^|[^a-z])(" + J.join("|") + ")s?(?![a-z])").test(t) ? "Jours d’ouverture : voir le texte de l’organisateur" : "Jours d’ouverture à vérifier avec l’organisateur";
}
// date limite de réservation écrite par l'organisateur et déjà passée (« réservation avant le 10 décembre ») : la sortie reste, mais on prévient. Sinon "".
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"], MOIS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const LE = "(?: le)? (?:(?:" + J.join("|") + ") )?", QUAND = "(\\d{1,2})(?:er)?(?: (" + MOIS.join("|") + ")(?![a-z])|/(0?[1-9]|1[0-2])(?!\\d))(?:[ /](20\\d\\d|\\d\\d(?!\\d)))?";
const LIMITES = [
  new RegExp("(?:reserv|inscri)[^.!?]{0,60}?(avant|jusqu'au|au plus tard)" + LE + QUAND),
  new RegExp("(?:date limite|cloture|fin) (?:de|des|d')(?: la| les)? ?(?:reserv|inscri)[a-z]*(limite)? ?:?" + LE + QUAND)   // « date limite de réservation : 24 décembre », « clôture des inscriptions le 6 décembre »
];
const plat = (t) => fold(t).replace(/\s+/g, " ");
const limiteDans = (t) => { for (const r of LIMITES) { const m = r.exec(t); if (m) return m; } return null; };
// ce que le site a noté en tête du texte (vu-organisateur.js : inscriptions closes, ventes terminées, tempête), ou l'organisateur qui dit être fermé ce jour-là
const FERME_JOUR = new RegExp("(?:est|sera|sommes|serons) exceptionnellement fermee?s?[^.!?]{0,40}?(?:aujourd'hui|(\\d{1,2})(?:er)? (" + MOIS.join("|") + "))");
function douteDit(e) {
  const t = fold(e.description), m = FERME_JOUR.exec(t.replace(/\s+/g, " "));
  return /^[^\n]{0,220}avant de te deplacer/.test(t) || m && (!m[1] || +m[1] === +String(e.date).slice(8, 10) && MOIS.indexOf(m[2]) + 1 === +String(e.date).slice(5, 7)) ? "avant de te deplacer" : "";
}
const extraitResa = (e) => (limiteDans(plat(e.description)) || [""])[0] || douteDit(e) || jourExact(e);   // gardé dans le petit paquet, qui part sans les descriptions (split-data.js)
function limiteResa(e, today) {
  if (!e || e.isPlace || !e.date || e.date < today || e.dateDebut && e.dateDebut < e.date) return "";   // déjà commencée (marché de Noël, exposition) : la limite parle d'autre chose
  const m = limiteDans(plat(e.title + " . " + (e.description || e.resa || ""))); if (!m || /exposant|commercant|createur|benevole|concours|early|tarif reduit/.test(m[0])) return "";
  const mois = m[3] ? MOIS.indexOf(m[3]) + 1 : +m[4], an = m[5] ? (m[5].length === 2 ? "20" + m[5] : m[5]) : String(+e.date.slice(0, 4) - (mois > +e.date.slice(5, 7) ? 1 : 0)), d = an + "-" + String(mois).padStart(2, "0") + "-" + m[2].padStart(2, "0");
  if (!(m[1] === "avant" ? d <= today : d < today) || (Date.parse(e.date) - Date.parse(d)) / 864e5 > 90) return "";
  return "Réservation demandée " + (m[1] === "jusqu'au" ? "jusqu’au" : m[1] === "avant" ? "avant le" : "au plus tard le") + " " + (+m[2] === 1 ? "1er" : +m[2]) + " " + MOIS_FR[mois - 1];
}
// à ne pas proposer d'office (Surprends-moi) : réservation close, vente terminée, lieu fermé ce jour-là. La fiche, elle, reste dans les listes.
const pasSure = (e, today) => !!(limiteResa(e, today) || douteDit(e) || jourExact(e) || /^avant de te deplacer/.test(e.resa || ""));
const api = { preuve, etat, corriger, mention, joursInconnus, limiteResa, extraitResa, pasSure };
if (typeof module !== "undefined" && module.exports) module.exports = api; else window.WzMarches = api;
})();
