// saint-valentin.js — pages « Que faire pour la Saint-Valentin à … » (janv. 2027). Utilisé par city-pages.js.
// Presque aucune ville n'a 5 sorties qui portent ce nom. La page montre donc deux listes séparées, et le dit :
//   - « Prévues pour la Saint-Valentin » : le titre le dit (pages-saison.js, estDe) ;
//   - « Autres idées de sortie à deux » : concerts, spectacles et soirées du 12 au 14 février, à partir de 17 h, sans ce qui s'adresse aux enfants.
"use strict";
const { enFamille } = require("./en-famille.js");
const MIN_TOTAL = 8, MIN_SANS = 15;   // 8 sorties en tout ; 15 si aucune n'est prévue spécialement
const plat = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").toLowerCase();
const PAS_A_DEUX = /\b(enfants?|famille|jeune public|petits|petites|kids|guignol|baby|comptines|mamans|ados?|adolescents?|scolaires?|celibataires?|conferences?|ateliers?|cours|stages?|initiation|cuisinez|audition|repetition|loto|belote|tarot|tournoi|don du sang|match|catch|quiz|cine.?club|projections?|telethon|rave|techno|hardcore|dub|conseil|reunion|assemblee|annulee?s?|reportee?s?|complet)\b|annul|report/;
// « Folia » et « Folia - Tournée », « KYO » deux fois : une seule
const cle = (t) => plat(t).replace(/\s*[([].*?[)\]]/g, "").replace(/\s+[-–—|]\s+.*$/, "").replace(/[^a-z0-9]+/g, " ").trim();
function trier(ev, { an, estDe, doute }) {
  const du = an + "-02-12", au = an + "-02-14", vus = new Set(), une = (e) => {   // même titre, ou même jour et mêmes deux premiers mots (« Ben PLG + Rob », « Ben Plg - Caen »)
    const k = cle(e.title), k2 = e.date + "|" + k.replace(/^(le|la|les|l) /, "").split(" ").slice(0, 2).join(" "); if (!k || vus.has(k) || vus.has(k2)) return false; vus.add(k); vus.add(k2); return true; };
  const ok = ev.filter((e) => !e.isPlace && !doute(e));
  const special = ok.filter((e) => e.date >= an + "-02-06" && e.date <= an + "-02-15" && estDe(e)).filter(une);
  const idees = ok.filter((e) => e.date >= du && e.date <= au && /^(Musique|Spectacles|Soirée)$/.test(e.category || "") && e.time && e.time >= "17:00" && !PAS_A_DEUX.test(plat(e.title)) && !enFamille(e)).filter(une);
  const n = special.length + idees.length;
  return n >= (special.length ? MIN_TOTAL : MIN_SANS) ? { special, idees, n, du, au } : null;
}
module.exports = { trier, cle };
