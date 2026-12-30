// categories.js — corrige les rubriques fausses, après le tri automatique de reclass.js (déc. 2026). Appelé par split-data.js.
// Règle : on ne change une rubrique que sur une preuve (club, championnat, stade, billetterie), jamais au hasard.
//  1) matchs : « LDLC Asvel » était en « Spectacles », « MSB vs Nancy - Betclic Élite » en « Autres sorties »
//  2) randonnées et marches à pied : rangées en « Marché » (« marche » et « marché » sont identiques sans les accents)
//  3) « contemporain », « contexte » : rangés en « Famille » (le mot commence par « conte »)
//  4) artistes : Ticketmaster donne le genre (concert ou spectacle) ; le même artiste dans une autre ville suit la même rubrique
//  5) rubriques qui n'existent pas dans l'appli (« Exposition », « Visite »…) : ramenées à la bonne
//  6) le titre commence par le mot juste : « Marché hebdomadaire » rangé en « Expo », « Théâtre - … » en « Sport »
//  7) ateliers, stages, cours et escape games rangés en « Expo » : « Famille » si le titre s'adresse aux enfants, sinon « Autres sorties »
//     même chose pour randonnées et raquettes (« Sport »), balades, sorties nature, jeux de société et lotos
//  8) rangés en « Marché » sans être un marché : « Trail du soleil couchant », « Nuits de Champagne // Patrick Fiori », « Brunch du Nouvel An »,
//     « Babel - Le Bon Marché, Paris ». Déplacés seulement si le titre (ou, pour une scène, le texte) dit ce que c'est.
//  9) rangés en « Sport » à cause d'un seul mot (marathon, vélo, ski, match) : « Marathon du Jazz », « Le Vélo de course » au théâtre, « Dune 1 marathon (VOST) »
// Aucun identifiant ne change. Pour annuler : retirer la ligne « categories.js » de split-data.js.
"use strict";
const { reclassify, titrePourTri } = require("./reclass.js");
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const mots = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
const SCENE = { "Musique": "musique", "Soirée": "village", "Spectacles": "spectacle", "Expo": "expo", "Marché": "marche", "Brocante": "marche", "Sport": "sport", "Festival": "festival", "Famille": "festif", "Divers": "festif" };
const SYNONYMES = { "Exposition": "Expo", "Visite": "Expo", "Soirée musée": "Soirée", "Marché de Noël": "Marché", "Noël": "Marché" };

const CHAMPIONNAT = /\bbetclic\b|\bligue [12]\b|\btop 14\b|\bpro ?d2\b|\beuroleague\b|\beurocup\b|\bchallenge cup\b|\bchampions cup\b|\bcoupe de france\b|\bligue (feminine|magnus|butagaz)\b|\bliqui moly\b|\bstarligue\b|\bproligue\b|\bnationale [123]\b|\bldlc asvel\b/;
const VS = / (vs\.?|contre) | \/ | - /;
const STADE = /\bstade\b|\bstadium\b|palais des sports|\bgymnase\b|\bpatinoire\b|halle des sports|complexe sportif|\bastroballe\b|\bantares\b/;
const JEU = /\b(match|basket(-ball)?|rugby|handball|volley(-ball)?|hockey|football|futsal)\b/;
const PAS_MATCH = /impro|\bparents?\b|candlelight|\bdj\b|soiree|concert|theatre|spectacle|exposition|conference|atelier|projection|cine|\bvisite|retransmission|tribute|comedie|musee|quiz|loto|histoire/;
function estMatch(ev) {
  const t = fold(ev.title), lieu = fold(ev.place);
  if (PAS_MATCH.test(t)) return false;
  if (CHAMPIONNAT.test(t)) return true;
  if (/ vs\.? /.test(t) && STADE.test(lieu)) return true;
  return JEU.test(t) && VS.test(t) && (STADE.test(lieu) || /^match\b/.test(t));
}

const MUSIQUE = /violon|orchestr|concert|gospel|quatuor|choeur|jazz|symphon|piano|chorale|requiem/; // reste un concert, quoi qu'en dise la billetterie
// titre de base d'un spectacle : « Ultra Vomit - Tournée », « Hoshi » → « ultra vomit », « hoshi »
function titreBase(titre) {
  return mots(String(titre || "").replace(/\s+[-–|]\s+(en )?tourn[ée]e.*$/i, "").replace(/,\s*(en )?tourn[ée]e.*$/i, "").replace(/\s*[([](en )?tourn[ée]e[)\]]\s*$/i, ""));
}
function genresTicketmaster(items) {
  const g = new Map();
  for (const e of items) if (e.source === "ticketmaster" && /^(Musique|Spectacles)$/.test(e.category)) {
    const k = titreBase(e.title); if (k.length < 5) continue;
    if (!g.has(k)) g.set(k, e.category); else if (g.get(k) !== e.category) g.set(k, "");
  }
  return g;
}
// le premier mot du titre, écrit par l'organisateur, dit ce que c'est. Les cas mêlés (concert-expo, marché en musique…) ne sont pas touchés.
function premierMot(ev, c) {
  const t = fold(ev.title), brut = String(ev.title || "").normalize("NFC");
  if (/^(expo|musique|sport)$/i.test(c) && /^((petit|grand)s? )?march[ée]s?(?=\s)/i.test(brut) && !/marche_a_pied/.test(titrePourTri(ev.title))
    && /^((petit|grand)s? )?marches? (hebdo|bio|traditionnel|local|locaux|provencal|couvert|alimentaire|fermier|artisanal|gourmand|nocturne|de |du |des |d'|a |au |aux |le |tous )/.test(t)
    && !/\bexpo|visite|theatre|conference|concert|musique|\bdj\b|photo|poesie|peinture|de l'art|\bcourses?\b|\btrail\b/.test(t)) return "Marché";
  if (/^(Expo|Sport|March[ée]|Festival|Musique)$/.test(c) && /^(piece de )?theatre\b(?! (des|du|de la|de l'|municipal|national|royal|antique)\b)/.test(t) && !/concert|musi|opera|chanson|expo|visite|festival|atelier|stage|\bcours\b|conference/.test(t)) return "Spectacles";
  if (/^(Expo|Sport|March[ée])$/.test(c) && /^spectacles?\b/.test(t) && !/concert|expo|visite|atelier|stage|equestre|\bmatch\b/.test(t)) return "Spectacles";
  if (/^(Expo|Spectacles|Sport)$/.test(c) && /^concerts?\b/.test(t) && !/expo|visite|atelier|conference|theatr|spectacle|cirque|humour/.test(t)) return "Musique";
  if (/^(Famille|Spectacles|Musique|Sport)$/.test(c) && /^expo(sition)?s?\b/.test(t) && !/concert|musi|spectacle|vente|atelier/.test(t)) return "Expo";
  return "";
}
// « Atelier poterie », « Escape game au musée » : on y participe, on ne vient pas voir une exposition. Un titre mêlé (« Exposition et ateliers ») ne bouge pas.
const PARTICIPER = /^(les |l'|le |la |un |grand |petit |mini |nouveaux? )*(ateliers?|workshops?|stages?|cours (?!mirabeau|d'honneur|saint)|initiations?|masterclass|escape.?games?)\b(?!.*(\bexpo|vernissage|\bvisites?\b|\bcours (mirabeau|d'honneur|des? |saint)))|^(visite )?escape.?game\b/;
const PETITS = /\benfants?\b|petite enfance|\bparents?\b|\bfamill?(e|es|ial|iaux|iale|iales)\b|\bbebes?\b|tout.petits?|jeune public|\bados?\b|\bjuniors?\b|\bkids\b|\b\d+ ?(-|a|\/) ?\d+ ans\b|\bdes \d ans\b/;
// randonnée, balade, sortie nature, jeux de société, loto : rien à voir accroché au mur (28 déc. 2026). « visite », « exposition » ou « musée » dans le titre, ou une exposition dans le texte : ne bouge pas.
const PAS_EXPO = /\bbalades?\b|\bsorties? (nature|accompagnees?)\b|\bjeux? de (societe|piste|cartes)\b|\blotos?\b|\bbelote\b|\bbingo\b/;
const A_VOIR = /\bexpos?(itions?)?\b|vernissage|\bvisites?\b|\bmusees?\b|\bgaleries?\b/;
function participer(ev, c) {
  const t = fold(ev.title).replace(/^[^a-z0-9]+/, ""); if (c !== "Expo") return "";
  if (!A_VOIR.test(t) && /\b(randonnees?|rando|raquettes)\b/.test(t)) return "Sport";
  return PARTICIPER.test(t) || PAS_EXPO.test(t) && !A_VOIR.test(t) && !/\bexpos?(itions?)?\b/.test(fold(ev.description)) ? (PETITS.test(t) ? "Famille" : "Divers") : "";
}
// Le titre parle-t-il d'un marché ? Un nom de magasin ou une expression (« la loi du marché ») ne compte pas.
const VRAI_MARCHE = /\bmarches?\b|\bmercatu\b|\bfoires?\b|\bhalles?\b|\bnoels?\b|\bproducteurs?\b|\bpuces\b|\betals?\b|\bartisan|\bventes?\b|\bbraderie|\bbrocant|\bvide|\btruffes?\b|\bchalets?\b|\bcircuits courts\b|\bmarket\b/;
const PAS_MARCHE = [
  [/\b(trails?|foulees|ekiden|cross|corridas?|canitrail|course|courir|color run|nordic walkin|pedestres?|raquettes|randonnees?|championnat de france de (?!fondue))\b/, "Sport"],
  [/\bopera pour enfants\b|\brencontre parents\b/, "Famille"],
  [/\bshowcase\b|^nuits de champagne\b|^concerts?\b|\bcontrebrassens\b/, "Musique"],
  [/\btheatre\b|\brevue\b|\bspectacles?\b|\bcirque\b|\bsaison culturelle\b|\brire\b|^danse\b|\bun putain de conte\b/, "Spectacles"],
  [/^visites? guidees?\b|\bcrypte\b|\ben haut de la tour\b/, "Expo"],
  [/\bbrunchs?\b|\bdegustations?\b|\b(balades?|sortie nature|flanerie|promenade|excursion|escapade)\b|\bcours (de|d) (cuisine|degustation)|^bureautique\b|\bateliers?\b|\bfood tour\b|^salon (direction emploi|de l automobile|destinations)|\bjeu de piste\b|\burban game\b|^en cuisine\b|\brencontre avec\b|\bpelerinage\b|^election miss\b|\bcoaching\b/, "Divers"],
];
const SCENE_TXT = /\b(piece de theatre|mise en scene|metteuse? en scene|comediens?|comediennes?|seule? en scene|one (wo)?man show)\b/;
function pasUnMarche(ev) {
  const t = mots(String(ev.title).replace(/le bon march[ée](?![a-zà-ÿ])/i, " ").replace(/\b(loi du|coulisses du) march[ée](?! de no)/i, " ").replace(/march[ée] de l['’]art\b(?!isan)/i, " "));
  if (VRAI_MARCHE.test(t)) return "";
  for (const [re, c] of PAS_MARCHE) if (re.test(t)) return c;
  const d = mots(ev.description);
  return SCENE_TXT.test(d) || /\bbon marche\b/.test(mots(ev.title)) && /\bchoregraph/.test(d) ? "Spectacles" : /\bbon marche\b/.test(mots(ev.title)) && /\bexpos(ition|e|ent)\b/.test(d) ? "Expo" : "";
}
// Une activité physique dans le titre laisse la sortie en « Sport », même dans un théâtre ou un musée.
const BOUGER = /\b(yoga|pilates|gym|aquagym|fitness|stretching|zumba|rando\w*|marches?|trails?|foulees|run|semi-marathon|pedestre|piscine|patinoire|ateliers?|stages?|cours|initiation|sorties?|acroyoga|parkour|marathon des?|marathon d')\b/;
const PAS_SPORT = [
  [/\bmarathon (du |de )?(jazz|chanson|musi\w+|piano)|\bcafe chanson\b|^dj |\bjazz\b|^concerts?\b|\bcarnaval des animaux\b/, "Musique"],
  [/\bmarathon de (la )?lecture\b|\brandonnee en bibliotheque\b|\b(jeux? video|gaming|e-?sport|mario (kart|party)|smash bros|fc ?27|worldguessr|skyjo|poker)\b/, "Divers"],
  [/^(super |grand |le )*lotos?\b|^quiz\b/, "Soirée"],
  [/^(ladies |tournoi d.|match d.).*\bimpro|\bimprovisation theatrale\b|\btheatre d.impro|^(les \w+ ?: ?)?theatre\b(?! de la nature)|\bseul en scene\b|^spectacle\b|\bspectacle du\b|\bshen yun\b|^la pastorale\b|^revue\b|\bconference.spectacle\b|\(vost\)|^cine\b|^film\b|^projection\b/, "Spectacles"],
  [/^(\w+ ?\| ?)?conference\b/, "Expo"],
];
const SALLE = /\btheatre\b|\btheatro\b|^la divine comedie\b|^(la )?comedie (de|du|d'|la) ?\w+|\bcrazy horse\b/, DEHORS = /^(devant|place|parking|a cote)\b/;
function pasDuSport(ev) {
  const t = fold(ev.title).replace(/^[^a-z0-9]+/, ""), lieu = fold(ev.place).trim();
  if (/sport pour tous/.test(t)) return "";
  for (const [re, c] of PAS_SPORT) if (re.test(t)) return c;
  return SALLE.test(lieu) && !DEHORS.test(lieu) && !BOUGER.test(t) && !/amphitheatre|theatre de verdure/.test(lieu) ? "Spectacles" : "";
}
function corrigerCategories(items) {
  const n = { matchs: 0, aPied: 0, contes: 0, artistes: 0, noms: 0, premierMot: 0, participer: 0, pasMarche: 0, pasSport: 0 }, genres = genresTicketmaster(items);
  for (const ev of items) {
    if (ev.isPlace) continue;
    let c = ev.category, quoi = "";
    if (SYNONYMES[c]) { c = SYNONYMES[c]; if (c === "Marché" && !/march/i.test(ev.title)) c = "Famille"; quoi = "noms"; }
    else if (c !== "Sport" && !/^(shotgun|ticketmaster)$/.test(ev.source) && estMatch(ev)) { c = "Sport"; quoi = "matchs"; }
    else if (c === "Marché" && /^openagenda$|^datatourisme$|^paris-opendata$/.test(ev.source)) {
      const t = titrePourTri(ev.title);
      if (/^apero des randonneurs\b/.test(t)) { c = "Divers"; quoi = "aPied"; }
      else if (/^rando\b|^rando-resto\b|\brandonnees?\b|marche_a_pied/.test(t) && !/\bmarche\b|\bfoire\b|producteurs?/.test(t)) { c = "Sport"; quoi = "aPied"; }
    } else if (c === "Famille" && /\bconte(mp|xt|n[tu]|st|ur)/.test(fold(ev.title)) && ev.source !== "ticketmaster") {
      c = reclassify({ category: "Festival", source: "datatourisme", title: ev.title, place: ev.place }); quoi = "contes";
    }
    if (!quoi && /^(openagenda|datatourisme|paris-opendata)$/.test(ev.source) && /^(Divers|Spectacles|Musique)$/.test(c)) {
      const g = genres.get(titreBase(ev.title)); if (g && g !== c && !(c === "Musique" && MUSIQUE.test(fold(ev.title)))) { c = g; quoi = "artistes"; }
    }
    if (!quoi && /^(openagenda|datatourisme|paris-opendata)$/.test(ev.source)) { const p = premierMot(ev, c); if (p) { c = p; quoi = "premierMot"; } }
    if (!quoi && !/^(ticketmaster|shotgun)$/.test(ev.source)) { const p = participer(ev, c); if (p) { c = p; quoi = "participer"; } }
    if (!quoi && c === "Marché" && /^(openagenda|datatourisme|paris-opendata)$/.test(ev.source)) { const p = pasUnMarche(ev); if (p) { c = p; quoi = "pasMarche"; } }
    if (!quoi && c === "Sport" && /^(openagenda|datatourisme|paris-opendata)$/.test(ev.source)) { const p = pasDuSport(ev); if (p) { c = p; quoi = "pasSport"; } }
    if (c !== ev.category) { ev.category = c; ev.scene = SCENE[c] || ev.scene; n[quoi]++; }
  }
  return n;
}
module.exports = { pasUnMarche, pasDuSport, corrigerCategories, estMatch, titreBase };
