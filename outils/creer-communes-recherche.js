// Crée communes-recherche.json : la liste des communes pour la recherche par nom (local-areas.js).
//   [nom officiel complet, département, lat, lng, population]   — trié par nom
// Sources :
//   · noms, départements, population, outre-mer : paquet officiel d'Etalab « @etalab/decoupage-administratif »
//     (Code officiel géographique de l'INSEE, la base de geo.api.gouv.fr), communes actuelles seulement ;
//   · coordonnées : Wikidata (code INSEE, propriété P374 → coordonnées P625). Quand Wikidata donne plusieurs
//     points pour un code, on garde celui le plus proche de communes.json (lu seulement, jamais modifié).
// Ne touche à aucun autre fichier. Lancement : node outils/creer-communes-recherche.js
//   (variables possibles : ETALAB=chemin/communes.json  WIKIDATA=chemin/wd.csv pour travailler sans réseau)
const fs = require("fs"), path = require("path"), os = require("os"), { execSync } = require("child_process");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "communes-"));
function etalab() {
  if (process.env.ETALAB) return JSON.parse(fs.readFileSync(process.env.ETALAB, "utf8"));
  execSync("npm pack -q @etalab/decoupage-administratif@6", { cwd: tmp, stdio: "ignore" });
  const tgz = fs.readdirSync(tmp).find((f) => f.endsWith(".tgz"));
  execSync("tar xzf " + tgz, { cwd: tmp });
  console.log("Etalab : version " + JSON.parse(fs.readFileSync(path.join(tmp, "package/package.json"))).version);
  return JSON.parse(fs.readFileSync(path.join(tmp, "package/data/communes.json"), "utf8"));
}
async function wikidata() {
  if (process.env.WIKIDATA) return fs.readFileSync(process.env.WIKIDATA, "utf8");
  const q = "SELECT ?insee ?coord WHERE { ?c wdt:P374 ?insee; p:P625 ?st. ?st ps:P625 ?coord; wikibase:rank ?r. FILTER(?r != wikibase:DeprecatedRank) }";
  const r = await fetch("https://query.wikidata.org/sparql?query=" + encodeURIComponent(q), { headers: { Accept: "text/csv", "User-Agent": "whazup-build/1.0 (communes)" } });
  if (!r.ok) throw new Error("Wikidata : " + r.status);
  return r.text();
}
const hav = (a, b, c, d) => { const R = 6371, t = (x) => x * Math.PI / 180, x = Math.sin(t(c - a) / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(t(d - b) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const fold = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[-'’]/g, " ").replace(/\s+/g, " ").trim();
const sansArticle = (s) => fold(s).replace(/^(le|la|les|l) /, "");

(async () => {
  // 984 (Terres australes) et 989 (Clipperton) : pas de communes habitées
  const com = etalab().filter((c) => c.type === "commune-actuelle" && !/^98[49]$/.test(c.departement));
  const pts = {};
  for (const line of (await wikidata()).split("\n").slice(1)) {
    const m = line.match(/^"?([0-9AB]{5})"?,"?Point\(([-\d.]+) ([-\d.]+)\)/); if (!m) continue;
    (pts[m[1]] = pts[m[1]] || []).push([+m[3], +m[2]]);
  }
  // communes.json (ancienne liste, sans articles) : seulement pour départager plusieurs points, ou en secours
  const old = {}; try { for (const c of JSON.parse(fs.readFileSync("communes.json", "utf8"))) (old[sansArticle(c[0]) + "|" + c[1]] = old[sansArticle(c[0]) + "|" + c[1]] || []).push([c[2], c[3]]); } catch (e) {}
  const out = [], manque = [], ecarts = [];
  for (const c of com) {
    const ref = (old[sansArticle(c.nom) + "|" + c.departement] || []);
    let p = pts[c.code] || [];
    if (p.length > 1 && ref.length === 1) p = p.slice().sort((a, b) => hav(a[0], a[1], ref[0][0], ref[0][1]) - hav(b[0], b[1], ref[0][0], ref[0][1]));
    let pt = p[0];
    if (pt && ref.length === 1) { const d = hav(pt[0], pt[1], ref[0][0], ref[0][1]); if (d > 15) ecarts.push(c.nom + " (" + c.departement + ") : " + Math.round(d) + " km"); }
    if (!pt && ref.length === 1) pt = ref[0];
    if (!pt) { manque.push(c.nom + " (" + c.departement + ")"); continue; }
    out.push([c.nom, c.departement, Math.round(pt[0] * 1000) / 1000, Math.round(pt[1] * 1000) / 1000, c.population || 0]);
  }
  out.sort((a, b) => a[0].localeCompare(b[0], "fr") || a[1].localeCompare(b[1]));
  fs.writeFileSync("communes-recherche.json", "[" + out.map((x) => JSON.stringify(x)).join(",\n") + "]\n");
  console.log("communes actuelles : " + com.length + " · écrites : " + out.length + " · sans coordonnées (non écrites) : " + manque.length);
  console.log("outre-mer : " + out.filter((x) => /^97/.test(x[1])).length + " · Corse : " + out.filter((x) => /^2[AB]$/.test(x[1])).length);
  if (manque.length) console.log("sans coordonnées : " + manque.slice(0, 30).join(", "));
  if (ecarts.length) console.log("écart > 15 km avec l'ancienne liste (" + ecarts.length + ") : " + ecarts.slice(0, 30).join(" · "));
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
