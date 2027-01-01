// prix-lisible.js — l'étiquette de prix dit un prix, pas un bout de phrase (30 déc. 2026). Appelé par split-data.js, après prix.js.
// Constat : OpenAgenda range dans « conditions » des phrases entières, coupées à 60 signes par le robot. L'étiquette affichait
// « Dispositif itinérant accueilli dans différentes structures e », une adresse internet, ou « 8 » sans euro.
// Règle : aucun prix n'est inventé, et rien n'est perdu : une phrase nettement raccourcie est remise à la fin du texte (« Bon à savoir : … »).
//  1. « 8 » : « 8 € » ; « CHF 0.- » : « Gratuit » ; « 0 » seul ne dit rien (case laissée à zéro) : prix à vérifier ;
//  2. phrase coupée qui contient des montants : arrêtée à la fin d'un morceau entier, jamais au milieu d'un mot ;
//  3. phrase coupée ou adresse sans montant : « Sur inscription », « Sur réservation », « Payant », sinon prix à vérifier.
// Une phrase courte et entière (« Tarifs habituels », « Participation libre ») n'est jamais touchée.
// Pour annuler : retirer la ligne « prix-lisible.js » de split-data.js.
"use strict";
const INCONNU = "Voir sur place", COUPE = 60;
//  4. étiquette entière qui ne dit rien du prix (« Renseignements », « NC », « Tarif B », « Voir modalités sur le site », 1er janv. 2027) : prix à vérifier,
//     la fiche donne alors le lien pour le demander ; fautes de frappe (« Gartuit », « Entré libre ») : écrites correctement.
const SANS_REPONSE = new RegExp("^(?:" + ["[-/.?]+", "n\\.?c\\.?", "(?:sur )?renseignements?", "(?:nous )?contacte[rz](?: la structure)?", "(?:a|à) (?:pr[ée]ciser|d[ée]finir|confirmer|venir)", "non communiqu[ée]s?",
  "(?:(?:tarifs?|payant),? ?)?(?:tarifs? )?(?:non communiqu[ée]s?|(?:a|à) venir|variables?|en ligne|(?:a|à) confirmer|diff[ée]rents selon les propositions)", "(?:divers|autres?) (?:prix|tarifs?)(?: — non communiqu[ée])?", "other rates", "tarifs? [a-d]", "tout public ?[-/] ?tarif [a-d]",
  "voir (?:en ligne|(?:les )?tarifs?|(?:le )?programme|l'affiche|(?:la )?billetterie(?: en ligne)?|modalit[ée]s sur le site de l'organisateur|tarifs aupr[èe]s du cin[ée]ma)", "retrouvez nos tarifs sur notre site", "tous les tarifs sur l'affiche", "tarifs sur le site de [\\w-]+", "tarifs et (?:billetterie|r[ée]servation) (?:a|à) consulter en ligne",
  "billetterie (?:(?:a|à) venir|du lieu|des lieux programmant le spectacle)", "d[ée]pend des lieux", "selon (?:concerts|les sites|cin[ée]ma)", "variable selon spectacle", "en fonction des [ée]v[ée]nements", "horaire en attente", "adulte, jeunesse(?:, famille)?", "esp[eè]ces?", "organis[ée] par .{3,50}", "projection en diff[ée]r[ée]", "s[ée]ance en version originale sous-titr[ée]e"].join("|") + ")\\.?$", "i");
const FAUTES = [[/^(?:entr[ée]e? )?(?:gartuite?|gratis)\.?$/i, "Gratuit"], [/^entr[ée]e? libre\.?$/i, "Entrée libre"], [/^entr[ée]e eu chapeau\.?$/i, "Participation libre"]];
const MONTANT = /\d{1,4}(?:[.,]\d{1,2})?\s*(?:€|euros?\b|eur\b)(?:\s?\d{2}\b)?|chf\s*\d+(?:[.,]\d+)?(?:\.-)?/gi;
// ce qui suit le dernier montant compte (« 2 € en supplément de l'entrée ») : on s'arrête à la fin d'un morceau entier, sinon « … »
function couper(s, fin) {
  if (/[.!?)]$/.test(s)) return s;
  const q = s.slice(fin), par = q.lastIndexOf("(") > q.lastIndexOf(")") ? q.lastIndexOf("(") : -1, r = par >= 0 ? q.slice(0, par) : q;
  if (par >= 0) return (s.slice(0, fin) + r).replace(/[\s,;:/|·–-]+$/, "");
  const p = Math.max(...[". ", " ; ", "; ", " | ", " / ", " - ", " – ", " · "].map((x) => r.lastIndexOf(x)));
  if (p >= 0) return (s.slice(0, fin) + r.slice(0, p)).replace(/[\s,;:/|·–-]+$/, "");
  return (s.slice(0, fin) + r.replace(/\s*\S*$/, "").replace(/[\s,;:/|·–-]*\d*$/, "")).trim() + (r.trim() ? "…" : "");
}
function lisible(prix) {
  const p = String(prix || "").replace(/\s+/g, " ").trim().replace(/(\d)\.(\d\d)00(?= ?€)/g, "$1,$2"), sans = p.replace(/^payant\s*·\s*/i, ""), payant = sans !== p;
  if (/^\d{1,3}(?:[.,]\d{1,2})?$/.test(sans)) return +sans.replace(",", ".") > 0 ? sans.replace(".", ",") + " €" : INCONNU;
  if (/^(?:chf\s*0(?:\.-|\.00)?|0\s*chf)$/i.test(sans)) return "Gratuit";
  const droit = p.replace(/’/g, "'"); if (SANS_REPONSE.test(droit)) return INCONNU;
  for (const [re, bon] of FAUTES) if (re.test(droit)) return bon;
  const coupee = sans.length >= COUPE - 1, lien = /https?:|www\.|@/i.test(sans);
  if (!coupee && !lien) return p;
  const m = [...sans.matchAll(MONTANT)].pop();
  if (m) return (payant ? "Payant · " : "") + couper(sans, m.index + m[0].length);
  const libre = /\b(prix|participation|tarif) libre|libre participation|au chapeau/i.test(sans), gratuit = /gratuit|\b(entr[ée]e|acc[èe]s) libre/i.test(sans);
  if (payant) return gratuit && /\b(pour|moins|enfants?|scolaires|dimanche)\b/i.test(sans) && !/(pas|non) gratuit/i.test(sans) ? "Payant · gratuit sous conditions" : "Payant";
  if (libre) return "Participation libre";
  if (gratuit) return p;                                       // « Gratuit sur inscription… » : prix.js a déjà tranché
  if (/(?:compris|inclus)e?s? (?:dans|avec) l(?:e|a|')\s?(?:billet|droit|prix|entr[ée]e)/i.test(sans.replace(/’/g, "'"))) return "Avec le billet d'entrée";
  if (/inscription|s'inscrire/i.test(sans.replace(/’/g, "'")) && !/sans inscription/i.test(sans)) return "Sur inscription";
  if (/r[ée]servation|r[ée]server/i.test(sans) && !/sans r[ée]servation/i.test(sans)) return "Sur réservation";
  return INCONNU;
}
const plat = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9à-ÿ]+/g, " ").trim();
function rendreLisibles(items) {
  let n = 0;
  for (const e of items) {
    if (e.isPlace || !e.price) continue;
    const avant = String(e.price).replace(/\s+/g, " ").trim(), apres = lisible(avant);
    if (apres === avant) continue;
    e.price = apres; n++;
    const reste = avant.replace(/^payant\s*·\s*/i, "");
    if (reste.length < 20 || reste.length - apres.replace(/^Payant · /, "").length < 25 || typeof e.description !== "string" || plat(e.description).includes(plat(reste).slice(0, 40))) continue;
    const suite = reste.length >= COUPE - 1 && !/[.!?]$/.test(reste) ? reste.replace(/\s+\S*$/, "").replace(/[\s,;:/|·.–-]+$/, "") + "…" : reste;   // le dernier mot est coupé
    const src = /\s*Source\s*:[^\n]*$/i.exec(e.description), corps = src ? e.description.slice(0, src.index) : e.description;
    e.description = corps.replace(/\s+$/, "") + (corps.trim() ? "\n\n" : "") + "Bon à savoir : " + suite + (src ? "\n\n" + src[0].trim() : "");
  }
  return n;
}
module.exports = { lisible, rendreLisibles };
