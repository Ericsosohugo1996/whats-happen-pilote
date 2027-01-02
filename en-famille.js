// en-famille.js — sorties à faire avec des enfants, pour les pages « en famille » des villes (janv. 2027). Utilisé par city-pages.js.
// La rubrique « Famille » ne suffit pas : elle contient des comédies pour adultes, des groupes de parents, des clubs pour adolescents.
// Ici, une sortie compte seulement si son titre ou son texte dit qu'elle est pour les enfants. Un doute : elle n'y est pas.
"use strict";
const plat = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").toLowerCase();
const TITRE = /\b(enfants?|jeune public|tout.petits?|bebes? lecteurs?|marionnettes?|guignol|heure du conte|contes? (et|&) comptines|comptines|en famille|visite (famille|familiale)|(spectacle|conte|musical et) familiale?|petits acrobates|pere noel|parents?[- ]enfants?|chasse aux? (tresors?|oeufs)|boum des)\b/;
const AGE = /\b(des|a partir de) ([1-9]|10) ans\b|\b(des|a partir de) \d{1,2} mois\b|\b\d{1,2}\s?(-|a|\/|et)\s?([1-9]|1[0-2]) ans\b/;
const TEXTE = /\b(jeune public|pour (les |des |vos |nos )?(tout.petits|petits et grands|enfants|plus jeunes)|(a|pour) toute la famille|(vivre|savourer|partager|partagee?|decouvrir|faire|jouer|jeux|voir|venir|venez|visite|guidee|moment|creatif|lectures?|activites|spectacle|sortie|atelier|societe) en famille|spectacle (pour enfants|familial|d'eveil)|petits et grands|avec (tes|vos|ses|leurs) enfants|parents?[- ]enfants?)\b/;
const NON = /\b(complet|parents viennent de mars|conferences?|colloque|parentalite|portage|allaitement|futurs? (parents|mamans)|mamans?|cercle|cafe.parents|parents? d'ados?|parents d'adolescents|premiers secours|professionnels?|assistantes? maternelles?|reunion|formation|don du sang|scolaires?|vide.?greniers?|bourse aux|puericulture|loto|belote|protection de l'enfance|droits? de l'enfant|mere[s]? et enfants|recrutement|ados?|adolescents?|maltraitance|stand.?up|one.?(wo)?man.?show|humour|interdit aux|adultes? (seulement|uniquement)|reserve aux adultes|deconseille aux)\b/;
const TEXTE_NON = /\b(libertin\w*|sexe|sexuel\w*|coquin\w*|entre adultes|interdit aux (moins|mineurs|enfants)|reserve aux adultes|public adulte|adultes uniquement|deconseille aux|a partir de 1[1-8] ans|des 1[1-8] ans|assistantes? maternelles?|futurs parents)\b/;
// « Les Enfants du Paradis », « Les Enfants à Renaud », « Les Parents viennent de Mars… » : des noms d'œuvres ou de groupes, pas un public
const NOM = /(?<!(avec|pour|par|chez) )\bles enfants (d'|(a|du|de|des|perdus|sont|terribles)\b)/g;
// « venez en famille ou entre amis », « pas que pour les enfants » : tout le monde est invité, ce n'est pas une sortie pour enfants
const FAUX = /\b(venez|a voir|a partager|a decouvrir)?,? ?en famille,?( ou| et|,)? (entre|avec (vos|des)) ami\S*|pas (que|seulement|uniquement) pour les enfants/g;
// des marionnettes ne suffisent pas (« Richard III », marche funèbre des marionnettes) : il faut aussi la rubrique Famille, un conte ou un clown
const MARIONNETTES = /\bmarionnettes?\b/, CONTE = /\b(contes?|clowns?|pingouins?|enfance)\b/;
function enFamille(e) {
  if (!e || e.isPlace || !e.title || /^(Soirée|Marché|Brocante|Sport)$/.test(e.category || "")) return false;
  const t = plat(e.title).replace(NOM, " "), d = plat(String(e.description || "").slice(0, 600)).replace(FAUX, " ");
  if (NON.test(t) || TEXTE_NON.test(t + " " + d)) return false;
  return TITRE.test(t) || AGE.test(t) || AGE.test(d) || TEXTE.test(d) || (MARIONNETTES.test(d) && (e.category === "Famille" || CONTE.test(t + " " + d)));
}
module.exports = { enFamille };
