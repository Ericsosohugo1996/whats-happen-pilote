// dates-du-texte.js — trois précisions que l'organisateur écrit dans son texte et que la fiche ne disait pas (30 déc. 2026). Appelé par split-data.js.
// 1) fermetures() : « fermé le 1er janvier », « fermé du 21 décembre au 3 janvier » : la sortie n'est plus annoncée ces jours-là (la période est coupée en deux).
// 2) reservations() : « réservation avant le 20 décembre », quand cette date est passée : une phrase en tête du texte invite à appeler. Rien n'est caché.
// 3) perimees() : « jusqu'au 29 juin 2025 » sur un spectacle encore à l'affiche : ces mots sont retirés du texte.
// Rien n'est deviné : sans date écrite en toutes lettres, on ne touche à rien. Pour annuler : retirer les lignes « dates-du-texte.js » de split-data.js.
"use strict";
const REC = require("./recurrence.js");
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"], M = "(" + MOIS.join("|") + ")";
const VRAI = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const net = (s) => String(s || "").replace(/<[^>]*>/g, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").toLowerCase().replace(/\s+/g, " ");
const p2 = (n) => String(n).padStart(2, "0");
// année non écrite : la date la plus proche du jour de référence
function iso(j, mois, an, ref) {
  const m = MOIS.indexOf(mois) + 1, y = +ref.slice(0, 4); if (an) return an + "-" + p2(m) + "-" + p2(j);
  return [y - 1, y, y + 1].map((a) => a + "-" + p2(m) + "-" + p2(j)).sort((a, b) => Math.abs(Date.parse(a) - Date.parse(ref)) - Math.abs(Date.parse(b) - Date.parse(ref)))[0];
}
const PERIODE = new RegExp("\\bferme(?:e|s|es|ture)?[^.!?;\\d]{0,30}\\bdu (?:[a-z]+ )?(\\d{1,2})(?:er)?(?: " + M + ")?(?: (20\\d\\d))? (?:au|jusqu'au) (?:[a-z]+ )?(\\d{1,2})(?:er)? " + M + "(?: (20\\d\\d))?(?: inclus)?(?! ?(?:a|de|des|:) ?\\d)", "g");
const SEGMENT = /\b(?:ferm(?:e|ee|es|ees|eture)|sauf|excepte(?:e|s|es)?)\b([^.!?;(]{0,70})/g;
const FETE = /\b(?:1(?:er)? janvier|25 decembre|1(?:er)? mai)\b(?! ?(?:(?:a|de|des|entre) \d|au |apres|matin|soirs?\b))/g;
function joursFermes(texte, ref) {
  const t = net(texte), out = []; if ((t.match(/ > /g) || []).length > 2) return out;   // liste de plusieurs lieux ou activités : on ne sait pas lequel est fermé
  for (const m of t.matchAll(PERIODE)) { const b = iso(m[4], m[5], m[6], ref); let a = iso(m[1], m[2] || m[5], m[3], b); if (a > b) a = (+a.slice(0, 4) - 1) + a.slice(4); if (Date.parse(b) - Date.parse(a) < 60 * 864e5) out.push([a, b]); }
  for (const s of t.matchAll(SEGMENT)) for (const f of (s[1] + t.slice(s.index + s[0].length, s.index + s[0].length + 12)).matchAll(FETE)) for (const y of [+ref.slice(0, 4), +ref.slice(0, 4) + 1]) { const d = y + (/janvier/.test(f[0]) ? "-01-01" : /mai/.test(f[0]) ? "-05-01" : "-12-25"); out.push([d, d]); }
  return out.filter((x) => x[1] >= ref);   // une fermeture passée ne change plus rien
}
function fermetures(items, auj, texteDe) {
  let n = 0;
  for (const e of items) {
    if (e.isPlace || !(e.dateFin || e.dateEnd || e.periodes)) continue;
    const r = REC.ranges(e); if (!r || r.length === 1 && r[0][0] === r[0][1]) continue;
    let p = r.map((x) => x.slice());
    for (const [a, b] of joursFermes(texteDe(e), auj)) p = p.flatMap(([x, y]) => (b < x || a > y ? [[x, y]] : [[x, REC.addDays(a, -1)], [REC.addDays(b, 1), y]].filter((z) => z[0] <= z[1])));
    if (!p.length || JSON.stringify(p) === JSON.stringify(r)) continue;   // tout serait fermé : c'est peut-être mal lu, on ne touche à rien
    if (!p.some((x) => x[1] >= auj)) continue;
    e.periodes = p; e.dateDebut = p[0][0]; e.dateFin = e.dateEnd = p[p.length - 1][1];
    const d = REC.nextOpening(e, auj); if (d) e.date = d; n++;
  }
  return n;
}
const LIMITE = new RegExp("\\b(?:reserv|inscri)[a-z]*[^.!?;€]{0,60}?(?:jusqu'au|avant le|au plus tard le|date limite :?(?: le)?) (?:(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) )?(\\d{1,2})(?:er)? " + M + "(?: (20\\d\\d))?");
function reservations(items, auj, texteDe) {
  let n = 0;
  for (const e of items) {
    if (e.isPlace || (e.dateFin && e.dateFin !== e.date) || (e.periodes || []).length > 1 || /\bcomplet\b/i.test(e.title) || !e.date) continue;
    const t = net(texteDe(e)), m = LIMITE.exec(t); if (!m || /^(?:inscriptions? closes?|toutes les places)/.test(t) || /(?:tarif|prevente|€)[^.!?]{0,40}$/.test(t.slice(0, m.index))) continue;
    const d = iso(m[1], m[2], m[3], e.date); if (!(d < auj && d < e.date) || Date.parse(e.date) - Date.parse(d) > 60 * 864e5) continue;
    e.description = "L'organisateur demandait de réserver " + (/avant/.test(m[0]) ? "avant le " : "au plus tard le ") + (+m[1] === 1 ? "1er" : +m[1]) + " " + VRAI[MOIS.indexOf(m[2])] + " : appelle avant de te déplacer.\n\n" + String(e.description || ""); n++;
  }
  return n;
}
const PERIMEE = /(^|[ ,])jusqu['’]au (\d{1,2})(?:er)? ([a-zéûA-Z]+) (20\d\d)( ?,)?/g;
function perimees(items, auj) {
  let n = 0;
  for (const e of items) {
    if (e.isPlace || !e.dateFin || !e.description || /r[ée]serv|inscri|billet|candidat|consult|ferm/i.test(e.description.slice(0, 400))) continue;
    const s = e.description.replace(PERIMEE, (tout, av, j, mo, an) => { const m = MOIS.indexOf(net(mo)); return m >= 0 && an + "-" + p2(m + 1) + "-" + p2(j) < REC.addDays(auj, -90) ? av : tout; });
    if (s !== e.description) { e.description = s.replace(/ +([.,])/g, "$1").trim().replace(/^[a-zà-ÿ]/, (c) => c.toUpperCase()); n++; }
  }
  return n;
}
// « Date : vendredi 11 septembre 2026 à 20h15 » resté dans le texte d'un spectacle vendu pour un autre jour : cette ligne est retirée, la date de la fiche est celle du billet
const LIGNE_DATE = /(^|\n)[ \t]*dates? ?: ?(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)? ?(\d{1,2})(?:er)? ([a-zéûà]+) (20\d\d)(?: ?(?:à|-|,)? ?\d{1,2} ?h ?\d{0,2})?[ \t]*(?=\n|$)/gi;
function lignesPassees(items, auj) {
  let n = 0;
  for (const e of items) {
    if (e.isPlace || !e.description || !e.date || e.date < auj) continue;
    const s = e.description.replace(LIGNE_DATE, (tout, av, j, mo, an) => { const m = MOIS.indexOf(net(mo)); return m >= 0 && an + "-" + p2(m + 1) + "-" + p2(j) < auj ? "" : tout; });
    if (s !== e.description) { e.description = s.trim(); n++; }
  }
  return n;
}
module.exports = { lignesPassees, joursFermes, fermetures, reservations, perimees };
