// annulees.js — une sortie dite annulée par une source ne reste pas annoncée par une autre (30 déc. 2026). Appelé par split-data.js, juste avant le retrait des annulées.
// Constat : Clément Viktorovitch (Pau, 13 janvier) et Rounhaa (Strasbourg, 9 janvier), « ANNULÉ » chez une source, restaient en ligne par OpenAgenda.
// Même jour, même lieu (1 km), même titre (ou l'un commence par l'autre) et même heure à une demi-heure près. Une autre séance du même jour reste.
// À l'inverse, « Annulé et reporté au 6 février » sur la fiche du 6 février : c'est la nouvelle date, la sortie reste et le titre est remis au propre.
// Pour annuler : retirer la ligne « annulees.js » de split-data.js.
"use strict";
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const nu = (s) => plat(s).replace(/\b(annulee?s?|annulation|cancell?ed|spectacle annule|concert annule)\b/g, " ").replace(/\s+/g, " ").trim();
const minutes = (e) => { const m = /^(\d\d):(\d\d)/.exec(String(e.time || "")); return m ? +m[1] * 60 + +m[2] : null; };
const REPORT = /\s*[-–—(:,]*\s*annul[ée]e?s?\s+(?:et|puis)\s+report[ée]e?s?\s+au\s+(\d{1,2})(?:er)?\s+([a-zéèûô]+)(?:\s+20\d\d)?\s*[!).]*\s*$/i;
function reportees(items) {
  let n = 0;
  for (const e of items) { const m = REPORT.exec(e.title || ""); if (!m) continue; const mo = MOIS.indexOf(plat(m[2])) + 1; if (mo && String(e.date).slice(5, 10) === String(mo).padStart(2, "0") + "-" + m[1].padStart(2, "0")) { e.title = e.title.replace(REPORT, ""); n++; } }
  return n;
}
function autresCopies(items, estAnnulee) {
  const annulees = items.filter((e) => estAnnulee(e) && (!e.dateFin || e.dateFin === e.date) && nu(e.title).length >= 7), retirer = new Set();
  if (annulees.length) for (const e of items) for (const a of annulees) {
    if (e === a || e.isPlace || e.date !== a.date || e.dateFin && e.dateFin !== e.date || !(Math.abs(e.lat - a.lat) < 0.01 && Math.abs(e.lng - a.lng) < 0.014) || estAnnulee(e)) continue;
    const t = nu(a.title), u = plat(e.title), h = minutes(e), g = minutes(a);
    if ((u === t || t.length >= 10 && u.startsWith(t + " ") || u.length >= 10 && t.startsWith(u + " ")) && (h === null || g === null || Math.abs(h - g) <= 30)) retirer.add(e);
  }
  return { items: retirer.size ? items.filter((e) => !retirer.has(e)) : items, retirees: [...retirer].map((e) => e.city + " " + e.date + " " + e.title) };
}
module.exports = { reportees, autresCopies };
