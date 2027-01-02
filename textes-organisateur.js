// textes-organisateur.js — texte de l'organisateur sur les fiches OpenAgenda sans description (janv. 2027). Utilisé par openagenda-fiche.js et split-data.js.
// Beaucoup d'organisateurs laissent le résumé vide et décrivent la sortie dans le texte complet, que le robot jetait.
//  - extrait() : le début de ce texte, sans balises, coupé à la fin d'une phrase, jamais réécrit. Le robot le range dans « texteComplet ».
//  - appliquer() : le découpage le montre quand la fiche n'a presque pas de texte. Appelé APRÈS la lecture des prix et des heures : ce texte ne change ni prix, ni date, ni heure.
//  - droits : OpenAgenda publie ces textes sous Licence Ouverte 2.0, à condition de nommer l'agenda qui les publie et leur date de mise à jour
//    (developers.openagenda.com/licence). La mention est écrite sous le texte ; sans nom d'agenda, ou avec une autre licence, rien n'est repris.
// Pour annuler : retirer la ligne « textes-organisateur.js » de split-data.js.
"use strict";
const { cleanDescription, decoller } = require("./tidy-text.js");
const { sansTexte } = require("./textes-repris.js");
const MAX = 300, MIN = 60;
const ENTITES = { eacute: "é", egrave: "è", ecirc: "ê", agrave: "à", acirc: "â", ccedil: "ç", ocirc: "ô", icirc: "î", iuml: "ï", ugrave: "ù", ucirc: "û", oelig: "œ", laquo: "«", raquo: "»", hellip: "…", ndash: "–", mdash: "—", euro: "€", deg: "°", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", bull: "•", middot: "·" };
const BALISES = /\[\/?(color|b|i|u|url|size|font|img)\b/i; // texte mal exporté : pas repris
const plie = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const LICENCES = { "etalab-2.0": "Licence Ouverte 2.0", "cc-by-4.0": "CC BY 4.0" };
// ce qu'OpenAgenda dit des droits : la fiche de l'API porte « rights » ; le jeu ouvert est en entier sous Licence Ouverte
const droitsApi = (ev) => { const r = ev.rights || {}, l = LICENCES[String((r.license || {}).id || "").toLowerCase()]; return l ? { nom: (r.licensor || {}).name, maj: ev.updatedAt, licence: l } : null; };
const droitsOuverts = (r) => ({ nom: r.originagenda_title, maj: r.updatedat, licence: "Licence Ouverte" });
function mention(d) {
  const nom = String((d && d.nom) || "").replace(/\s+/g, " ").trim(), j = /^(20\d\d)-(\d\d)-(\d\d)/.exec(String((d && d.maj) || ""));
  return nom && j && d.licence ? "Texte : " + nom + ", sur OpenAgenda, mis à jour le " + j[3] + "/" + j[2] + "/" + j[1] + " (" + d.licence + ")." : "";
}

function extrait(html) {
  let t = String(html || "").replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, " ").replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, "\n").replace(/<li\b[^>]*>/gi, "• ");
  t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/&([a-z]+);/gi, (m, n) => ENTITES[n.toLowerCase()] && n === n.toLowerCase() ? ENTITES[n] : m)
    .replace(/-+&gt;|&rarr;/g, "→").replace(/&#(\d+);/g, (m, n) => (+n === 60 || +n === 62 || +n > 0xffff ? m : String.fromCharCode(+n))).replace(/^\s*#{1,6}\s+/gm, "").replace(/\*{1,3}|_{2,3}|\\(?=[-.*_#!])/g, "").replace(/[\u200b\u200e\u200f\ufeff]/g, "");
  t = t.split(/\n+/).map((l) => decoller(cleanDescription(l)).replace(/\s*\n\s*/g, "\n").trim()).filter((l) => l && !/^https?:\/\/\S+$/.test(l)).join("\n").replace(/^[\s.,;:!?)\-–—]+/, "");
  if (/^[a-zà-ÿ]/.test(t)) t = t.replace(/^[^\n.!?]{1,80}[.!?]\s+(?=[A-ZÀ-Þ«])/, ""); // reste d'une phrase coupée par la source
  if (t.length < MIN || BALISES.test(t)) return "";
  if (t.length <= MAX) return t;
  const c = t.slice(0, MAX), p = Math.max(...[". ", "! ", "? ", ".\n", "!\n", "?\n"].map((x) => c.lastIndexOf(x)));
  if (p >= MAX * 0.4) return c.slice(0, p + 1);
  return c.slice(0, c.search(/\s\S*$/)).replace(/[\s,;:(«•–—-]+$/, "") + " …";
}

// le texte cite des dates, dont aucune n'est celle de la fiche (une autre séance, une autre année) : pas montré
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
function autreDate(e, t) {
  const p = plie(t.replace(/(\d)\s*er\b/g, "$1")), a = String(e.date), z = String(e.dateFin || e.dateEnd || e.date); let cite = 0;
  for (const m of p.matchAll(new RegExp("\\b(\\d{1,2}) (" + MOIS.join("|") + ")(?: (20\\d\\d))?", "g"))) {
    cite++; const md = String(MOIS.indexOf(m[2]) + 1).padStart(2, "0") + "-" + m[1].padStart(2, "0");
    for (const y of m[3] ? [m[3]] : new Set([a.slice(0, 4), z.slice(0, 4)])) if (y + "-" + md >= a && y + "-" + md <= z) return false;
  }
  for (const m of t.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/g)) { cite++; const d = m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0"); if (d >= a && d <= z) return false; }
  return cite > 0;
}
const MARCHE = /\b(marche|brocante|vide grenier|braderie|puces)s?\b/; // jours-marche.js lit les jours de ces fiches dans leur texte : on n'y ajoute rien

function appliquer(items) {
  let n = 0;
  for (const e of items) {
    const c = e.texteComplet; if (c === undefined) continue; delete e.texteComplet;
    const t = c && c.t; if (!t || !c.mention || e.isPlace || !sansTexte(e) || MARCHE.test(plie(e.title)) || autreDate(e, t)) continue;
    const d = String(e.description || "").trim(), a = plie(d);
    if (a === "exposition" && e.category === "Divers") { e.category = "Expo"; e.scene = "expo"; } // autres-sorties.js le lisait dans ce résumé d'un seul mot
    // un résumé court mais vrai reste en tête, sauf s'il redit le titre ou le début du texte
    e.description = !a || /^(source|sortie pres de chez|brocante vide grenier)/.test(a) || plie(e.title).includes(a) || plie(t).includes(a) ? t : d + "\n\n" + t;
    e.texteMention = c.mention; // écrite par mentions(), une fois la rubrique choisie : « Fnac Spectacles » ne dit pas que c'est un spectacle
    n++;
  }
  return n;
}
function mentions(items) {
  let n = 0;
  for (const e of items) if (e.texteMention) { e.description += "\n\n" + e.texteMention; delete e.texteMention; n++; }
  return n;
}
module.exports = { extrait, appliquer, mentions, autreDate, mention, droitsApi, droitsOuverts };
