// Fiabilité des sorties, appliquée par split-data.js à toutes les sources, juste avant la publication.
// Les fichiers des robots ne sont pas modifiés et aucun identifiant ne change.
//  1) outre-mer : date et heure du lieu (voir fuseaux.js)
//  2) ce qui n'est pas une sortie est retiré : don du sang, permanences, groupes de parole, recrutement, visio, visites pour les classes, sorties annulées, fiches d'essai
//  3) options de billetterie retirées : parking, navettes, abonnements ; « Package… » seulement si le concert est déjà là
//  4) billets datés d'un parc (une fiche par jour) : une seule carte, avec toutes ses dates
//  5) ateliers, stages et cours : dans « Autres sorties » (ou « Famille » pour les enfants), plus dans Spectacles / Musique / Soirée
//  6) « 00:00 » du fichier du tourisme : heure inconnue, on n'affiche rien
//  7) le texte cite un autre jour que la fiche : on ne tranche pas, on le dit en tête du texte (« Date à vérifier : … »)
// Pour annuler : retirer la ligne « fiabiliser » de split-data.js.
"use strict";
const REC = require("./recurrence.js");
const { fuseauVille, parisVersLocal } = require("./fuseaux.js");
const PAS_UNE_SORTIE = new RegExp([
  "^we (are|re) closed\\b", "^(club|bar|salle|etablissement) (est )?(ferme|privatise)( ce soir)?$",   // un club qui annonce sa fermeture sur sa billetterie
  "\\bdons? (de|du) sang\\b", "\\bgroupes? de parole\\b", "\\bjob dating\\b", "^recrutement\\b", "\\bfrance ?(services|travail)\\b",
  "\\bpermanences? (d |de |du |sur |numerique|juridique|ecrivain|ecoute|mercredi|france)", "^permanences?$", "\\baide aux devoirs\\b", "\\bsoutien scolaire\\b", "\\becrivains? publics?$",
  "\\bassemblee generale\\b", "\\bconseil municipal\\b", "\\breunion publique\\b", "\\bprofil de competences\\b", "\\bimage pro\\b", "\\bdepistage\\b",
  "\\bappel a (candidatures?|projets?|benevoles?)\\b", "^conference en ligne\\b", "\\bwebinaires?\\b", "\\ben visio(conference)?\\b", "\\bexposition virtuelle\\b",
  "\\bouverture des inscriptions\\b", "^inscriptions? au\\b", "^tests? (fma|vit|expo|exposition|event|evenement)", "\\bservices en ligne\\b", "\\bdemarches en ligne\\b", "\\bannonce en ligne\\b", "\\badministratif en ligne\\b", "\\binterruption du service\\b",
  // relevé du 26/12/2026 : ce que l'organisateur réserve aux classes, ou qui relève d'une démarche
  "\\b(visites?|ateliers?|seances?|representations?) scolaires?\\b", "\\bpour les scolaires\\b", "\\bcollectes? de sang\\b", "\\bmercredi du maire\\b", "^permanan?ces? (litiges|acces|le 4 infos|mutuale|secours)", "\\bpermanence mediatheque\\b", "^permanance ",
  "^accueil (ecoute|informations)\\b", "\\baide (numerique|informatique)\\b", "^groupes? de soutien\\b", "^reunions? (generale|preparatoire|de lancement|futurs peres)\\b", "\\bbudget participatif\\b", "^inscriptions? pour (le|la|un) voyage\\b", "^visio ",
  "^appel a (films?|participation|lecteurs?|collecte)\\b", "\\bs informer sur les modes d accueil\\b", "^formations? (aux premiers secours|secourisme)\\b", "^(fermeture de|collecte de sapins)\\b", "\\bpoints paris emploi\\b", "^forum (de l )?emploi\\b",
].join("|"));
// relevé du 26/12/2026 : articles, guides et calendriers, affichés chaque jour comme s'il y avait une sortie ce jour-là ; centres de loisirs
const ARTICLE = /^que faire a \w+ quand on (aime|est)\b|^ou faire du (foot|football|sport)\b|\ble calendrier (complet|des matchs|20\d\d)\b|\ble calendrier \d{4} \d{4} des matchs\b|^calendrier (des messes|vacances)\b|\btout le programme$|^toutes les expositions\b|^ces creches\b|\ble programme des activites du week end$|^guide des festivals\b/;
// une salle, pas une sortie : « du 15/06/2020 au 15/06/2030 » (même jour, neuf ans ou plus). Attrape aussi une année de fin mal tapée (2202).
const unLieu = (e) => { const a = String(e.dateDebut || ""), b = String(e.dateFin || e.dateEnd || ""); return e.category !== "Marché" && a.length === 10 && b.length === 10 && a.slice(5) === b.slice(5) && b.slice(0, 4) - a.slice(0, 4) >= 9; };
const ANNULE = /^\s*[[(*!-]*\s*annul[ée]e?s?\s*[\])*!:–-]|[[(–-]\s*annul[ée]e?s?\s*[\])!]*\s*$/i;   // « [ANNULÉ] … », « … - annulé » : l'organisateur le dit lui-même
// réservé aux groupes constitués (scolaires, autocars) : un visiteur seul ne peut pas y aller. « Rando de groupe », « visite en groupe » restent.
const POUR_GROUPES = /\(groupes?\)|\b(visites?|ateliers?)\b.*\bpour les groupes\b|\bvisite de groupe\b/i;
// l'organisateur écrit dans ses conditions que le public n'entre pas (1er janv. 2027) : séance scolaire, professionnels, résidents d'un foyer.
// Seulement sa phrase exacte, en tête du champ : « Tarif scolaire 5 € », « réservé aux adhérents » (chacun peut adhérer) ou « Public réservé » ne suffisent pas.
const PAS_PUBLIC = /^(?:sur reservation |invitation )?(?:seances?|representations?) (?:scolaires?|centres? de loisirs)\b|^scolaires?$|^scolaires? \d+ pour\b|^reserve (?:a la creche|aux residents du foyer)\b|^seances? reservees? (?:aux eleves|au personnel)\b|^visitorat strictement professionnel|^public professionnel uniquement|^invitation pour les professionnels|^la residence n est pas ouverte aux visites/;
// « Rando-resto — <commune> » : même annonce publiée en série par une application de rencontres (agenda OpenAgenda « randodate »), 8 places,
// sans preuve que la sortie a lieu. Les autres sorties de cet agenda, qui décrivent un vrai parcours, restent.
const enSerie = (e) => /openagenda\.com\/randodate\//.test(String(e.link || "")) && /^rando-resto\b/i.test(String(e.title || ""));
const pasPublic = (e, fq) => e.source === "openagenda" && (PAS_PUBLIC.test(fq(e.price)) || /^(?:representations?|seances?) scolaires? (?:theatre|danse|musique)/.test(fq(String(e.description || "").slice(0, 80))) && /scolaire/i.test(e.price || ""));
// lieux : « Musée Fenaille (groupes) » est la fiche des visites de groupe d'un vrai musée. On retire la mention ; la fiche seulement si le musée a déjà la sienne,
// si c'est une visite guidée réservée aux groupes, ou un gîte.
function lieuxGroupes(items, fq) {
  const nom = (e) => fq(String(e.title).replace(/\s*\(groupes?\)\s*/i, " ")), deja = new Set(items.filter((e) => !/\(groupes?\)/i.test(e.title)).map((e) => e.city + "|" + nom(e)));
  return items.filter((e) => {
    if (!/\(groupes?\)/i.test(e.title)) return true;
    if (/^visite/i.test(e.title) || /^g[iî]te\b/i.test(e.title) || deja.has(e.city + "|" + nom(e))) return false;
    e.title = String(e.title).replace(/\s*\(groupes?\)\s*/i, " ").trim(); deja.add(e.city + "|" + nom(e)); return true;
  });
}
// lieux « À voir » du fichier du tourisme qui sont en fait un hébergement ou une salle à louer (gîte, chambres d'hôtes, appart-hôtel) :
// on ne les montre pas. Lu dans le TITRE seulement : un château ouvert à la visite peut aussi avoir des chambres, il reste.
const LOGEMENT = /\bgites?\b|\bchambres? d ?hotes?\b|\bappart(s|ements?)?\b|\bmeubles? |\b(cottages?|lodges?|goelia|kyriad|campanile|novotel)\b|\bauberge de jeunesse\b|\bstudio\b|\blocations? de (salles?|vacances?)\b|\blocation (chateau|le|lune)\b/;
const PAS_LOGEMENT = /\bet ses gites\b|\bstudio (theatre|cinema|danse|photo|musique|enregistrement)|\bappartements? (temoin|de (napoleon|le corbusier)|royaux|imperia|des? (ducs?|rois?|reines?))|\bmusee\b(?!.*\blocation\b)/;
function sansHebergements(items, fq) {
  return items.filter((e) => { const t = fq(e.title); return !LOGEMENT.test(t + " ") || PAS_LOGEMENT.test(t); });
}
const OPTION = /^(parking|navettes?|abonnements?)\b(?! \w+ parking)|\bpass saison\b/;
const PACKAGE = /^(packages?|pack)( vip| meet ?greet| meet greet)?\b\s*/;
const BILLET_DATE = /\bbillets? (date|open)\b|\b(parcs?|jours?) dates?$/;
const COURS = /^(ateliers?|stages?|cours|initiation|master ?class)\b|\bstages? (de |d )?(danse|theatre|chant|musique|dj)|\bateliers? (de |d )?(theatre|danse|chant|percussions?|djembe|guitare)\b/;
const ENFANTS = /\b(enfants?|parents?|famille|ados?|enfance|lutins?|\d+ \d+ ?ans)\b/;
const FETE = /\b(bals?|baleti|soirees?|party|concerts?|spectacles?|restitution|representation|repetition publique|dj set|jam|fest noz|scene ouverte|reveillon|clubbing)\b/;

const proche = (a, b) => Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lng - b.lng) < 0.015; // environ 1 km

function fiabiliser(items, o) {
  const fq = o.fq, garderId = o.rememberOldId, n = { heures: 0, pasSortie: 0, options: 0, billets: 0, cours: 0, minuit: 0, nuits: 0 };
  for (const e of items) {
    const tz = fuseauVille(e.city);
    if (tz && !e.heureLocale && /^(shotgun|openagenda)$/.test(String(e.source)) && e.date && /^\d{2}:\d{2}$/.test(String(e.time || ""))) {
      const p = parisVersLocal(e.date, e.time, tz);
      if (p) { e.date = p.date; e.time = p.time === "00:00" ? "" : p.time; if (e.dateFin && e.dateFin < e.date) e.dateFin = e.date; if (e.dateEnd && e.dateEnd < e.date) e.dateEnd = e.date; if (e.dateDebut && e.dateDebut > e.date) e.dateDebut = e.date; n.heures++; }
    }
    delete e.heureLocale;
    if (e.source === "datatourisme" && e.time === "00:00") { e.time = ""; n.minuit++; }
  }
  const T = new Map(items.map((e) => [e, fq(e.title)]));
  // concerts du même jour dans la même ville, pour savoir si un « Package… » répète une fiche présente
  const jour = new Map();
  for (const e of items) { const k = e.city + "|" + e.date; if (!jour.has(k)) jour.set(k, []); jour.get(k).push(e); }
  items = items.filter((e) => {
    const t = T.get(e);
    if (PAS_UNE_SORTIE.test(t) || /[([]\s*(séances?\s+|seances?\s+)?scolaires?\s*[)\]]/i.test(e.title) || ANNULE.test(e.title)) { n.pasSortie++; return false; }
    if (ARTICLE.test(t) || unLieu(e)) { n.articles = (n.articles || 0) + 1; return false; }
    if (POUR_GROUPES.test(e.title)) { n.groupes = (n.groupes || 0) + 1; return false; }
    if (enSerie(e)) { n.enSerie = (n.enSerie || 0) + 1; return false; }
    if (pasPublic(e, fq)) { n.pasPublic = (n.pasPublic || 0) + 1; return false; }
    if (OPTION.test(t)) { n.options++; return false; }
    if (PACKAGE.test(t)) {
      const base = t.replace(PACKAGE, "").trim();
      const vrai = base.length > 3 && jour.get(e.city + "|" + e.date).find((x) => x !== e && !PACKAGE.test(T.get(x)) && (T.get(x).startsWith(base) || base.startsWith(T.get(x))));
      if (vrai) { garderId(vrai, e); n.options++; return false; }
    }
    return true;
  });
  // soirée qui passe minuit : OpenAgenda la coupe en deux, et la fin de nuit devenait une deuxième sortie le lendemain, sans heure
  // (« Réveillon de la Saint-Sylvestre » annoncé le 1er janvier). Même numéro, veille au soir : une seule fiche, celle de la veille.
  const NUIT = /^(oa-\d+)-(\d{4}-\d\d-\d\d)-hx$/, veille = new Map();
  for (const e of items) if (e.date && String(e.time || "") >= "17:00") veille.set(String(e.id).slice(0, String(e.id).search(/-\d{4}-/)) + "|" + e.date, e);
  items = items.filter((e) => {
    const m = NUIT.exec(String(e.id)); if (!m || e.time || (e.dateFin && e.dateFin > e.date)) return true;
    const hier = REC.addDays(e.date, -1), base = veille.get(m[1] + "|" + hier);
    if (base) { garderId(base, e); n.nuits++; return false; }
    // la fiche de la veille est déjà réunie avec celle d'une autre billetterie (« Nantes Rave Techno ») : même lieu, même début de titre, la veille au soir
    const debut = (x) => String(T.get(x) || "").split(" ").slice(0, 4).join(" ");
    const autre = m[2] === hier && items.find((x) => x !== e && x.city === e.city && x.date === hier && String(x.time || "") >= "20:00" && debut(x).length >= 8 && debut(x) === debut(e) && Math.abs(x.lat - e.lat) < 0.005 && Math.abs(x.lng - e.lng) < 0.008);
    if (autre) { garderId(autre, e); n.nuits++; return false; }
    // la fiche de la veille est déjà partie (le lendemain matin) : seulement les réveillons
    if (m[2] === hier && !items.some((x) => x !== e && String(x.id).startsWith(m[1] + "-")) && /-01-01$/.test(e.date) && /reveillon|sylvestre|31 decembre|nouvel an|new year/.test(T.get(e))) { n.nuits++; return false; }
    return true;
  });
  // billets datés : même parc (même début de titre, même endroit)
  const parcs = new Map(), retires = new Set();
  for (const e of items) {
    const t = T.get(e); if (!BILLET_DATE.test(t)) continue;
    const nom = String(e.title).split(/\s+[-–—]\s+/)[0].replace(/\s+\d+\s+jours?\b.*$/i, "").trim(); if (nom.length < 4) continue;
    const court = fq(nom).replace(new RegExp(" " + e.city + "$"), e.city === "paris" ? " paris" : ""); // « … Rennes » et « … » : même parc
    const k = e.city + "|" + court + "|" + (+e.lat).toFixed(2) + "|" + (+e.lng).toFixed(2);
    if (!parcs.has(k)) parcs.set(k, { nom, court, l: [] }); parcs.get(k).l.push(e);
  }
  for (const { nom, court, l } of parcs.values()) {
    l.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.id) < String(b.id) ? -1 : 1));
    const garde = l[0], jours = new Set();
    for (const e of l) {
      const r = REC.ranges(e);
      if (r) for (const x of r) { for (let d = x[0], i = 0; d <= x[1] && i < 400; i++, d = REC.addDays(d, 1)) if (REC.isOpenOn(e, d)) jours.add(d); } else jours.add(e.date);
    }
    // la fiche normale du parc est déjà là (même endroit) et couvre toutes ces dates : elle suffit
    const fiche = items.find((x) => x.city === garde.city && !retires.has(x) && !BILLET_DATE.test(T.get(x)) && T.get(x).startsWith(court) && proche(x, garde) && [...jours].every((d) => (REC.ranges(x) ? REC.isOpenOn(x, d) : x.date === d)));
    if (fiche) { for (const e of l) { garderId(fiche, e); retires.add(e); n.billets++; } continue; }
    garde.title = nom;
    if (l.length < 2) continue;
    const p = REC.compress([...jours]);
    garde.dateDebut = p[0][0]; garde.dateFin = garde.dateEnd = p[p.length - 1][1]; delete garde.jours; delete garde.horaires;
    if (p.length > 1) garde.periodes = p; else delete garde.periodes;
    if (new Set(l.map((e) => e.time || "")).size > 1) garde.time = "";
    for (const e of l.slice(1)) { garderId(garde, e); retires.add(e); n.billets++; }
  }
  if (retires.size) items = items.filter((e) => !retires.has(e));
  for (const e of items) if (/^(Spectacles|Musique|Soirée)$/.test(e.category) && COURS.test(T.get(e)) && !FETE.test(T.get(e))) { e.category = ENFANTS.test(T.get(e)) ? "Famille" : "Divers"; e.scene = "festif"; n.cours++; }
  n.annees = items.filter(anneeFautive).length;
  n.dates = items.filter(dateDouteuse).length;
  return { items, n };
}
// ---- le texte de l'organisateur cite un autre jour (« Samedi 26 décembre 2026 » pour une fiche du 9 janvier) ----
// Seulement une sortie d'un seul jour, un jour cité avec son nom (« samedi 26 décembre »), à 45 jours au plus, et si le texte ne cite jamais notre jour.
// Rend le jour cité (« samedi 26 décembre 2026 »), ou « » : dans le doute sur notre lecture du texte, on ne dit rien.
const JOURS_S = "dimanche lundi mardi mercredi jeudi vendredi samedi".split(" "), MOIS_S = "janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre".split(" "), MOIS_F = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ");
const JOUR_CITE = new RegExp("\\b(" + JOURS_S.join("|") + ")\\s+(\\d{1,2})(?:er)?\\s+(" + MOIS_S.join("|") + ")\\b(?:\\s+(20\\d\\d))?", "g");
// ce qui parle d'autre chose : ouverture des ventes, inscriptions, première rencontre, période (« jusqu'au », « du … au … »), autre évènement
const AUTRE_SUJET = /\b(jusqu|avant le|a partir du|depuis|des le|du|au|et|puis|debut|fin|ouverture|billetterie|vente|inscri\w*|reserv\w*|rencontre|vernissage|finissage|patrimoine|initialement|report\w*|precedent\w*|dernier\w*|prochain\w*|edition|publi\w*|sortie|limite|resultats?|repetition)\b/;
function autreJour(e) {
  if (e.isPlace || !/^\d{4}-\d\d-\d\d$/.test(String(e.date)) || e.dateFin && e.dateFin > e.date || e.dateEnd && e.dateEnd > e.date || e.jours || e.periodes || e.recurring) return "";
  const t = String(e.title + " . " + (e.description || "")).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
  const [an, mois, jour] = e.date.split("-").map(Number), notre = Date.UTC(an, mois - 1, jour), cites = []; let m;
  if (new RegExp("\\b0?" + jour + "(er)?\\b(?!\\s*(h\\b|h\\d|:|€|euros?|ans|min|rue|avenue|bis|personnes|places))").test(t)) return "";   // notre jour est cité quelque part
  JOUR_CITE.lastIndex = 0;
  while ((m = JOUR_CITE.exec(t))) {
    const mo = MOIS_S.indexOf(m[3]) + 1, j = +m[2];
    const quand = (m[4] ? [+m[4]] : [an - 1, an, an + 1]).map((a) => Date.UTC(a, mo - 1, j)).filter((d) => JOURS_S[new Date(d).getUTCDay()] === m[1] && new Date(d).getUTCDate() === j).sort((x, y) => Math.abs(x - notre) - Math.abs(y - notre))[0];
    if (quand === undefined) return "";   // le jour et la date cités ne vont pas ensemble : faute de frappe, on ne conclut rien
    const ecart = Math.abs(quand - notre) / 864e5;
    // une date passée écrite en entier, avec l'année et l'heure (« vendredi 11 septembre 2026 à 20h15 ») se signale aussi au-delà de 45 jours
    const vieille = m[4] && quand < Date.parse(REC.parisToday(0)) && ecart < 300 && e.source !== "ticketmaster" && e.source !== "shotgun" && /^\s*(,|-|a|de)?\s*\d{1,2} ?h/.test(t.slice(JOUR_CITE.lastIndex));
    if (ecart > 45 && !vieille || ecart === 1 && (String(e.time || "") < "06:00" || String(e.time) >= "22:00")) return "";   // « vendredi 15 » pour une nuit qui commence à 0 h 30 le 16
    if (AUTRE_SUJET.test(t.slice(Math.max(0, m.index - 60), m.index).split(/[.!?] /).pop())) return "";
    cites.push(m[1] + " " + (j === 1 ? "1er" : j) + " " + MOIS_F[mo - 1] + " " + new Date(quand).getUTCFullYear());
  }
  return new Set(cites).size === 1 ? cites[0] : "";
}
// « le vendredi 22 janvier 2026 » pour une fiche du vendredi 22 janvier 2027 : le 22 janvier 2026 était un jeudi, l'année est une faute de frappe.
// On corrige l'année du texte seulement si le jour, la date et la fiche vont ensemble ; un vrai texte de l'an dernier (« jeudi 22 janvier 2026 ») n'est pas touché.
const ANNEE_ECRITE = /\b(dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)(\s+)(\d{1,2})(er)?(\s+)(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre)(\s+)(20\d\d)\b/gi;
function anneeFautive(e) {
  if (e.isPlace || !e.description || !/^\d{4}-\d\d-\d\d$/.test(String(e.date))) return false;
  const avant = e.description, an = +e.date.slice(0, 4), fin = e.dateFin || e.date;
  e.description = avant.replace(ANNEE_ECRITE, (tout, nom, a, j, er, b, mois, c, annee) => {
    if (+annee >= an) return tout;
    const m = MOIS_S.indexOf(mois.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()), jour = (y) => JOURS_S[new Date(Date.UTC(y, m, +j)).getUTCDay()], d = an + "-" + String(m + 1).padStart(2, "0") + "-" + j.padStart(2, "0");
    return d >= e.date && d <= fin && jour(an) === nom.toLowerCase() && jour(+annee) !== nom.toLowerCase() ? nom + a + j + (er || "") + b + mois + c + an : tout;
  });
  return e.description !== avant;
}
const DATE_DOUTEUSE = "Date à vérifier : ";
// « samedi 30 décembre » pour une fiche du mercredi 30 décembre 2026, sans année écrite : peut-être un texte d'une autre année. On le dit.
// Pas pour Shotgun : la date y est celle du billet vendu.
function jourFaux(e) {
  if (e.isPlace || !/^(datatourisme|openagenda)$/.test(e.source) || !/^\d{4}-\d\d-\d\d$/.test(String(e.date)) || e.dateFin && e.dateFin > e.date || e.jours || e.periodes || e.recurring) return "";
  const t = String(e.title + " . " + (e.description || "")).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
  const [an, mois, jour] = e.date.split("-").map(Number), vrai = JOURS_S[new Date(Date.UTC(an, mois - 1, jour)).getUTCDay()], l = [...t.matchAll(JOUR_CITE)];
  if (l.length !== 1 || l[0][4] || +l[0][2] !== jour || l[0][3] !== MOIS_S[mois - 1] || l[0][1] === vrai || t.includes(String(an))) return "";
  const d = (jour === 1 ? "1er" : jour) + " " + MOIS_F[mois - 1];
  return "l'organisateur écrit « " + l[0][1] + " " + d + " », mais en " + an + " le " + d + " est un " + vrai + ".";
}
function dateDouteuse(e) {
  if (String(e.description || "").startsWith(DATE_DOUTEUSE)) return false;
  const f = jourFaux(e); if (f) { e.description = DATE_DOUTEUSE + f + "\n\n" + String(e.description || ""); return true; }
  const c = autreJour(e); if (!c) return false;
  e.description = DATE_DOUTEUSE + "le texte de l'organisateur parle du " + c + ".\n\n" + String(e.description || "");
  return true;
}
// sortie annulée : le titre le dit (« Visite - Annulée », « Cancelada »), ou la toute première phrase de la description (« La conférence est annulée. »).
// Une première phrase avec un chiffre (« Le café du 19 décembre est annulé »), un « peut être », un « sauf »… parle d'autre chose : la sortie reste.
const ANNULEE = /\b(annulee?s?|annulation|cancelad[ao]s?|cancell?ed)\b/, AUTRE_CAS = /\d|\b(peut|peuvent|pourra|pourrait|si|sauf|cas|pas|non|sans|jamais|reservations?|frais|billets?|assurance|conditions?|gratuite?)\b/;
function estAnnulee(ev, fq) {
  if (ANNULEE.test(fq(ev.title))) return true;
  const phrase = fq(String(ev.description || "").trim().split(/[.!?\n]/)[0]);
  return phrase.length <= 100 && ANNULEE.test(phrase) && !AUTRE_CAS.test(phrase);
}
module.exports = { lieuxGroupes, sansHebergements, fiabiliser, estAnnulee, autreJour, dateDouteuse, anneeFautive };
