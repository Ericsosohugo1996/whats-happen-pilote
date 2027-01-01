// communes-adresse.js — la sortie est placée dans une autre ville que celle de son adresse (1er janv. 2027).
// Exemples : douze concerts de l'Espace Mayenne (Laval) affichés à Paris, Julien Clerc à Voiron affiché à Guéret, à 266 km.
// Cause : l'agenda d'origine a donné un point faux (souvent le même point du 16e arrondissement de Paris, ou un homonyme).
// Règle : le code postal et le nom écrits dans l'adresse désignent une seule commune de France (communes-recherche.json), et le point donné
// en est à plus de 25 km. La sortie rejoint alors cette commune (à son centre, ou à l'adresse exacte si elle est dans ADRESSES)
// et la ville Whazup la plus proche. Une adresse sans code postal, ou un nom inconnu : on ne touche à rien.
// Pour annuler : retirer la ligne « communes-adresse.js » de split-data.js.
"use strict";
const ECART_KM = 25, LOIN_KM = 30;
// adresses lues le 1er janv. 2027 avec le service officiel de géocodage (Géoplateforme, IGN) : code postal, rue, position
const ADRESSES = [["53000", "rue josephine baker", 48.081953, -0.791787], ["69002", "1 rue du president carnot", 45.76306, 4.837897], ["21000", "10 rue devosge", 47.324704, 5.034748], ["33100", "68 quai deschamps", 44.834919, -0.552062],
  ["62100", "place albert 1er", 50.947127, 1.853393], ["38500", "place des arcades", 45.364963, 5.590295], ["76700", "rue frederic chopin", 49.510074, 0.20064], ["62520", "place de l hermitage", 50.519714, 1.594217]];
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").replace(/\bst\b/g, "saint").replace(/\bste\b/g, "sainte").trim();
const dep = (cp) => /^97/.test(cp) ? cp.slice(0, 3) : cp.slice(0, 2);
const depCorse = (d) => d === "2A" || d === "2B" ? "20" : d;
function index(communes) {
  const m = new Map();
  for (const c of communes) { const k = depCorse(c[1]) + "|" + plat(c[0]); m.set(k, m.has(k) ? null : c); }   // deux communes du même nom dans le département : on ne choisit pas
  return m;
}
function commune(place, idx) {
  const t = String(place || "").replace(/\s+/g, " "), vus = new Map();
  for (const m of t.matchAll(/(?<![\d])(\d{5})(?![\d])[\s,–-]*([^,(\d]{2,50})/g)) {
    // « 38500 Voiron France », « 42000 Saint Etienne Cedex 1 » : le nom entier d'abord, puis sans ses derniers mots
    const mots = plat(m[2].replace(/\bcedex\b.*$/i, "").replace(/\bfrance\b.*$/i, "")).split(" ");
    for (let i = mots.length; i >= 1; i--) { const c = idx.get(dep(m[1]) + "|" + mots.slice(0, i).join(" ")); if (c) { vus.set(c[0] + c[1], c); break; } if (c === null) return null; }
  }
  return vus.size === 1 ? [...vus.values()][0] : null;   // deux communes citées : on ne choisit pas
}
function corriger(items, communes, centres, km) {
  const idx = index(communes), n = { corrigees: 0, autreVille: 0 };
  for (const e of items) {
    if (e.isPlace || !e.lat) continue;
    const c = commune(e.place, idx); if (!c || !(km(+e.lat, +e.lng, c[2], c[3]) > ECART_KM)) continue;
    const t = plat(e.place), a = ADRESSES.find((x) => t.includes(x[0]) && t.includes(x[1]));
    e.lat = a ? a[2] : c[2]; e.lng = a ? a[3] : c[3]; n.corrigees++;
    let ville = null, m = Infinity; for (const v in centres) { const x = km(e.lat, e.lng, centres[v][0], centres[v][1]); if (x < m) { m = x; ville = v; } }
    if (ville && ville !== e.city) { e.city = ville; n.autreVille++; }
    if (m > LOIN_KM) e.loin = true; else delete e.loin;
  }
  return n;
}
module.exports = { commune, index, corriger };
