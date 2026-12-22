// Mode « essai » des robots (case « Essai » du lancement manuel) : compare les données avant / après, sans rien publier.
// Le résultat est écrit dans les annotations de l'exécution GitHub (onglet Actions).
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), zlib = require("zlib"), { execSync } = require("child_process");
const REC = require("./recurrence.js"), { joursDe } = require("./representations.js"), { voisins } = require("./openagenda-en-cours.js");
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const nom = (e) => fold(e.title).replace(/[^a-z0-9]+/g, "");
const lire = (d) => Object.fromEntries(fs.readdirSync(d).filter((f) => f.endsWith(".json") && !f.endsWith(".soon.json")).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(d, f), "utf8"))]));
const notice = (titre, l) => console.log("::notice title=" + titre + "::" + l.join("\n").slice(0, 3900).replace(/%/g, "%25").replace(/\r/g, "").replace(/\n/g, "%0A"));
const heures = (e) => new Set([e.time || ""].concat([...String(e.description || "").matchAll(/(\d{1,2}) h(?: (\d\d))?/g)].map((m) => m[1].padStart(2, "0") + ":" + (m[2] || "00"))));

function comparer(avant, apres, auj) {
  const out = [], tA = Object.values(avant).flat(), tB = Object.values(apres).flat(), J = Array.from({ length: 60 }, (_, i) => REC.addDays(auj, i));
  const parJour = (l, f) => J.map((j) => l.filter((e) => (!f || f(e)) && REC.isOpenOn(e, j)).length);
  out.push("fiches : " + tA.length + " -> " + tB.length + " ; Paris " + (avant.paris || []).length + " -> " + (apres.paris || []).length);
  for (const [n, a, b] of [["France", tA, tB], ["Paris", avant.paris || [], apres.paris || []]]) for (const [k, f] of [["toutes", null], ["spectacles", (e) => e.category === "Spectacles"]]) {
    out.push(n + " " + k + " par jour, avant : " + parJour(a, f).join(" ")); out.push(n + " " + k + " par jour, après : " + parJour(b, f).join(" "));
  }
  const cherche = voisins(fold, tB, () => null), perdues = [], parId = new Map();
  for (const e of tB) for (const id of [e.id].concat(e.anciensIds || [])) { if (!parId.has(id)) parId.set(id, []); parId.get(id).push(e); }
  for (const e of tA) for (const d of joursDe(e, 60).filter((x) => x > auj && x <= J[59])) if (!(parId.get(e.id) || []).some((x) => REC.isOpenOn(x, d)) && !cherche({ title: e.title, lat: +e.lat, lng: +e.lng, place: e.place || "" }).some((x) => REC.isOpenOn(x, d))) { perdues.push(e.id + " " + e.title + " (" + e.city + ") " + d); break; }
  out.push("sorties à venir introuvables après (demain et plus tard) : " + perdues.length); out.push(...perdues.slice(0, 40));
  const doubles = (l) => { const cles = new Map(), o = []; for (const e of l) for (const d of joursDe(e, 30)) { const k = d + "|" + nom(e) + "|" + (+e.lat).toFixed(2) + "|" + (+e.lng).toFixed(2), x = cles.get(k); if (x && x !== e && (!x.time || !e.time || x.time === e.time)) { o.push(x.id + " = " + e.id + " " + e.title + " " + d); break; } cles.set(k, e); } return o; };
  const dB = doubles(tB); out.push("mêmes titre, lieu, jour et heure en double, avant : " + doubles(tA).length + ", après : " + dB.length); out.push(...dB.slice(0, 20));
  return out;
}
module.exports = { comparer };
if (require.main === module) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "avant-")); execSync("git archive HEAD data/events ticketmaster-events.json | tar -x -C " + d);
  const avant = lire(path.join(d, "data", "events")), apres = lire(path.join("data", "events"));
  const auj = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  notice("Avant / après", comparer(avant, apres, auj));
  const poids = (r, f) => { try { const b = fs.readFileSync(path.join(r, "data", "events", f)); return (b.length / 1e6).toFixed(2) + " Mo (" + (zlib.gzipSync(b).length / 1e6).toFixed(2) + " compressé)"; } catch (e) { return "-"; } };
  notice("Poids", ["paris.json", "paris.soon.json", "lyon.json", "bordeaux.json"].map((f) => f + " : " + poids(d, f) + " -> " + poids(".", f)));
  // chaque séance Ticketmaster connue avant doit exister après, le même jour à la même heure
  const lA = JSON.parse(fs.readFileSync(path.join(d, "ticketmaster-events.json"), "utf8")), lB = JSON.parse(fs.readFileSync("ticketmaster-events.json", "utf8")), idx = new Map();
  for (const e of lB) for (const j of joursDe(e)) for (const h of heures(e)) idx.set(nom(e) + "|" + j + "|" + h, 1);
  const abs = lA.filter((e) => e.date > auj && !/^tms-/.test(e.id) && !idx.has(nom(e) + "|" + e.date + "|" + (e.time || "")));
  notice("Séances Ticketmaster", ["connues avant : " + lA.length + " ; absentes après : " + abs.length].concat(abs.slice(0, 40).map((e) => e.id + " " + e.title + " " + e.date + " " + e.time)));
  const g = lB.filter((e) => /^tms-/.test(e.id)); notice("Exemples de spectacles réunis (" + g.length + ")", g.filter((_, i) => i % Math.ceil(g.length / 60) === 0).map((e) => e.title.slice(0, 50) + " | " + e.city + " | " + e.place.slice(0, 40) + " | " + REC.label(e, auj) + " | " + e.time + " | " + joursDe(e).length + " jours | " + e.description.slice(0, 50)));
  for (const f of ["ticketmaster-report.txt", "openagenda-events-report.txt"]) { const t = fs.readFileSync(f, "utf8").split("\n").filter((x) => /Appels|coupées|réunis|Résultat|couvertes|Sorties |jours|Erreur/.test(x)).slice(-14).map((x) => x.slice(0, 600)); notice(f, t); }
}
