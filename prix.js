// prix.js — un prix juste, ou pas de prix (déc. 2026). Utilisé par les robots OpenAgenda et par split-data.js.
// Règle : on ne devine JAMAIS. Un prix affiché est toujours écrit par l'organisateur (champ « conditions », texte de la fiche,
// ou même sortie annoncée par une autre source).
//  1) prixConditions : texte « conditions » d'OpenAgenda. Avant, « Gratuit pour les moins de 12 ans, 8 € » devenait « Gratuit ».
//  2) prixDuTexte : la description dit « Tarif : 10 € » ou « Entrée libre » alors que la fiche n'a pas de prix.
//  3) fauxGratuit : la billetterie dit « Gratuit » (premier billet à 0 €) mais le texte annonce une entrée payante ou gratuite avant une heure.
//  4) prixDesAutresSources : la même sortie (même ville, titre, jour, heure) a un prix chez une autre source.
// Pour annuler : retirer les lignes « prix.js » de split-data.js et openagenda-*.js.
"use strict";
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();
const INCONNU = "Voir sur place";
const sansPrix = (p) => { const t = fold(p); return !t || t === "voir sur place"; };
const sansMontant = (p) => sansPrix(p) || /^(billetterie|payant$)/.test(fold(p)) && !/\d/.test(p);

const MONTANT = /(\d{1,3}(?:[ .]\d{3})+|\d{1,4})(?:[.,](\d{1,2}))?\s*(?:€|euros?\b|eur\b)(?:\s?(\d{2})\b(?!\s*(?:h|€|euro|pers|ans|min|places?)))?/g;
// montants qui ne sont pas un prix d'entrée : lots, bons d'achat, consommations, adhésion, stand, supplément…
const PAS_ENTREE_AVANT = /(lots?|gagner|gains?|cadeaux?|bons?( d'achat)?|valeur|cagnotte|jackpot|dotation|dons?|reverses?|bi[eè]res?|pintes?|shots?|shooters?|cocktails?|consos?|consommations?|boissons?|softs?|verres?|bouteilles?|bottles?|vestiaires?|happy hour|planches?|vins?|champagne|burgers?|pizzas?|tapas|snacks?|spritz|sangria|menus?|formules?|plats?|desserts?|repas|diner|dejeuner|brunch|buffet|assiettes?|adhesion|cotisation|abonnement|carnets?|cartes?|pass|stands?|emplacements?|metres?|exposants?|caution|supplement|parking|navette|location|livret|remise|reduction|economisez|pieces?|friperie|bacs?|stock|cours d'initiation|cours|tables?)\b[^.;!?€]{0,28}$|\+ ?$/;
const PAS_ENTREE_APRES = /^\s*(de|d'|en) (lots?|cadeaux?|gains?|bons?|dotation|remise|reduction|supplement|caution|consommation)|^\s*(le |la |\/ ?|par )?(metre|ml|stand|emplacement|carnet|carte|kg|kilo|verre|bouteille|l'annee|an\b|trimestre|mois|semaine|cours|boisson|repas)|^\s*(d'|de |l')?(adhesion|cotisation)|^\s*(en |de )?(supplement|moins)|^\s*les? \d+ |^\s*:? ?pour les (adherents|membres|abonnes)/;
const MOT_PRIX = /\b(tarifs?( [a-z]+){0,3}|plein tarif|(?<!\bau )prix( [a-z]+){0,2}|entree( [a-z]+){0,2}|p\.?a\.?f\.?|participation( [a-z]+){0,3}|droit d'entree|(places?|billets?|tickets?) ?(:|a |a partir|des |de (?=\d)))/g;

// parking payant : « entrée du parking… tickets de sortie en vente à 3 € », « 3 € le parking » (« parking gratuit » n'est pas concerné)
const PARKING = /\b(parkings?|stationnements?|garer|tickets? de sortie)\b(?! ?(?:est |sont )?(?:gratuits?|offerts?|libres?|inclus|compris))/;
const PARC_AVANT = /\b(parkings?|parcs? relais|stationnements?)\b(?! ?(?:est |sont )?(?:gratuits?|offerts?|libres?|inclus|compris))(?!.*\b(tarifs?|prix|entree|participation|places?|billets?)\b)/;
const PARKING_APRES = /^[^.;!?€\d]{0,25}\b(parkings?|stationnements?)\b(?! ?(?:est |sont )?(?:gratuits?|offerts?|libres?|inclus|compris))/;

// billetteries où l'on achète sa place : un « gratuit » lu dans le texte parle sans doute d'autre chose (les moins de 3 ans, un atelier…)
const PAYANTE = /(^|\.)(ticketmaster\.fr|fnacspectacles\.com|francebillet\.com|digitick\.com|seetickets\.com|billetreduc\.com)$/;
const enVente = (u) => { try { const x = new URL(u); return PAYANTE.test(x.hostname) || /^\/(fr\/)?fnac-spectacles\//.test(x.pathname); } catch (e) { return false; } };

function montants(t) {
  const out = []; let m; MONTANT.lastIndex = 0;
  while ((m = MONTANT.exec(t))) {
    const v = parseFloat(m[1].replace(/[ .]/g, "") + "." + (m[2] || m[3] || "0"));
    out.push({ v, i: m.index, fin: m.index + m[0].length });
  }
  return out;
}
const euros = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",")) + " €";
// montants d'entrée : annoncés par « tarif », « entrée », « prix », « PAF »… dans les 90 signes qui précèdent
function montantsEntree(texte) {
  const t = fold(texte), mots = []; let m; MOT_PRIX.lastIndex = 0;
  while ((m = MOT_PRIX.exec(t))) mots.push(m.index);
  return montants(t).filter((x) => {
    const avant = t.slice(Math.max(0, x.i - 45), x.i), apres = t.slice(x.fin, x.fin + 30);
    if (x.v > 500 || PAS_ENTREE_AVANT.test(avant) || PAS_ENTREE_APRES.test(apres)) return false;
    const mot = mots.filter((i) => i < x.i && x.i - i <= 90).pop(); // le mot « tarif », « entrée »… le plus proche avant le montant
    return mot !== undefined && !PARKING.test(t.slice(mot, x.i)) && !PARC_AVANT.test(t.slice(Math.max(0, x.i - 150), x.i)) && !PARKING_APRES.test(t.slice(x.fin, x.fin + 45));
  });
}
const COND_GRATUIT = /\b(moins de|- ?de|-\s?\d+|jusqu'a|avant|enfants?|adherents?|abonnes?|etudiants?|accompagnateurs?|sous condition|sous reserve d'achat|pour les|premiers?|chomeurs?|demandeurs?|rsa|habitants?|residents?|beneficiaires?|membres?|scolaires?|pass)\b/;
const NON_GRATUIT = /\b(non|pas|ne sont pas|n'est pas) gratuit/;
const MOT_GRATUIT = /\bgratuit(e|s|es|ement)?\b|\b(entree|acces) libre\b|\bfree\b(?! (style|jazz|party|ride|parking|fight))/;

function prixConditions(cond) {
  const brut = String(cond || "").replace(/\s+/g, " ").trim(), t = fold(brut);
  if (!t) return INCONNU;
  const court = brut.length > 60 ? brut.slice(0, 60) : brut, payants = montants(t).filter((x) => x.v > 0);
  if (NON_GRATUIT.test(t)) return "Payant · " + court;
  if (!MOT_GRATUIT.test(t)) return montants(t).length && !payants.length ? "Gratuit" : court;
  if (payants.length) return "Payant · " + court; // « Gratuit pour les moins de 12 ans, 8 € » : l'appli lit « Payant »
  if (/\bpayant/.test(t)) return "Gratuit sous conditions";
  // « Gratuit pour tous », « Gratuit, enfants accompagnés » restent gratuits ; « Gratuit pour les moins de 26 ans » : sous conditions
  if (/gratuit(e|s|es)?( et libre)? ?[(:,-]? ?(pour|aux|jusqu'a|avant|sous|avec|des|reserve|- ?de|- ?\d|le premier|moins)\b(?! (tous|toutes|tout|le public|publics?|reservation|inscription))/.test(t)) return "Gratuit sous conditions";
  return "Gratuit";
}

// gratuité clairement annoncée pour la sortie elle-même (pas le parking, le vin chaud, la navette…)
const SUJET = "(?:evenements?|spectacles?|concerts?|animations?|ateliers?|visites?|expositions?|expo|seances?|projections?|conferences?|rencontres?|manifestations?|festival|soirees?|marche|entree|acces|participation|activites?|initiations?)";
const GRATUIT_SUR = new RegExp("(?:^|[.!?;:•|()\\n*–—-]|,)\\s*(?:tarifs? ?:? ?|prix ?:? ?|entree ?:? ?|c'est |acces )?(?:100 ?% |totalement |entierement )?gratuit(?:e|s|es)?\\s*(?:et (?:ouvert|libre|accessible|sans)[^.;!?]{0,40}|,? ?(?:sur|sans) (?:reservation|inscription)[^.;!?]{0,20}|pour tous|a tous)?\\s*(?:$|[.!?;,•|()\\n*–—-])"
  + "|\\b(?:entree|acces) libre\\b");
// « spectacle gratuit », « conférences gratuites » : seulement si c'est bien la sortie elle-même (le mot est dans le titre) ;
// « ateliers gratuits pour les enfants » dans un marché de Noël ne dit rien du reste
const SUJET_GRATUIT = new RegExp("\\b(" + SUJET.slice(3, -1) + ") (?:est |sont |entierement |totalement )?(?:libre et )?gratuit(?:e|s|es)?\\b");
function sujetGratuit(t, titre) {
  const m = SUJET_GRATUIT.exec(t); if (!m) return false;
  return /^(entree|acces|participation|evenement|manifestation)/.test(m[1]) || titre.includes(m[1].replace(/s$/, ""));
}
const GRATUIT_AUTRE = /\b(parking|navettes?|degustations?|boissons?|vin chaud|chocolat chaud|verre|cafe|gouter|essai|transport|bus|stationnement|vestiaire|consommation|livraison|application|catalogue|livret) (est |sont |offerte?s? et )?(gratuit|offert)|gratuit(e|es|s)? (pour|aux|jusqu|avant|des|- ?de|sous|le premier|moins)\b(?! (tous|toutes|petits et grands))|\b(visite|entree|acces)( est)? (gratuite?|libre) (pour|aux|des|jusqu|avant|avec|sous)\b(?! (tous|toutes))|\binscription (est )?gratuite/;
const PAYANT = /\bpayant|\bbillet(terie|s)?\b|\btarif (reduit|plein|normal)|\bparticipation (financiere|aux frais)|\bchapeau\b|\breglement\b|\ba regler\b|\bachat\b/;

function prixDuTexte(ev) {
  const t = fold(String(ev.title || "") + " . " + String(ev.description || "").replace(/source : datatourisme.*$/i, ""));
  const tous = montants(t);
  if (!tous.length) {
    if ((GRATUIT_SUR.test(t) || sujetGratuit(t, fold(ev.title))) && !GRATUIT_AUTRE.test(t) && !NON_GRATUIT.test(t) && !PAYANT.test(t)) return "Gratuit";
    return "";
  }
  const l = montantsEntree(t).filter((x) => x.v > 0); if (!l.length) return "";
  const min = Math.min(...l.map((x) => x.v));
  return l.every((x) => x.v === min) && tous.length === l.length && !/\b(a partir de|des) ?$/.test(t.slice(Math.max(0, l[0].i - 14), l[0].i)) ? euros(min) : "Dès " + euros(min);
}

// deuxième lecture, seulement si la première n'a rien trouvé : phrases courantes des mairies et offices de tourisme (28/12/2026)
const LIBRE = /\b(participation|contribution|tarif|prix|entree a prix|sortie) (?:est )?(?:libre|au chapeau)\b|\b(?:entree|acces) (?:libre|gratuite?)[ ,(]+au chapeau\b/;   // jamais « l'ours au chapeau rouge »
const POUR_TOUS = /\b(gratuit(?:e|es|s)?|libre) (pour (?:toute?s? (?:la|les) famill\w+|petits et grands|tous|toutes|les enfants, parents)|aux (?:horaires|heures|jours)|avec places limitees|de \d{1,2} ?h)/g;
const GRATUIT_SEUL = /(?:^|[.!?;:•|()\/\n–—-]) ?(?:entree |acces |visite )?(?:libre et |entierement |totalement )?gratuite?(?= ?(?:$|[.!?;,:•|()\/\n–—-]|et (?:pour tous|en libre|en acces|accessible|convivial|ouvert|sans)))/;
const CECI_GRATUIT = /\b(?:cet(?:te)?|ce) (?:atelier|animation|activite|spectacle|visite|exposition|evenement|concert|rencontre|conference|projection|parcours-spectacle)[^.!?;:]{0,25}\bgratuit|\b(?:une activite|animation|visite|venue|evenement|exposition|projection) (?:libre et |festif et |accessible )?gratuit(?:e|ement)?(?= ?(?:$|[.!?,;]))|\bouvert gratuitement au public\b/;
const PAR_PERSONNE = /^ ?(?:\/|par) ?(?:pers(?:onnes?)?\b\.?|adultes?\b)/;
function prixPhraseCourante(ev) {
  const t = fold(String(ev.title || "") + " . " + String(ev.description || "").replace(/source : datatourisme.*$/i, "").replace(/\s*\n\s*/g, " | ")).replace(/ \| /g, " . ");
  if (/\binscription gratuite, chacun paie son repas\b/.test(t)) return "Payant · chacun paie son repas";   // l'inscription est gratuite, pas la sortie
  if (/\binscription gratuite sur randodate\b/.test(t)) return "Inscription gratuite sur RandoDate";
  const tous = montants(t);
  if (tous.length) {
    // « 80 €/personne », « 75 € par personne » : jamais un supplément, un acompte ni un « moins de »
    if (/\b(lotos?|quines?|bingo)\b/.test(t)) return "";
    const l = tous.filter((x) => x.v > 0 && x.v <= 500 && PAR_PERSONNE.test(t.slice(x.fin, x.fin + 16)));
    if (!l.length || /supplement|en plus\b|\bdegressi/.test(t) || l.some((x) => /(\+|moins de|acompte( de)?|valeur( de)?|jusqu'a|\d a) ?$/.test(t.slice(Math.max(0, x.i - 14), x.i)))) return "";
    if (l.length !== tous.length) return "";   // un autre montant, dont on ne sait pas ce qu'il paie : on ne choisit pas
    if (/\bmenus?\b/.test(t.slice(Math.max(0, l[0].i - 30), l[0].i)) && !REPAS.test(fold(ev.title)) && !/reveillon|sylvestre/.test(fold(ev.title))) return "";   // le repas de midi d'une marche
    const bas = Math.min(...l.map((x) => x.v));
    return (tous.length > 1 || /\b(a partir de|des) ?$/.test(t.slice(Math.max(0, l[0].i - 14), l[0].i)) ? "Dès " : "") + euros(bas);
  }
  if (LIBRE.test(t) && !/(inscription|atelier|initiation)[^.;]{0,20}prix libre/.test(t) && !/\blivres [^.;]{0,15}prix libre/.test(t)) return "Participation libre";
  const u = t.replace(POUR_TOUS, "$1 .");
  if (GRATUIT_AUTRE.test(u) || NON_GRATUIT.test(u) || PAYANT.test(u) || /\bgratuits? (le|les|un|une|chaque) /.test(u)) return "";
  return GRATUIT_SEUL.test(u) || CECI_GRATUIT.test(u) || /\b(entree|acces) libre\b/.test(u) || sujetGratuit(u, fold(ev.title)) ? "Gratuit" : "";
}

const HEURE = "(?:\\d{1,2} ?(?:h|:)|minuit|midnight|\\d{1,2} ?(?:am|pm))";
const GRATUIT_AVANT = new RegExp("\\b(?:gratuite?s?|free(?: pass| entry| entrance)?|offerte?|entree libre)\\b[^.!?;]{0,25}\\b(?:avant|avt|before|until|till|jusqu'a|jusqu'au)\\b ?(?:l')?" + HEURE + "|\\bpayante? (?:a partir de|apres|des)\\b|\\bpuis \\d+ ?(?:€|euros?)");
const MONTANT_AVANT = new RegExp("\\d+ ?(?:€|euros?) ?(?:avant|before|apres|after)\\b");
const REPAS = /\b(menus?|diners?|dejeuners?|brunchs?|repas|buffets?|banquets?)\b/;
function fauxGratuit(ev) {
  if (!/^gratuit$/i.test(String(ev.price || "").trim())) return "";
  const t = fold(ev.title + " . " + (ev.description || ""));
  if (GRATUIT_AVANT.test(t)) return "Gratuit sous conditions";
  // « Menu de la St Sylvestre, 80 €/personne » : c'est le repas qu'on vient prendre, il n'est pas gratuit
  const repas = montants(t).filter((x) => x.v >= 5 && /^\s*(?:\/|par|la|)\s*(?:pers\b|personnes?\b|adultes?\b|convives?\b)/.test(t.slice(x.fin, x.fin + 20)));
  if (repas.length && REPAS.test(fold(ev.title))) return "Dès " + euros(Math.min(...repas.map((x) => x.v)));
  if (repas.length && REPAS.test(t)) return MOT_GRATUIT.test(t) ? "Gratuit sous conditions" : "Prix : voir la description";   // « Repas avec DJ, menu 75 €/pers. » : rien ne dit que c'est gratuit
  if (/friperie/.test(t)) return ""; // les montants sont ceux des vêtements
  if (MONTANT_AVANT.test(t) || montantsEntree(t).some((x) => x.v > 0)) return MOT_GRATUIT.test(t) ? "Gratuit sous conditions" : "Prix : voir la description";
  return "";
}

// Shotgun donne le prix du billet le moins cher : 0 € peut être un pass limité ou valable avant minuit, puis l'entrée est payante
// (Le Sucre, 26/12/2026 : affiché « Gratuit », en réalité 12 puis 16 €). « Gratuit » seulement si l'organisateur l'écrit lui-même.
const PAS_LA_SORTIE = /\b(boissons?|verres?|shots?|consos?|consommations?|vestiaires?|parking|navettes?|bouteilles?|gouter|cadeaux?|places?|tickets?|billets?|reservations?|inscriptions?)\b[^.!?;:•]{0,20}$/;
const GRATUIT_CERTAINS = /^[^.!?;•]{0,40}\b(filles?|femmes?|girls?|ladies|women|etudiants?|students?|enfants?|moins de|adherents?|membres?|abonnes?|premier(e?s)?|first|prems?|quantite limitee|limited|sur liste|guest ?list|anniversaires?|sous condition|av(?=[. ]*\d)|de \d{1,2} ?h ?\d* a)\b/;
function prixBilletZero(titre, texte) {
  const ev = { price: "Gratuit", title: titre, description: texte }, f = fauxGratuit(ev); if (f) return f;
  const t = fold(titre + " . " + texte), re = new RegExp(MOT_GRATUIT.source, "g"); let m, certains = false;
  if (NON_GRATUIT.test(t)) return "";
  while ((m = re.exec(t))) {
    if (PAS_LA_SORTIE.test(t.slice(Math.max(0, m.index - 45), m.index)) && !/libre/.test(m[0])) continue;
    if (GRATUIT_CERTAINS.test(t.slice(m.index + m[0].length)) || /\b(filles?|femmes?|girls?|ladies)\b[^.!?;•]{0,15}$/.test(t.slice(0, m.index))) { certains = true; continue; }
    return "Gratuit";
  }
  return certains ? "Gratuit sous conditions" : "";
}

const cle = (e, h) => String(e.city) + "|" + fold(e.title).replace(/[^a-z0-9]+/g, " ").trim() + "|" + e.date + (h ? "|" + String(e.time || "").slice(0, 5) : "");
function indexPrix(listes) {
  const parId = new Map(), parCle = new Map();
  for (const l of listes) for (const e of l || []) {
    if (!e || sansMontant(e.price) || !/\d ?(€|eur)|gratuit|libre/i.test(e.price)) continue; // « Billet: 24 » sans euro : pas repris
    if (GRATUIT_PAR_DEFAUT.test(e.link || "") && /^gratuit/i.test(String(e.price).trim())) continue; // sinon la fiche corrigée reprendrait ici son propre faux « Gratuit »
    parId.set(String(e.id), e);
    const k = cle(e, true); if (!parCle.has(k)) parCle.set(k, e); else if (parCle.get(k) && parCle.get(k).price !== e.price) parCle.set(k, null); // deux prix différents : on ne choisit pas
  }
  return { parId, parCle };
}
function prixAutreSource(ev, idx) {
  if (!sansMontant(ev.price)) return null;
  const vus = (Array.isArray(ev.anciensIds) ? ev.anciensIds : []).map((x) => idx.parId.get(String(x))).filter(Boolean)
    .filter((x) => x.date === ev.date && (!x.time || !ev.time || x.time === ev.time));
  if (vus.length && new Set(vus.map((x) => x.price)).size === 1) return vus[0];
  return (ev.time && idx.parCle.get(cle(ev, true))) || null;
}

// Agendas qui écrivent « Gratuit » partout, même pour un réveillon à 139 € ou une pièce de théâtre (vérifié le 26/12/2026 chez jds.fr et tourismeloiret.com) :
// leur « Gratuit » ne compte que si le texte de l'organisateur le dit aussi.
const GRATUIT_PAR_DEFAUT = /openagenda\.com\/test-loiret-tourinsoft\//;
// passage complet dans split-data.js (après le tri des doublons)
function completerPrix(items, sources) {
  const n = { autreSource: 0, texte: 0, texteGratuit: 0, fauxGratuit: 0 }, idx = indexPrix(sources);
  for (const ev of items) {
    if (ev.isPlace) continue;
    if (GRATUIT_PAR_DEFAUT.test(ev.link || "") && /^gratuit$/i.test(String(ev.price || "").trim())) { ev.price = prixBilletZero(ev.title, ev.description || "") || INCONNU; n.fauxGratuit++; if (!sansPrix(ev.price)) continue; }
    const f = fauxGratuit(ev); if (f) { ev.price = f; n.fauxGratuit++; continue; }
    if (!sansMontant(ev.price)) continue;
    const a = prixAutreSource(ev, idx);
    if (a) { ev.price = a.price; ev.priceSource = a.source; n.autreSource++; const g = fauxGratuit(ev); if (g) ev.price = g; continue; }
    if (!sansPrix(ev.price)) continue; // « Billetterie en ligne » : le prix est chez la billetterie, le texte n'est qu'un résumé
    const p = prixDuTexte(ev) || prixPhraseCourante(ev);
    if (p && !(p === "Gratuit" && (enVente(ev.link) || enVente(ev.billetterie)))) { ev.price = p; ev.priceSource = "description"; if (p === "Gratuit") n.texteGratuit++; else n.texte++; }
  }
  return n;
}
// prix d'une fiche que le tri des doublons va retirer : son titre permet encore de la retrouver chez une autre source
function chercheurPrix(sources) { const idx = indexPrix(sources); return (ev) => prixAutreSource(ev, idx); }
module.exports = { enVente, chercheurPrix, prixConditions, prixDuTexte, prixPhraseCourante, fauxGratuit, prixBilletZero, completerPrix, sansPrix, sansMontant, INCONNU };
