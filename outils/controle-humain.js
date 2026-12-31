// Contrôle À L'ŒIL des photos trouvées par le robot (14 déc. 2026).
// Une photo trouvée par le robot (data/photos-verifiees/<ville>.json) ne s'affiche sur whazup.fr que si elle figure
// dans photos-controlees/<ville>.json ({ valide: { id du lieu: fichier } }). Ce petit outil prépare les planches à
// regarder et enregistre les décisions. Il ne touche pas aux données des robots (dossier data/).
//
//   node outils/controle-humain.js etat
//        → par ville : photos trouvées, contrôlées, à contrôler (dans l'ordre du tour national)
//   node outils/controle-humain.js planche <ville,ville…|lot> <dossier> [max]
//        → planche numérotée des photos à contrôler (planche-1.png, planche-2.png… et a-controler.json)
//          « lot » = d'abord les photos JAMAIS présentées (10 villes au plus), puis quelques photos déjà en attente
//          « attente » = seulement les photos déjà en attente (doutes et images non chargées), les plus anciennes d'abord
//   node outils/controle-humain.js decider <dossier> [refus=3:raison,7:raison] [revoir=5]
//        → toutes les photos VUES de la planche sont validées, sauf les numéros refusés (ajoutés à photos-refusees.json
//          pour ce lieu, avec leur raison) et ceux à revoir (laissés en attente). Une photo NON VUE reste en attente (jamais refusée).
//          Écrit le point du lot dans <dossier>/point.md.
//
// Mémoire des photos en attente : photos-controlees/_attente.json ({ ville: { id: { file, motif, vu } } }), mise à jour par
// « decider ». Une photo en attente ne bloque plus les nouvelles : une image non chargée est réessayée après 7 jours,
// un doute revient après 30 jours (ou tout de suite avec « attente »). Si le robot change la photo, elle redevient nouvelle.
//
// Photos ÉCARTÉES du contrôle (ni validées ni refusées : personne ne les a vues, et elles ne s'affichent pas) :
//   - « pas une photo » : l'adresse mène à un tracé GPS, un PDF… (reconnu à son extension) ;
//   - « introuvable » : le site a répondu « page absente » (404 ou 410) lors de 3 contrôles, à des jours différents. Un site bloqué
//     ou en panne ne compte jamais. Pour les réessayer quand même : planche introuvables <dossier>.
//   Une photo écartée redevient nouvelle dès que le robot lui trouve une autre adresse.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, ".."), OK_DIR = path.join(ROOT, "photos-controlees"), ATTENTE = path.join(OK_DIR, "_attente.json"), REFUS = path.join(ROOT, "photos-refusees.json");
const rj = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } };
const etat = () => rj(path.join(ROOT, "data/photos-verifiees/_etat.json"), {});
const trouvees = (k) => rj(path.join(ROOT, "data/photos-verifiees", k + ".json"), {});
const controlees = (k) => rj(path.join(OK_DIR, k + ".json"), { ville: k, valide: {} });
const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/_/g, " ").trim();
function refusees() {
  const r = rj(REFUS, {}), out = new Set(Object.keys(r.fichiers || {}).map((f) => fold(f.replace(/^File:/i, ""))));
  for (const [f, ts] of Object.entries(r.lieux || {})) for (const t of [].concat(ts)) out.add(fold(f.replace(/^File:/i, "")) + "|" + fold(t));
  return (file, titre) => out.has(fold(file)) || out.has(fold(file) + "|" + fold(titre));
}
const ABSENCES_MAX = 3;   // nombre de contrôles où le site répond « page absente » avant d'écarter la photo
const pasUnePhoto = (u) => /\.(gpx|kml|kmz|tcx|fit|pdf|zip)$/i.test(String(u).split(/[?#]/)[0]);
const memoire = (memo, it) => { const m = (memo[it.ville] || {})[it.id]; return m && m.file === it.file && (!m.u || m.u === it.u) ? m : null; };   // m.u : adresse constatée absente
const introuvable = (memo, it) => ((memoire(memo, it) || {}).absences || 0) >= ABSENCES_MAX;
function enAttente(k) { const memo = rj(ATTENTE, {}); return nonDecidees(k).filter((it) => !pasUnePhoto(it.u) && !introuvable(memo, it)); }
function nonDecidees(k) {
  const d = trouvees(k), ok = controlees(k).valide || {}, refuse = refusees();
  return Object.entries(d.items || {}).filter(([id, it]) => it && it.u && it.file && ok[id] !== it.file && !refuse(it.file, it.titre)).map(([id, it]) => ({ ville: k, id, ...it }));
}
function villesConnues() { const st = etat(); const s = new Set(st.ordre || []); for (const f of fs.readdirSync(path.join(ROOT, "data/photos-verifiees"))) if (/^[a-z0-9_-]+\.json$/.test(f)) s.add(f.slice(0, -5)); return [...s]; }

const VILLES_MAX = 10, RAPPELS_MAX = 40, JOURS_DOUTE = 30, JOURS_NON_CHARGEE = 7;   // par lot : villes avec du nouveau, photos déjà en attente reprises ; puis jours de repos avant de les reprendre
const jour = () => new Date().toISOString().slice(0, 10);
const age = (d) => (Date.parse(jour()) - Date.parse(d)) / 864e5;
// Sépare les photos à contrôler : nouvelles (jamais présentées) et rappels (déjà en attente, avec leur motif et leur date)
function trier(villes) {
  const memo = rj(ATTENTE, {}), nouvelles = [], rappels = [];
  for (const k of villes) for (const it of enAttente(k)) {
    const m = memoire(memo, it);
    if (m) rappels.push({ ...it, motif: m.motif, dejaVu: m.vu }); else nouvelles.push(it);
  }
  rappels.sort((a, b) => (a.dejaVu < b.dejaVu ? -1 : a.dejaVu > b.dejaVu ? 1 : 0));   // la plus anciennement présentée d'abord
  return { nouvelles, rappels };
}
function lotDuJour(max) {
  const st = etat(), { nouvelles, rappels } = trier((st.ordre || []).filter((k) => st.faites && st.faites[k]));
  const villes = [...new Set(nouvelles.map((x) => x.ville))].slice(0, VILLES_MAX);
  const dus = rappels.filter((x) => age(x.dejaVu) >= (x.motif === "doute" ? JOURS_DOUTE : JOURS_NON_CHARGEE)).slice(0, RAPPELS_MAX);
  const neuves = nouvelles.filter((x) => villes.includes(x.ville)).slice(0, max);
  return neuves.concat(dus.slice(0, max - neuves.length));
}

const pause = (ms) => new Promise((z) => setTimeout(z, ms));
// Vraie image ? (certaines adresses « photo » sont en fait un PDF, un tracé GPS ou une page web)
const estImage = (b) => /^(ffd8ff|89504e47|47494638|424d)/.test(b.subarray(0, 4).toString("hex")) || (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") || b.subarray(4, 12).toString() === "ftypavif";
const pannes = {};   // site → échecs réseau de suite : après 2, on ne l'attend plus (site bloqué ou en panne)

// Rend { image } si elle est chargée, sinon { absente: true } quand le site répond « page absente », ou {} (site bloqué, en panne, autre fichier…)
async function telecharger(u) {
  const site = new URL(u).host;
  for (let i = 0; i < 5; i++) {   // poli avec Wikimedia : une image à la fois, pause, et attente plus longue si « trop de requêtes »
    if (pannes[site] >= 2) return {};
    const r = await fetch(u, { headers: { "User-Agent": "WhazupControle/1.0" }, signal: AbortSignal.timeout(25000) })
      .then(async (x) => ({ status: x.status, corps: x.ok ? Buffer.from(await x.arrayBuffer()) : null })).catch(() => ({ status: 0 }));
    pannes[site] = r.status === 0 ? (pannes[site] || 0) + 1 : 0;
    if (r.corps) { await pause(/wikimedia\.org$/.test(site) ? 1200 : 400); return estImage(r.corps) ? { image: r.corps } : {}; }
    if (r.status !== 429 && r.status !== 0) return { absente: r.status === 404 || r.status === 410 };
    await pause(4000 * (i + 1));
  }
  return {};
}

async function vignette(it, dir) {
  const out = path.join(dir, "img", crypto.createHash("md5").update(it.file).digest("hex") + ".jpg");
  if (fs.existsSync(out)) return out;
  const adresses = [it.u];
  if (!/^(datatourisme|mapillary|idf|https?):/.test(it.file)) {   // Wikimedia : son serveur de vignettes d'abord (bien plus rapide), sinon l'adresse du robot
    const f = it.file.replace(/ /g, "_"), h = crypto.createHash("md5").update(f).digest("hex"), tif = /\.tiff?$/i.test(f);
    adresses.unshift("https://thumb.wikimedia.org/wikipedia/commons/thumb/" + h[0] + "/" + h.slice(0, 2) + "/" + encodeURIComponent(f) + "/" + (tif ? "lossy-page1-" : "") + "330px-" + encodeURIComponent(f) + (tif ? ".jpg" : ""));
  }
  let absentes = 0;
  for (const u of adresses) { const r = await telecharger(u); if (r.image) { fs.writeFileSync(out, r.image); return out; } if (r.absente) absentes++; }
  it.absente = absentes === adresses.length;   // absente partout où on l'a cherchée
  return null;
}

(async () => {
  const [cmd, a, b, c] = process.argv.slice(2);
  if (cmd === "etat") {
    const st = etat(); let T = 0, C = 0, A = 0;
    console.log("Tour national : " + (st.ordre ? st.ordre.filter((k) => st.faites && st.faites[k] && !enAttente(k).length).length + " ville(s) terminée(s) sur " + st.ordre.length + " (robot passé, plus rien à contrôler)" + (st.enCours ? ", en cours : " + st.enCours : "") : "pas encore commencé"));
    for (const k of villesConnues()) {
      const d = trouvees(k), n = Object.values(d.items || {}).filter((x) => x && x.u).length, att = enAttente(k).length, ok = Object.keys(controlees(k).valide || {}).length;
      if (!n) continue; T += n; C += ok; A += att;
      console.log("  " + (d.ville || k).padEnd(28) + " trouvées " + String(n).padStart(4) + " · contrôlées " + String(ok).padStart(4) + " · à contrôler " + String(att).padStart(4) + (st.faites && st.faites[k] ? "  (robot fini le " + st.faites[k].slice(0, 10) + ")" : ""));
    }
    const { nouvelles, rappels } = trier(villesConnues()), doutes = rappels.filter((x) => x.motif === "doute").length;
    console.log("TOTAL : trouvées " + T + " · contrôlées " + C + " · à contrôler " + A + " (jamais présentées " + nouvelles.length + " · doutes " + doutes + " · images non chargées " + (rappels.length - doutes) + ")");
    const memo = rj(ATTENTE, {}), reste = villesConnues().flatMap(nonDecidees), autres = reste.filter((x) => pasUnePhoto(x.u)).length, perdues = reste.filter((x) => !pasUnePhoto(x.u) && introuvable(memo, x)).length;
    console.log("Écartées du contrôle, ni validées ni refusées : " + (autres + perdues) + " (introuvables " + perdues + " · pas une photo " + autres + ")");
    return;
  }
  if (cmd === "planche") {
    const max = +c || 200, dir = path.resolve(b || "controle"); fs.mkdirSync(path.join(dir, "img"), { recursive: true });
    const liste = a === "lot" ? lotDuJour(max) : a === "attente" ? trier(villesConnues()).rappels.slice(0, max)
      : a === "introuvables" ? villesConnues().flatMap(nonDecidees).filter((x) => !pasUnePhoto(x.u) && introuvable(rj(ATTENTE, {}), x)).slice(0, max)
      : String(a || "").split(",").filter(Boolean).flatMap(enAttente).slice(0, max);
    const villes = [...new Set(liste.map((x) => x.ville))];
    liste.forEach((it, i) => { it.n = i + 1; });
    for (const it of liste) it.img = await vignette(it, dir);
    fs.writeFileSync(path.join(dir, "a-controler.json"), JSON.stringify(liste, null, 1));
    const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const { chromium } = require("playwright"), br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    const PAR = 24, vues = liste.filter((x) => x.img);   // une image non chargée n'encombre pas les planches : elle reste en attente, listée dans point.md
    for (let s = 0; s * PAR < vues.length; s++) {
      const part = vues.slice(s * PAR, (s + 1) * PAR);
      let html = '<html><head><meta charset="utf-8"><style>body{font:13px DejaVu Sans,sans-serif;margin:14px;background:#f4f6fb}h1{font-size:18px;margin:0 0 10px}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.c{background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px #0002;position:relative}.c img{width:100%;height:170px;object-fit:cover;display:block;background:#ccc}.n{position:absolute;top:6px;left:6px;background:#E85D3D;color:#fff;font-weight:bold;border-radius:12px;padding:2px 9px;font-size:15px}.t{font-weight:bold;padding:5px 7px 0}.s{color:#555;font-size:11px;padding:2px 7px 7px;word-break:break-all}</style></head><body>';
      html += "<h1>Photos à contrôler — " + esc(villes.join(", ")) + " — planche " + (s + 1) + " (n° " + part[0].n + " à " + part[part.length - 1].n + " sur " + liste.length + ")</h1><div class=\"g\">";
      for (const it of part) html += '<div class="c"><span class="n">' + it.n + "</span>" + '<img src="file://' + it.img + '">' + '<div class="t">' + esc(it.titre) + " · " + esc(it.ville) + '</div><div class="s">' + esc(it.file) + "<br>" + esc(it.how || "") + "</div></div>";
      fs.writeFileSync(path.join(dir, "planche-" + (s + 1) + ".html"), html + "</div></body></html>");
      await pg.goto("file://" + path.join(dir, "planche-" + (s + 1) + ".html")); await pg.waitForTimeout(500);
      await pg.screenshot({ path: path.join(dir, "planche-" + (s + 1) + ".png"), fullPage: true });
    }
    await br.close();
    console.log(liste.length + " photo(s) à contrôler (" + villes.join(", ") + "), " + Math.ceil(vues.length / PAR) + " planche(s) dans " + dir + (liste.filter((x) => !x.img).length ? " — " + liste.filter((x) => !x.img).length + " image(s) non chargée(s), hors planches, laissée(s) en attente (n° " + liste.filter((x) => !x.img).map((x) => x.n).join(", ") + ")" : ""));
    return;
  }
  if (cmd === "decider") {
    // refus=3:autre lieu,7:intérieur sans rapport   revoir=5   → chaque refus porte sa raison ;
    // une photo que l'on n'a PAS PU VOIR (image non chargée) reste EN ATTENTE : ni validée ni refusée (règle d'Eric, 17/12/2026)
    const dir = path.resolve(a || "controle"), liste = rj(path.join(dir, "a-controler.json"), []);
    const arg = (k) => ((process.argv.slice(3).find((x) => x.startsWith(k + "=")) || "").slice(k.length + 1));
    const refus = new Map(); for (const x of arg("refus").split(/,(?=\d+:)/).filter(Boolean)) { const m = x.match(/^(\d+):(.+)$/); if (!m) { console.log("refus sans raison : « " + x + " » (écrire n°:raison)"); process.exit(1); } refus.set(+m[1], m[2].trim()); }
    const revoir = new Set(arg("revoir").split(",").filter(Boolean).map(Number));
    const R = rj(REFUS, {}); R.lieux = R.lieux || {}; R.raisons = R.raisons || {};
    const memo = rj(ATTENTE, {}), garder = (it, motif) => { (memo[it.ville] = memo[it.ville] || {})[it.id] = { file: it.file, motif, vu: jour() }; };
    const parVille = {}, rap = { valides: [], refuses: [], attente: [] };
    for (const it of liste) {
      const avant = memoire(memo, it);
      if (memo[it.ville]) delete memo[it.ville][it.id];
      if (!it.img) {
        garder(it, "non-chargee");
        const n = ((avant || {}).absences || 0) + (it.absente && !(avant && avant.absences && avant.vu === jour()) ? 1 : 0);   // un seul constat par jour ; un site bloqué n'ajoute rien
        if (n) Object.assign(memo[it.ville][it.id], { absences: n, u: it.u });
        rap.attente.push({ n: it.n, ville: it.ville, titre: it.titre, file: it.file, nonVue: true, absences: it.absente ? n : 0 }); continue;
      }   // non vue : en attente, même si son numéro est dans refus=
      const raison = refus.has(it.n) ? refus.get(it.n) : null;
      if (raison) {
        const t = R.lieux[it.file] = [].concat(R.lieux[it.file] || []); if (!t.includes(it.titre)) t.push(it.titre);
        R.raisons[it.file + " | " + it.titre] = raison + " (" + new Date().toISOString().slice(0, 10) + ")";
        rap.refuses.push({ n: it.n, ville: it.ville, titre: it.titre, file: it.file, raison }); continue;
      }
      if (revoir.has(it.n)) { garder(it, "doute"); rap.attente.push({ n: it.n, ville: it.ville, titre: it.titre, file: it.file }); continue; }
      (parVille[it.ville] = parVille[it.ville] || []).push(it); rap.valides.push({ n: it.n, ville: it.ville, titre: it.titre, file: it.file });
    }
    fs.mkdirSync(OK_DIR, { recursive: true });
    for (const [k, its] of Object.entries(parVille)) {
      const d = controlees(k); d.ville = k; d.valide = d.valide || {};
      for (const it of its) d.valide[it.id] = it.file;
      d.maj = new Date().toISOString().slice(0, 10); d.nombre = Object.keys(d.valide).length;
      fs.writeFileSync(path.join(OK_DIR, k + ".json"), JSON.stringify(d, null, 1) + "\n");
    }
    if (rap.refuses.length) fs.writeFileSync(REFUS, JSON.stringify(R, null, 1) + "\n");
    for (const k of Object.keys(memo)) if (!Object.keys(memo[k]).length) delete memo[k];
    if (liste.length) fs.writeFileSync(ATTENTE, JSON.stringify(memo, null, 1) + "\n");
    const villes = [...new Set(liste.map((x) => x.ville))];
    const L = ["# Point du contrôle des photos — " + new Date().toISOString().slice(0, 10), "", "Villes du lot : " + villes.join(", "), "",
      "Photos validées : " + rap.valides.length + " · refusées : " + rap.refuses.length + " · en attente : " + rap.attente.length, "", "## Refus (avec raison)"];
    for (const x of rap.refuses) L.push("- n° " + x.n + " · " + x.ville + " · " + x.titre + " — « " + x.file + " » : " + x.raison);
    if (!rap.refuses.length) L.push("- aucun");
    L.push("", "## En attente (doute, à revoir)"); for (const x of rap.attente) L.push("- n° " + x.n + " · " + x.ville + " · " + x.titre + " — « " + x.file + " »" + (x.nonVue ? " (image non chargée" + (x.absences ? " : page absente, constat " + x.absences + (x.absences >= ABSENCES_MAX ? ", écartée comme introuvable" : " sur " + ABSENCES_MAX) : "") + ")" : "")); if (!rap.attente.length) L.push("- aucune");
    L.push("", "## Validées"); for (const x of rap.valides) L.push("- n° " + x.n + " · " + x.ville + " · " + x.titre + " — « " + x.file + " »");
    fs.writeFileSync(path.join(dir, "point.md"), L.join("\n") + "\n");
    console.log("validées " + rap.valides.length + " · refusées " + rap.refuses.length + " · en attente " + rap.attente.length + " — point écrit dans " + path.join(dir, "point.md"));
    return;
  }
  console.log("usage : etat | planche <villes|lot|attente> <dossier> [max] | decider <dossier> [refus=…] [revoir=…]");
})();
