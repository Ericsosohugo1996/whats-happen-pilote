// Contrôle À L'ŒIL des photos trouvées par le robot (14 déc. 2026).
// Une photo trouvée par le robot (data/photos-verifiees/<ville>.json) ne s'affiche sur whazup.fr que si elle figure
// dans photos-controlees/<ville>.json ({ valide: { id du lieu: fichier } }). Ce petit outil prépare les planches à
// regarder et enregistre les décisions. Il ne touche pas aux données des robots (dossier data/).
//
//   node outils/controle-humain.js etat
//        → par ville : photos trouvées, contrôlées, à contrôler (dans l'ordre du tour national)
//   node outils/controle-humain.js planche <ville,ville…|lot> <dossier> [max]
//        → planche numérotée des photos à contrôler (planche-1.png, planche-2.png… et a-controler.json)
//          « lot » = les villes terminées par le robot qui ont encore des photos à contrôler (10 au plus)
//   node outils/controle-humain.js decider <dossier> [refus=3:raison,7:raison] [revoir=5]
//        → toutes les photos VUES de la planche sont validées, sauf les numéros refusés (ajoutés à photos-refusees.json
//          pour ce lieu, avec leur raison) et ceux à revoir (laissés en attente). Une photo NON VUE reste en attente (jamais refusée).
//          Écrit le point du lot dans <dossier>/point.md.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, ".."), OK_DIR = path.join(ROOT, "photos-controlees"), REFUS = path.join(ROOT, "photos-refusees.json");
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
function enAttente(k) {
  const d = trouvees(k), ok = controlees(k).valide || {}, refuse = refusees();
  return Object.entries(d.items || {}).filter(([id, it]) => it && it.u && it.file && ok[id] !== it.file && !refuse(it.file, it.titre)).map(([id, it]) => ({ ville: k, id, ...it }));
}
function villesConnues() { const st = etat(); const s = new Set(st.ordre || []); for (const f of fs.readdirSync(path.join(ROOT, "data/photos-verifiees"))) if (/^[a-z0-9_-]+\.json$/.test(f)) s.add(f.slice(0, -5)); return [...s]; }

async function vignette(it, dir) {
  const out = path.join(dir, "img", crypto.createHash("md5").update(it.file).digest("hex") + ".jpg");
  if (fs.existsSync(out)) return out;
  let u = it.u;
  if (!/^(datatourisme|mapillary|idf):/.test(it.file)) {
    const f = it.file.replace(/ /g, "_"), h = crypto.createHash("md5").update(f).digest("hex"), tif = /\.tiff?$/i.test(f);
    u = "https://upload.wikimedia.org/wikipedia/commons/thumb/" + h[0] + "/" + h.slice(0, 2) + "/" + encodeURIComponent(f) + "/" + (tif ? "lossy-page1-" : "") + "330px-" + encodeURIComponent(f) + (tif ? ".jpg" : "");
  }
  for (let i = 0; i < 5; i++) {   // poli avec Wikimedia : une image à la fois, pause, et attente plus longue si « trop de requêtes »
    const r = await fetch(u, { headers: { "User-Agent": "WhazupControle/1.0" }, signal: AbortSignal.timeout(25000) }).catch(() => ({ ok: false, status: 0 }));
    if (r.ok) { fs.writeFileSync(out, Buffer.from(await r.arrayBuffer())); await new Promise((z) => setTimeout(z, 400)); return out; }
    if (r.status !== 429 && r.status !== 0) return null;
    await new Promise((z) => setTimeout(z, 4000 * (i + 1)));
  }
  return null;
}

(async () => {
  const [cmd, a, b, c] = process.argv.slice(2);
  if (cmd === "etat") {
    const st = etat(); let T = 0, C = 0, A = 0;
    console.log("Tour national : " + (st.ordre ? (st.prochain || 0) + " ville(s) terminée(s) sur " + st.ordre.length + (st.enCours ? ", en cours : " + st.enCours : "") : "pas encore commencé"));
    for (const k of villesConnues()) {
      const d = trouvees(k), n = Object.values(d.items || {}).filter((x) => x && x.u).length, att = enAttente(k).length, ok = Object.keys(controlees(k).valide || {}).length;
      if (!n) continue; T += n; C += ok; A += att;
      console.log("  " + (d.ville || k).padEnd(28) + " trouvées " + String(n).padStart(4) + " · contrôlées " + String(ok).padStart(4) + " · à contrôler " + String(att).padStart(4) + (st.faites && st.faites[k] ? "  (robot fini le " + st.faites[k].slice(0, 10) + ")" : ""));
    }
    console.log("TOTAL : trouvées " + T + " · contrôlées " + C + " · à contrôler " + A);
    return;
  }
  if (cmd === "planche") {
    const st = etat(), max = +c || 200;
    let villes = a === "lot" ? (st.ordre || []).filter((k) => st.faites && st.faites[k] && enAttente(k).length).slice(0, 10) : String(a || "").split(",").filter(Boolean);
    const dir = path.resolve(b || "controle"); fs.mkdirSync(path.join(dir, "img"), { recursive: true });
    const liste = []; for (const k of villes) for (const it of enAttente(k)) if (liste.length < max) liste.push(it);
    liste.forEach((it, i) => { it.n = i + 1; });
    for (const it of liste) it.img = await vignette(it, dir);
    fs.writeFileSync(path.join(dir, "a-controler.json"), JSON.stringify(liste, null, 1));
    const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const { chromium } = require("playwright"), br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    const PAR = 24;
    for (let s = 0; s * PAR < liste.length; s++) {
      const part = liste.slice(s * PAR, (s + 1) * PAR);
      let html = '<html><head><meta charset="utf-8"><style>body{font:13px DejaVu Sans,sans-serif;margin:14px;background:#f4f6fb}h1{font-size:18px;margin:0 0 10px}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.c{background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px #0002;position:relative}.c img{width:100%;height:170px;object-fit:cover;display:block;background:#ccc}.n{position:absolute;top:6px;left:6px;background:#E85D3D;color:#fff;font-weight:bold;border-radius:12px;padding:2px 9px;font-size:15px}.t{font-weight:bold;padding:5px 7px 0}.s{color:#555;font-size:11px;padding:2px 7px 7px;word-break:break-all}</style></head><body>';
      html += "<h1>Photos à contrôler — " + esc(villes.join(", ")) + " — planche " + (s + 1) + " (n° " + part[0].n + " à " + part[part.length - 1].n + " sur " + liste.length + ")</h1><div class=\"g\">";
      for (const it of part) html += '<div class="c"><span class="n">' + it.n + "</span>" + (it.img ? '<img src="file://' + it.img + '">' : "<img>") + '<div class="t">' + esc(it.titre) + " · " + esc(it.ville) + '</div><div class="s">' + esc(it.file) + "<br>" + esc(it.how || "") + "</div></div>";
      fs.writeFileSync(path.join(dir, "planche-" + (s + 1) + ".html"), html + "</div></body></html>");
      await pg.goto("file://" + path.join(dir, "planche-" + (s + 1) + ".html")); await pg.waitForTimeout(500);
      await pg.screenshot({ path: path.join(dir, "planche-" + (s + 1) + ".png"), fullPage: true });
    }
    await br.close();
    console.log(liste.length + " photo(s) à contrôler (" + villes.join(", ") + "), " + Math.ceil(liste.length / PAR) + " planche(s) dans " + dir + (liste.filter((x) => !x.img).length ? " — " + liste.filter((x) => !x.img).length + " image(s) non chargée(s) : à revoir" : ""));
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
    const parVille = {}, rap = { valides: [], refuses: [], attente: [] };
    for (const it of liste) {
      if (!it.img) { rap.attente.push({ n: it.n, ville: it.ville, titre: it.titre, file: it.file, nonVue: true }); continue; }   // non vue : en attente, même si son numéro est dans refus=
      const raison = refus.has(it.n) ? refus.get(it.n) : null;
      if (raison) {
        const t = R.lieux[it.file] = [].concat(R.lieux[it.file] || []); if (!t.includes(it.titre)) t.push(it.titre);
        R.raisons[it.file + " | " + it.titre] = raison + " (" + new Date().toISOString().slice(0, 10) + ")";
        rap.refuses.push({ n: it.n, ville: it.ville, titre: it.titre, file: it.file, raison }); continue;
      }
      if (revoir.has(it.n)) { rap.attente.push({ n: it.n, ville: it.ville, titre: it.titre, file: it.file }); continue; }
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
    const villes = [...new Set(liste.map((x) => x.ville))];
    const L = ["# Point du contrôle des photos — " + new Date().toISOString().slice(0, 10), "", "Villes du lot : " + villes.join(", "), "",
      "Photos validées : " + rap.valides.length + " · refusées : " + rap.refuses.length + " · en attente : " + rap.attente.length, "", "## Refus (avec raison)"];
    for (const x of rap.refuses) L.push("- n° " + x.n + " · " + x.ville + " · " + x.titre + " — « " + x.file + " » : " + x.raison);
    if (!rap.refuses.length) L.push("- aucun");
    L.push("", "## En attente (doute, à revoir)"); for (const x of rap.attente) L.push("- n° " + x.n + " · " + x.ville + " · " + x.titre + " — « " + x.file + " »" + (x.nonVue ? " (image non chargée)" : "")); if (!rap.attente.length) L.push("- aucune");
    L.push("", "## Validées"); for (const x of rap.valides) L.push("- n° " + x.n + " · " + x.ville + " · " + x.titre + " — « " + x.file + " »");
    fs.writeFileSync(path.join(dir, "point.md"), L.join("\n") + "\n");
    console.log("validées " + rap.valides.length + " · refusées " + rap.refuses.length + " · en attente " + rap.attente.length + " — point écrit dans " + path.join(dir, "point.md"));
    return;
  }
  console.log("usage : etat | planche <villes|lot> <dossier> [max] | decider <dossier> [refus=…] [revoir=…]");
})();
