// openagenda-fiche.js — ce que la fiche OpenAgenda dit déjà et que le robot jetait (déc. 2026).
// OpenAgenda envoie, avec chaque sortie, le texte complet de l'organisateur et le lien d'inscription. Le robot ne gardait que
// le résumé : un prix écrit seulement dans le texte complet était perdu, et « Réserver » manquait quand le lien mène à une billetterie.
//  - prix : seulement si la fiche n'en a pas, avec les règles prudentes de prix.js. Le texte complet n'est gardé (son début) que si la fiche n'a presque pas de description (textes-organisateur.js).
//  - lien : seulement une billetterie connue (même liste que « Réserver » dans nouveau/ameliorations.js).
// Aucune demande de plus à OpenAgenda. Pour annuler : retirer les lignes « openagenda-fiche.js » des deux robots openagenda-*.js.
"use strict";
const { extrait, mention } = require("./textes-organisateur.js"), { sansTexte } = require("./textes-repris.js");
const { prixDuTexte, sansPrix, enVente } = require("./prix.js");
const BILLETTERIE = /(^|\.)(ticketmaster\.fr|shotgun\.live|fnacspectacles\.com|francebillet\.com|billetweb\.fr|helloasso\.com|weezevent\.com|digitick\.com|eventbrite\.(fr|com)|dice\.fm|seetickets\.com|yurplan\.com|billetreduc\.com)$/;
const MAX_TEXTE = 2000, MAX_MONTANTS = 6, MIN_EUROS = 3, MIN_VENTE = 5 /* billetterie payante : moins de 5 €, ou « gratuit », parle d'autre chose (parking, vestiaire, enfants) */, MAX_EUROS = 150;

const nu = (h) => String(h || "").replace(/<(br|\/p|\/li|\/h\d|\/div|\/td)\b[^>]*>/gi, " . ").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&euro;/g, "€").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "'").replace(/[*_#]{1,3}/g, " ").replace(/\n+/g, " . ").replace(/\s+/g, " ").trim();
// « de 10 à 64 € » : le premier montant n'a pas son « € », il serait ignoré et on annoncerait 64 €
const plages = (t) => t.replace(/(\d+(?:[.,]\d{1,2})?)(?= ?(?:à|a|-|–|\/|ou|et) ?\d+(?:[.,]\d{1,2})? ?(?:€|euros?\b))/gi, "$1 €");

function prixTexteComplet(titre, texte) {
  const t = plages(nu(texte));
  if (!t || t.length > MAX_TEXTE) return ""; // un très long texte parle souvent de plusieurs sorties
  if (new Set((t.match(/\d+(?:[.,]\d+)? ?(?:€|euros?\b)/gi) || []).map((x) => parseFloat(x.replace(",", ".")))).size > MAX_MONTANTS) return "";
  const p = prixDuTexte({ title: titre, description: t });
  // un long texte peut citer un tarif sans donner les autres : « Dès », jamais un prix ferme
  const m = /(\d+(?:,\d+)?) €/.exec(p); if (!m) return p;
  const v = parseFloat(m[1].replace(",", ".")); // 2 € d'adhésion, 300 € d'emplacement : trop souvent autre chose que l'entrée
  return v < MIN_EUROS || v > MAX_EUROS ? "" : /^\d/.test(p) ? "Dès " + p : p;
}

// inscription : liste de { type, value }, ou la même liste en texte (jeu de données ouvert), ou de simples adresses
function lienBilletterie(reg) {
  let l = reg;
  if (typeof l === "string") { try { l = JSON.parse(l); } catch (e) { l = l.split(/[\s,;]+/); } }
  for (const x of [].concat(l || [])) {
    const v = String((x && typeof x === "object" ? x.value || x.link : x) || "").trim();
    if (!/^https?:\/\//i.test(v)) continue;
    try { const u = new URL(v); if (BILLETTERIE.test(u.hostname) && u.pathname.length > 1) return u.href.replace(/^http:/, "https:"); } catch (e) {}
  }
  return "";
}

// o : la fiche préparée par le robot ; texte et inscription : ce qu'OpenAgenda a envoyé
function completer(o, texte, inscription, droits) {
  const b = lienBilletterie(inscription);
  if (sansPrix(o.price)) { const p = prixTexteComplet(o.title, texte), v = parseFloat((/\d+(?:,\d+)?/.exec(p) || ["0"])[0].replace(",", ".")); if (p && !(v < MIN_VENTE && (enVente(b) || enVente(o.link)))) { o.price = p; o.priceSource = "texte complet OpenAgenda"; } }
  if (b && b !== o.link) o.billetterie = b;
  const m = sansTexte(o) && mention(droits); // jamais de texte repris sans sa mention de source
  if (m) { const t = extrait(texte); if (t) o.texteComplet = { t, mention: m }; }
  return o;
}
module.exports = { completer, prixTexteComplet, lienBilletterie };
