// jours-texte.js — jours et horaires écrits noir sur blanc dans le texte (« ouvert le mercredi et le samedi, de 14h à 17h »),
// mais absents de la fiche : sans cela, une sortie du samedi était annoncée tous les jours. Appelé par split-data.js (déc. 2026).
// Règle : rien n'est deviné. TOUS les jours du texte doivent être ceux des phrases « jours + heures » bien lues ; l'heure n'est reprise que si elle est seule.
// Un jour en plus, « sauf », « pendant les vacances », un horaire par période… : on ne touche à rien.
// Seulement pour une sortie de plusieurs jours, sans jours connus (ou avec les mêmes jours). Une heure déjà connue n'est jamais changée.
// Les marchés gardent en plus leur propre règle, à l'affichage (jours-marche.js).
// Pour annuler : retirer la ligne « jours-texte.js » de split-data.js.
"use strict";
const NOMS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const J = "(?:" + NOMS.join("|") + ")s?", H = "(?:[01]?\\d|2[0-4]) ?(?:h|:|heures?) ?(?:[0-5]\\d)?(?!\\d)";
const LIEN = " ?(?:,|&|/|\\bet\\b(?: aussi)?) ?(?:(?:le|les|tous les) )?";
const LISTE = "(?:tous les jours|7 ?j(?:ours)? ?(?:/|sur) ?7|du " + J + " au " + J + "(?: inclus)?(?:" + LIEN + J + ")*|(?:(?:le|les|tous les|chaque) )?" + J + "(?:" + LIEN + J + ")*)";
const PLAGE = "(?:(?:de |entre )?" + H + " ?(?:a|-|et|/) ?" + H + ")";
const PHRASE = new RegExp("\\b(" + LISTE + ") ?[:,(-]? ?((?:" + PLAGE + ")(?: ?(?:,|/|&|\\bet\\b|\\bpuis\\b) ?(?:" + PLAGE + "))*)", "g");
// « hors vacances », « fermé les jours fériés » n'empêchent pas de lire les jours ; « pendant les vacances » annonce d'autres horaires
const NON = /sauf|(?:par|du|chaque|de chaque) mois|mensuel|excepte|relache|un (?:samedi|dimanche|mercredi)|sur deux|semaines? (?:paires?|impaires?)|premiers?|derniers?|\b(?:1ers?|2e|3e|4e|2eme|3eme) (?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)|annul|report|(?:pendant|durant|en periode de|periode|petites|grandes)[^.]{0,20}vacances|vacances[^.]{0,25}:|selon|\bou\b ?(?:de |a )?\d{1,2} ?h/;
// l'atelier ou la visite d'une exposition, la billetterie, le téléphone : pas les jours de la sortie elle-même (sauf si le titre le dit aussi)
const ANNEXE = /visites?|temps ?-? ?forts?|nouveautes?|ateliers?|animations?|conferences?|concerts?|projections?|nocturnes?|dedicaces?|permanences?|billetterie|boutique|restaurant|secretariat|standard|reserv\w*|renseign\w*|inscri\w*|telephon\w*|\btel\b/g;
// jours sans heure de fin : « tous les dimanches, dès 7h30 »
const CHAQUE = new RegExp("\\b(?:tous les|toutes les|chaque|ouvert[es]* (?:du|le|les)|visible (?:du|le|les)|uniquement (?:le|les)) ?(?=" + J + ")(" + J + "(?: au " + J + ")?(?:" + LIEN + J + ")*)", "g");
const MOMENT = /\bmatin(?:ee)?s?\b|apres-midi|\bsoirs?\b|\bmidi\b|minuit/;   // n'empêche pas de lire les jours, seulement l'heure
const DATE = /\b\d{1,2}(?:er)? ?(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b|\b\d{1,2}\/\d{1,2}\b/;
const net = (s) => String(s || "").replace(/<[^>]*>/g, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").replace(/[–—]/g, "-").toLowerCase().replace(/\s+/g, " ").trim();
const heure = (s) => { const m = /(\d{1,2}) ?(?:h|:|heures?) ?(\d\d)?/.exec(s); return String(+m[1]).padStart(2, "0") + ":" + (m[2] || "00"); };
const num = (s) => NOMS.indexOf(s.replace(/s$/, ""));
function joursDe(t) {
  if (/tous les jours|7 ?j/.test(t)) return [0, 1, 2, 3, 4, 5, 6];
  const out = new Set(); let reste = t;
  const m = new RegExp("du (" + J + ") au (" + J + ")").exec(t);
  if (m) { for (let d = num(m[1]), i = 0; i < 7; i++, d = (d + 1) % 7) { out.add(d); if (d === num(m[2])) break; } reste = t.replace(m[0], " "); }
  for (const x of reste.match(new RegExp(J, "g")) || []) out.add(num(x));
  return [...out].sort();
}
// { jours: [3, 6], horaires: { debut, fin } ou null si les heures changent selon le jour ou s'il y a une pause } ; null au moindre doute
function lire(texte, titre) {
  let t = net(texte); const sujet = net(titre);
  // phrases sans rapport avec les horaires d'ouverture : durée, inauguration, téléphone
  t = t.replace(/[^.;!]*\b(?:vernissage|inaugur\w+|duree)\b[^.;!]*/g, " ").replace(/\b0\d(?:[ .]?\d\d){4}\b/g, " ").replace(/\s+/g, " ");
  const annexe = (v) => (t.slice(Math.max(0, v.index - 60), v.index).match(ANNEXE) || []).some((m) => !sujet.includes(m.slice(0, 5)));
  const vues = [...t.matchAll(PHRASE)]; if (!vues.length) return chaque(t, annexe);
  if (vues.some(annexe)) return null;
  // un jour suivi d'une date (« du mercredi 25 novembre 2026 au… ») dit la période, pas les jours d'ouverture ; avec une heure, c'est une séance à part : on renonce
  const reste = t.replace(PHRASE, " # ").replace(new RegExp("\\b" + J + " (?=\\d{1,2}(?:er)? ?[a-z])", "g"), " ");
  if (/tous les jours/.test(reste) || NON.test(t) || new RegExp(DATE.source + "[^#.;]{0,12}\\b" + H).test(reste)) return null;
  const autres = joursDe(reste), seules = !new RegExp("\\b" + H).test(reste) && !MOMENT.test(reste);   // « rejoignez-nous chaque lundi et jeudi » : doit redire les mêmes jours
  if (vues.some((v) => DATE.test(t.slice(Math.max(0, v.index - 40), v.index)))) return null;   // « du 24 août au 19 septembre : le mardi… » : un horaire par période
  const jours = new Set(), plages = new Set(), parJour = {};
  for (const v of vues) {
    const p = v[2].match(new RegExp(PLAGE, "g")).map((x) => x.match(new RegExp(H, "g")).map(heure));
    if (p.some((x) => x.length !== 2 || x[0] >= x[1] || x[0] < "06:00")) return null;
    const cle = p.map((x) => x.join("-")).join("+"); plages.add(cle);
    for (const d of joursDe(v[1])) { if (parJour[d] && parJour[d] !== cle) return null; parJour[d] = cle; jours.add(d); }   // deux groupes le même jour : on ne sait pas lequel
  }
  if (autres.some((d) => !jours.has(d))) return null;
  const une = seules && plages.size === 1 && !/\+/.test([...plages][0]) ? [...plages][0].split("-") : null;
  return { jours: [...jours].sort(), horaires: une ? { debut: une[0], fin: une[1] } : null };
}
// aucune plage horaire : « tous les dimanches, dès 7h30 ». L'heure n'est reprise que si elle est la seule du texte et suit de près.
function chaque(t, annexe) {
  const vues = [...t.matchAll(CHAQUE)]; if (vues.length !== 1 || annexe(vues[0]) || /\b(?:je|j'|depuis|raconte|histoire)\b[^.]{0,60}$/.test(t.slice(0, vues[0].index)) || /^[^.]{0,30}\bdepuis\b/.test(t.slice(vues[0].index + vues[0][0].length)) || NON.test(t) || DATE.test(t)) return null;
  const v = vues[0], jours = joursDe((/ (?:du) /.test(v[0]) ? "du " : "") + v[1]), reste = t.slice(0, v.index) + " # " + t.slice(v.index + v[0].length);
  if (joursDe(reste).some((d) => !jours.includes(d)) || /tous les jours/.test(reste)) return null;
  const n = (t.match(new RegExp("\\b" + H, "g")) || []).length, m = new RegExp("^[ ,:-]{0,3}(?:a|des|a partir de) (" + H + ")").exec(t.slice(v.index + v[0].length));
  if (n && !(n === 1 && m)) return { jours, horaires: null };
  return { jours, horaires: m && !MOMENT.test(reste) && heure(m[1]) >= "06:00" ? { debut: heure(m[1]) } : null };
}
// cours, atelier, séances sur plusieurs mois : « Cours hebdomadaires le mardi », « Le mercredi et jeudi à 10h ». Les seuls jours nommés dans le texte
// sont ceux des séances, tous groupes confondus : la fiche n'est plus annoncée les autres jours. L'heure n'est jamais déduite ici.
const REGULIER = /\b(?:cours|ateliers?|seances?|stages?|gym|yoga|pilates|danse therapie|sport familles)\b/;
function regulier(texte, titre) {
  if (!REGULIER.test(net(titre))) return null;
  const t = net(texte).replace(/\([^)]*\)/g, " ").replace(new RegExp("\\b(?:du |au |le |a partir du )?" + J + " (?=\\d{1,2}(?:er)? ?[a-z/])", "g"), " ");   // « lundi 7 septembre » est une date
  if (NON.test(t) || /tous les jours|7 ?j|bimensuel|quinzaine|ponctuel|du lundi au|\bou\b(?: le| les)? (?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)/.test(t)) return null;
  const vues = [...t.matchAll(new RegExp("\\b" + J + "\\b", "g"))]; if (!vues.length) return null;
  if (vues.some((v) => /(?:billetterie|boutique|restaurant|secretariat|standard|accueil|reserv\w*|renseign\w*|inscri\w*|telephon\w*|\btel\b|ferme\w*|avant|jusqu'au)[^.;!]{0,40}$/.test(t.slice(0, v.index)))) return null;
  const jours = joursDe(vues.map((v) => v[0]).join(" ") + (/week-?ends?/.test(t) ? " samedi dimanche" : "")); return jours.length < 6 ? { jours, horaires: null } : null;
}
// texte entier des fiches de Paris, rangé à part (data/textes/<ville>/NN.json) : la fiche n'en garde que le début
const longs = {};
function long(e) {
  if (!/^[\w-]+\/\w+$/.test(e.texte || "")) return e.description;
  if (!(e.texte in longs)) { try { longs[e.texte] = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "data", "textes", e.texte + ".json"), "utf8")); } catch (x) { longs[e.texte] = {}; } }
  return longs[e.texte][e.id] || e.description;
}
function completer(items) {
  const n = { jours: 0, heures: 0 };
  for (const e of items) {
    if (e.isPlace) continue;
    const a = e.dateDebut || e.date, b = e.dateFin || e.dateEnd; if (!b || Date.parse(b) - Date.parse(a) < 7 * 864e5) continue;
    if ((e.periodes || []).length > 1) continue;                      // des dates précises : elles priment
    const r = lire(long(e), e.title) || regulier(long(e), e.title); if (!r) continue;
    const deja = Array.isArray(e.jours) && e.jours.length ? [...new Set(e.jours)].sort().join() : "";
    if (deja && deja !== r.jours.join()) continue;                    // la fiche et le texte se contredisent
    if (!deja && r.jours.length < 7) { e.jours = r.jours; n.jours++; if (e.dateDebut) e.date = e.dateDebut; }   // l'étape des périodes cherche ensuite le prochain bon jour
    if (r.horaires && !(e.time && e.time !== "00:00") && !(e.horaires && e.horaires.debut)) { e.horaires = r.horaires; e.time = r.horaires.debut; n.heures++; }
  }
  return n;
}
module.exports = { lire, regulier, completer, long };
