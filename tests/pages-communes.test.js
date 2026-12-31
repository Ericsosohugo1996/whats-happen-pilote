// Pages de communes loin de nos villes (Royan, Chamonix…) : data/events-loin/ sert aux communes seulement. Lancer : node tests/pages-communes.test.js
const assert = require("assert"), fs = require("fs"), s = fs.readFileSync(__dirname + "/../city-pages.js", "utf8"), P = require("../pages-stables.js");
assert.ok(/for \(const \{ e, src \} of \[\.\.\.all\.values\(\), \.\.\.lointaines\]\)/.test(s), "les communes lisent aussi les sorties lointaines");
assert.ok(!/hubs(Long|Loin)?\[key\][^\n]*lointaines/.test(s), "jamais dans la page d'une ville");
assert.ok(/const cta = E\.loin \? "\/" :/.test(s), "le bouton n'ouvre pas une ville à 60 km");
// page légère : les environs comptent aussi les sorties lointaines, au lieu de « rien »
const os = require("os"), path = require("path"), d = fs.mkdtempSync(path.join(os.tmpdir(), "com-"));
P.completer({ dossier: d, connus: { villes: { bergerac: ["Bergerac", "24"] }, sous: [] }, ents: [], communes: [["Bergerac", "24", 44.85, 0.48]], cities: { perigueux: "Périgueux" }, hubs: { perigueux: [] }, coords: { perigueux: [45.18, 0.72] }, propres: () => [],
  lointaines: [{ id: "x", title: "Concert à Eymet", date: "2026-12-28", lat: 44.8, lng: 0.45 }],
  outils: { shell: (o) => "<meta name=\"theme-color\"" + o.body, esc: String, km: (a, b, c, e) => Math.hypot(a - c, b - e) * 111, itemsHtml: (l) => l.map((e) => e.title).join(), nameKey: (x) => String(x).toLowerCase(), sortEv: (l) => l, today: "2026-12-27", SITE: "", DAYS: 14 } });
const h = fs.readFileSync(path.join(d, "bergerac", "index.html"), "utf8"); fs.rmSync(d, { recursive: true });
assert.ok(/Concert à Eymet/.test(h) && /noindex/.test(h));
console.log("pages-communes : tout est bon");
