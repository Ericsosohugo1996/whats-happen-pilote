// prix-officiels.js — le prix que l'office de tourisme écrit en toutes lettres dans DATAtourisme (31 déc. 2026).
// Constat (essai du 31/12 sur 4 000 sorties) : une sortie sur quatre a une rubrique « offers » SANS montant chiffré, mais avec
// « Gratuit » coché, ou « Plein 19 € / Réduit 17 € » en texte. Nos robots ne lisaient que les montants chiffrés : prix inconnu.
// tourisme-loin.js lit déjà toutes les sorties chaque jour (mêmes demandes, aucune de plus) et range ces prix dans prix-officiels.json ;
// split-data.js appelle appliquer(), seulement pour une fiche sans prix.
// Règle : rien n'est deviné. Une condition, une adhésion, une invitation, une boisson : on ne dit rien, le prix reste à vérifier.
// Pour annuler : supprimer prix-officiels.json, puis lancer « Découper les données par ville ».
"use strict";
const fs = require("fs");
const { sansPrix, fauxGratuit, enVente } = require("./prix.js"), { lisible } = require("./prix-lisible.js");
const FICHIER = "prix-officiels.json";
const liste = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();
const fr = (x) => { const v = x && typeof x === "object" && !Array.isArray(x) ? x["@fr"] || x.fr : typeof x === "string" ? x : ""; return liste(v).filter((s) => typeof s === "string").join(" / ").trim(); };
const cles = (x) => liste(x).map((v) => String((v && v.key) || "").split("#").pop()).filter(Boolean);
const MONTANT = /(\d{1,4})(?:[.,](\d{1,2}))?\s*(?:€|euros?\b)/g;
// montants ou « gratuit » qui parlent d'autre chose que l'entrée
const AUTRE = /adhesion|cotisation|invitation|exposants?|emplacement|\bstands?\b|metre|\/ ?ml\b|\bverre|boisson|consommation|caution|location|\blots?\b|\bbons? d'achat|non communique|a venir|l'annee|par an\b|\/ ?an\b|trimestre|parking|offert/;
const LIBRE = /^(?:(?:l'|tarif ?:? ?)?(?:entree|acces|visite|evenement|animation|activite|spectacle|concert|exposition|c'est)s? ?:? ?)?(?:est )?(?:libre et gratuite?|gratuite? et libre|libre|gratuite?s?|gratuitement|gratuite?s? et ouverte?s? a tous)(?: (?:pour|a) tous| pour tout le monde)?(?:[ ,.;:(–-]*(?:sans|sur) (?:reservation|inscription)s?(?: (?:obligatoire|conseillee|prealable|necessaire))?\)?| dans la limite des places disponibles)*[ .!]*$/;
const CHAPEAU = /^(?:entree ?:? ?)?(?:a )?(?:(?:prix|participation|tarif|contribution|don)s? (?:libres?|au chapeau)|libre participation|au chapeau|chapeau)(?: (?:et|mais) (?:consciente?|necessaire))?[ .!]*$/;

function prixEcrit(texte) {
  const brut = String(texte || "").replace(/\s*[\r\n]+\s*/g, " / ").replace(/\s+/g, " ").replace(/^tarifs? ?: ?(?=\D)/i, "").replace(/<br ?\/?>/gi, " ").replace(/(€)\s*\.\s*$/, "$1").trim(), t = fold(brut);
  if (!t || t.length > 400 || AUTRE.test(t)) return "";
  if (CHAPEAU.test(t)) return "Participation libre";
  if (LIBRE.test(t)) return "Gratuit";
  if (/^payante?[ .!]*$/.test(t)) return "Payant";
  const l = [...t.matchAll(MONTANT)].map((m) => +(m[1] + "." + (m[2] || "0")));
  if (!l.length || l.some((v) => v > 500) || !l.some((v) => v > 0)) return "";
  if (l.length === 1 && /\b(supplement|en plus|en sus)\b|^\+/.test(t)) return "";
  // trop long pour l'étiquette : les premiers tarifs entiers
  if (brut.length > 60) { let k = ""; for (const m of brut.split(" / ")) { if ((k + " / " + m).length > 63) break; k += (k ? " / " : "") + m; } k = k.replace(/(?: \/ )?[^/\d]*$/, (x) => (/€|euro/i.test(x) ? x : "")); if (k.lastIndexOf("(") > k.lastIndexOf(")")) k = k.slice(0, k.lastIndexOf("(")).trim(); if (/\d ?(€|euro)/i.test(k)) return /gratuit/i.test(k) ? "Payant · " + k : k; }
  const p = lisible(brut.length > 60 ? brut.slice(0, 60).replace(/[\s/;,:-]+$/, "").padEnd(59, " ") : brut);
  if (sansPrix(p) || !/\d/.test(p)) return "Payant";
  return /gratuit/i.test(p) && !/^payant/i.test(p) ? "Payant · " + p : p;   // l'appli lit « Gratuit » en premier : « 12 € - gratuit moins de 18 ans » est payant
}

// prix d'une sortie de l'API, ou "" ; les montants chiffrés restent l'affaire de priceFromApi (robots DATAtourisme)
function prixOffres(o, jour) {
  const offres = liste(o && o.offers), specs = offres.flatMap((x) => liste(x && x.priceSpecification)).filter((p) => p && !(jour && liste(p.appliesOnPeriod).length && liste(p.appliesOnPeriod).every((d) => d.endDate && d.endDate < jour)));
  if (specs.some((p) => p.price != null || p.minPrice != null || p.maxPrice != null)) return "";
  const textes = [...new Set(offres.map((x) => fr(x && x.textPriceSpecification)).filter(Boolean))];
  if (textes.length) return prixEcrit(textes.join(" / "));
  if (!specs.length) return "";
  const lus = specs.map((p) => {
    const nom = fr(p.name), info = fr(p.additionalInformation), pour = cles(p.hasEligibleAudience).filter((k) => k !== "ForAll"), regles = cles(p.hasEligiblePolicy);
    if (pour.length) return "?";
    const dits = [nom, info].filter((s) => s && !/^(tarifs?( de base| unique| normal)?|tout public|entree)$/.test(fold(s)));
    if (dits.length) { const a = dits.map(prixEcrit); if (a.every((x) => x === "Gratuit")) return regles.every((k) => k === "Free") ? "Gratuit" : "?"; return prixEcrit(dits.join(" : ")) || "?"; }
    return regles.length && regles.every((k) => k === "Free") ? "Gratuit" : "?";
  });
  const u = [...new Set(lus)];
  return u.length === 1 && u[0] !== "?" ? u[0] : "";   // deux tarifs différents, ou un tarif sans montant : on ne dit rien
}

const charger = (f) => { try { const j = JSON.parse(fs.readFileSync(f || FICHIER, "utf8")); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
// case « Gratuit » cochée sur une sortie qui se paie presque toujours (repas, ski, ciné-conférence), ou vendue en billetterie : on ne l'affiche pas
const DOUTE_TITRE = /\b(diners?|dejeuners?|repas|brunchs?|banquets?|menus?|degustations?|oenolog\w*|ski|raquettes?|premieres traces|connaissance du monde|croisieres?|lotos?|bingo|stages?|spa|massages?|escape game)\b/;
const DOUTE_TEXTE = /\b(diners?[- ](?:spectacles?|concerts?)|billetterie|tarifs? (?:plein|reduit)|payante?s?|places? en vente)\b/;
const SELON = "Gratuit selon l'office de tourisme";
function gratuitDouteux(e) { return DOUTE_TITRE.test(fold(e.title)) || DOUTE_TEXTE.test(fold(e.description)) || !!fauxGratuit({ title: e.title, description: e.description, price: "Gratuit" }) || enVente(e.link) || enVente(e.billetterie); }
function appliquer(items, prix) {
  const n = { prix: 0, gratuits: 0, gratuitsDouteux: 0 };
  for (const e of items) { if (e.isPlace || !sansPrix(e.price) || !String(e.id).startsWith("dt-")) continue; const p = prix[String(e.id).slice(3)]; if (!p) continue; if (p === "Gratuit" && gratuitDouteux(e)) { n.gratuitsDouteux++; continue; }
    e.price = p === "Gratuit" && /^(Spectacles|Musique|Musique classique)$/.test(e.category) ? SELON : p;   // un spectacle est rarement gratuit : on dit qui l'affirme
    e.priceSource = "DATAtourisme"; n[p === "Gratuit" ? "gratuits" : "prix"]++; }
  return n;
}
// 1er janv. 2027 : « La Clémence de Titus » (Opéra de Limoges, 40 à 65 €) ou un stage à 200 € s'affichaient « Gratuit » : l'office a saisi 0 €.
// « Gratuit » sans un mot dans le texte pour le confirmer : spectacle vendu en billetterie = prix à vérifier ; autre spectacle, loto, stage… = on dit qui l'affirme.
const CONFIRME = /\bgratuit|\b(?:entree|acces|visite|participation) libre|\blibre (?:acces|participation|entree)|\bchapeau\b/, GUICHET = /billetterie|\/billets?\b|shop\.utick/i;
// rencontres, étapes de création, petits concerts du midi : souvent gratuits sur réservation, la billetterie ne prouve rien
const SOUVENT_GRATUIT = /\b(rencontres?|ateliers?|cartes? blanches?|etapes? de creation|conferences?|formes en entreprise|concert-sandwich|nuits? de la lecture|visites?)\b/;
function revoirGratuits(items) {
  const n = { retires: 0, attribues: 0 };
  for (const e of items) {
    if (e.isPlace || e.price !== "Gratuit" || e.priceSource || !String(e.id).startsWith("dt-") || CONFIRME.test(fold(e.title + " " + (e.description || "")))) continue;
    const scene = /^(Spectacles|Musique|Musique classique|Festival)$/.test(e.category) && !SOUVENT_GRATUIT.test(fold(e.title));
    if (scene && (GUICHET.test(e.link || "") || GUICHET.test(e.billetterie || "") || enVente(e.link))) { e.price = "Voir sur place"; n.retires++; }
    else if (/^(Spectacles|Musique|Musique classique)$/.test(e.category) || DOUTE_TITRE.test(fold(e.title))) { e.price = SELON; e.priceSource = "DATAtourisme"; n.attribues++; }
  }
  return n;
}
module.exports = { FICHIER, prixEcrit, prixOffres, charger, appliquer, revoirGratuits };
