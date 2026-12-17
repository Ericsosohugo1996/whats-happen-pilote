// openagenda-divers.js — reclasse les sorties OpenAgenda rangées « Divers » qui sont en fait des spectacles ou des concerts (déc. 2026)
// Problème : les « sorties locales » d'OpenAgenda sont classées d'après le titre seul. Un titre comme
// « Marine Leonardi - Mauvaise Graine - Tournée » ne dit pas « spectacle » : la sortie finissait en « Divers »
// (« Autres sorties »), peu visible. Maintenant, on regarde aussi le LIEU (théâtre, café-théâtre, Zénith…)
// et quelques mots sûrs du titre (« tournée », « one-man-show », « humour »).
// Les ateliers, conférences, cours, visites, salons… restent en « Divers », même dans un théâtre.
// Utilisé par openagenda-sync.js, juste avant l'écriture de openagenda-events.json.
// Pour annuler : retirer la ligne « reclasseDivers » dans openagenda-sync.js.
"use strict";
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// pas un spectacle, même dans une salle de spectacle (sport compris : match, gala de boxe… restent où ils sont)
const SPORT = /\bmeeting\b|all.?star|\bmatch\b|tournoi|basket|handball|volley|hockey|\bcatch\b|\bboxe\b|\bufc\b|\bwwe\b|\bmma\b|patinage|\bcourse\b|\bgala de (boxe|judo|danse sportive)/;
const PAS_SPECTACLE = /atelier|conference|rencontre|reunion|permanence|\bcours\b|formation|\bstage\b|initiation|masterclass|visite|exposition|\bexpo\b|vernissage|salon|forum|congres|colloque|seminaire|assemblee|portes? ouvertes?|collecte|don du sang|\bloto\b|\brepas\b|braderie|vide.?grenier|marche\b|projection|cinema|\bfilm\b|ciné|lecture|dedicace|club de|jeux?\b|tricot|couture|yoga|sophro|medita|cancer|sante|depistage|vaccin|emploi|recrut|job|bourse aux|troc|permanence|apero|brunch|degustation|webinaire|questions?|debat|table ronde|inscription|repetition|audition|cafe.?philo|\bvost\b|\bvf\b|photograph|fouilles|entreprise|salaries|transmettre|\bcci\b|\((19|20)\d\d\)/;   // « (2004) » : un film
// grandes salles (Zénith, Arena…) : on y voit autant d'humoristes que de concerts. Sans mot « concert » dans le titre,
// la sortie va en « Spectacles » (un humoriste rangé en « Musique » serait une vraie erreur)
const SALLE_CONCERT = /\bzenith\b|\barena\b|\bolympia\b|accor arena|la cigale|le trianon|la maroquinerie|le bataclan|salle pleyel|philharmonie|\bsmac\b|la laiterie|le transbordeur|le dome\b|le silo\b|la belle electrique|l.?aeronef|le cargo de nuit|la sirene\b/;
// salles de spectacle (théâtre, humour, cabaret)
const SALLE_SPECTACLE = /theatre|\bcomedie\b|cafe.?theatre|\bcabaret\b|\bopera\b|scene nationale|palais des congres|centre des congres|\bagora\b.*(congres|expo)|(congres|expo).*\bagora\b|point.?virgule|\bbobino\b|\bapollo\b|le spotlight|la nouvelle seine|le grand point virgule|kawa theatre|le paris de l.humour|salle de spectacles?/;
// mots sûrs dans le titre
const TITRE_SPECTACLE = /\btournee\b|one.?(wo)?man.?show|\bhumou?r(iste)?\b|stand.?up|seul.?e? en scene|\bspectacle\b|\btheatre\b|comedie musicale|\bpiece\b|\bmagie\b|\bmentaliste\b|\bhypnose\b|\bcirque\b|\bimpro(visation)?\b/;
const TITRE_CONCERT = /\bconcert\b|\btribute\b|\bhommage a\b|\borchestre\b|\bsymphon|\bphilharmon|\brecital\b|\bquatuor\b|\bchorale\b|\bgospel\b|\bjazz\b|\bexperience\b.*\b(live|tour|band)\b|\ben live\b|\btour 20\d\d\b|\bworld tour\b/;

// renvoie [scene, catégorie] si la sortie « Divers » doit changer de rubrique, sinon null
function reclasseDivers(e) {
  if (!e || e.category !== "Divers") return null;
  // le lieu = son NOM seulement (avant la première virgule) : « CCI, place du Théâtre » n'est pas un théâtre
  const t = fold(e.title), p = fold(String(e.place || "").split(",")[0]);
  if (PAS_SPECTACLE.test(t) || SPORT.test(t)) return null;
  if (TITRE_CONCERT.test(t)) return ["musique", "Musique"];
  if (TITRE_SPECTACLE.test(t)) return ["spectacle", "Spectacles"];
  if (SALLE_CONCERT.test(p)) return ["spectacle", "Spectacles"];
  if (SALLE_SPECTACLE.test(p)) return ["spectacle", "Spectacles"];
  return null;
}
module.exports = { reclasseDivers };
