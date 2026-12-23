// Whazup — pages « Concerts à … » et « Spectacles à … » : 90 jours au lieu de 14, car les places s'achètent des semaines à l'avance.
// - Une pièce jouée 20 fois au même endroit compte pour UNE sortie, montrée à sa première date avec le nombre de dates : aucun chiffre gonflé.
// - Liste rangée par mois, avec un maximum par mois, pour que les mois suivants soient visibles aussi dans les grandes villes.
// Utilisé par city-pages.js. POUR ANNULER : dans city-pages.js, mettre LOIN_THEMES à new Set().
const JOURS_LOIN = 90, MAX_PAR_MOIS = 50;
const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
// titres trop vagues : deux dates sont peut-être deux sorties différentes, on ne les réunit pas
const VAGUE = /^(grand |petit |les |le |un |une |soiree )*(concerts?|spectacles?|theatre|danse|cirque|humour|musique|jazz|recital|orgue|chorale|scene ouverte|jam( session)?|open mic|karaoke|stand up|comedy club|improvisation|impro|cabaret)( de noel| du nouvel an| gratuit| live)?$/;

// l : sorties triées par date ; rend une sortie par titre + lieu, avec __n (nombre de jours) et __fin (dernier jour)
function regrouper(l, { titleKey, nameKey, venueOf, ville }) {
  const v = nameKey(ville), m = new Map();
  for (const e of l) {
    const t = titleKey(e.title) || nameKey(e.title), s = nameKey(venueOf(e)), lieu = (" " + s + " ").replace(" " + v + " ", " ").trim() || s;
    const k = t + "|" + lieu + (VAGUE.test(t) ? "|" + e.date + "|" + (e.time || "") : "");
    if (!m.has(k)) m.set(k, { e, jours: new Set() });
    m.get(k).jours.add(e.date);
  }
  return [...m.values()].map(({ e, jours }) => Object.assign({}, e, { __n: jours.size, __fin: [...jours].sort().pop() }));
}
// [{ titre: "Janvier 2027", l: [...] , reste }]
function parMois(l, max = MAX_PAR_MOIS) {
  const m = new Map();
  for (const e of l) { const k = e.date.slice(0, 7); if (!m.has(k)) m.set(k, []); m.get(k).push(e); }
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, x]) => ({ titre: MOIS[+k.slice(5) - 1] + " " + k.slice(0, 4), l: x.slice(0, max), reste: Math.max(0, x.length - max) }));
}
module.exports = { JOURS_LOIN, regrouper, parMois };
