// Heure du lieu pour l'outre-mer. Les robots Shotgun et OpenAgenda écrivent l'heure de Paris : une soirée du
// 31 décembre à 22 h en Martinique devenait « 1er janvier, 3 h ». Utilisé par split-data.js et openagenda-en-cours.js.
"use strict";
const VILLES = { fortdefrance: "America/Martinique", basseterre: "America/Guadeloupe", cayenne: "America/Cayenne", stdenisreunion: "Indian/Reunion", mamoudzou: "Indian/Mayotte" };
const FORMATS = {};
function parts(date, tz) {
  const d = date instanceof Date ? date : new Date(date); if (isNaN(d)) return null;
  const f = FORMATS[tz] || (FORMATS[tz] = new Intl.DateTimeFormat("sv-SE", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }));
  const p = f.format(d); return { date: p.slice(0, 10), time: p.slice(11, 16) };
}
const fuseauVille = (ville) => VILLES[ville] || null;
// « 2027-01-01 », « 03:00 » à Paris -> l'instant exact
function instantParis(date, time) {
  const naif = Date.parse(date + "T" + time + ":00Z"); if (isNaN(naif)) return null;
  for (const h of [1, 2]) { const d = new Date(naif - h * 3600000), p = parts(d, "Europe/Paris"); if (p.date === date && p.time === time) return d; }
  return null;
}
function parisVersLocal(date, time, tz) { const d = instantParis(date, time); return d ? parts(d, tz) : null; }
module.exports = { fuseauVille, parts, parisVersLocal };
