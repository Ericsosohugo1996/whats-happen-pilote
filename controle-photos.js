// Contrôle quotidien des photos des lieux touristiques (13 déc. 2026)
// Pour chaque ville, compte les lieux touristiques (monuments, musées, plages, places, parcs, sites naturels…) selon ce
// que le site affiche vraiment (mêmes règles que photo-verifiee.js) :
//   - « vraie photo » : photo vérifiée par le robot (data/photos-verifiees) ou photo d'origine propre au lieu ;
//   - « dessin »      : illustration Whazup (aucune photo fiable du lieu) ;
//   - « sans visuel » : photo vérifiée dont l'adresse ne répond plus (vérifiée par échantillon chaque jour).
// Alerte si une même photo est utilisée par plus de 3 lieux différents (hors même site : même nom ou à moins de 150 m).
// Résultat (lisible par le rapport qualité quotidien) :
//   data/controle-photos/dernier.json  — format stable, décrit dans le champ « _format »
//   data/controle-photos/dernier.txt   — le même en texte
//   data/controle-photos/historique.json — les décomptes des 60 derniers jours
// Aucune donnée des autres robots n'est modifiée.
const fs = require("fs");
const path = require("path");
const R = require("./photo-regles.js");
const PV = require("./photos-verifiees.js");

const OUT = "data/controle-photos";
const SEUIL = 3;                       // au-delà de 3 lieux différents avec la même photo : alerte
const ECHANTILLON = parseInt(process.env.ECHANTILLON || "150", 10);   // photos vérifiées testées par jour
const UA = "WhazupPhotoCheck/1.0 (https://whazup.fr)";
const TODAY = new Date().toISOString().slice(0, 10);

function readJson(f, dflt) { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return dflt; } }
function km(a, b) {
  if (![a.lat, a.lng, b.lat, b.lng].every((x) => isFinite(+x) && x !== null && x !== "")) return null;
  const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lng - a.lng) * r / 2);
  return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y));
}
// photos « de banque d'images » ou d'illustration : jamais comptées comme vraie photo d'un lieu touristique
const POOLS = new Set();
for (const v of Object.values(readJson("type-photos.json", {}))) for (const x of [].concat(v || [])) { const u = x && (x.u || x.url || x); if (typeof u === "string") POOLS.add(u); }
function isStock(u) {
  return /images\.pexels\.com\//i.test(u) || /unsplash\.com\//i.test(u) ||
    /^\/?photo-paris-(louvre-reflet|grand-palais-jour|grand-palais-nuit|sainte-chapelle-jour|orsay-nuit|pont-neuf-nuit|bar)\.jpg/i.test(u);
}
// lieux écrits dans le code (une ligne = un lieu), avec leur photo
function codePlaces() {
  const out = [];
  for (const f of ["app.js", "bar-places.js", "museum-places.js", "museum-places-restaure.js"]) {
    let src = ""; try { src = fs.readFileSync(f, "utf8"); } catch (e) { continue; }
    for (const line of src.split("\n")) {
      if (line.indexOf("isPlace: true") < 0) continue;
      const g = (k) => { const m = line.match(new RegExp("\\b" + k + ':\\s*"((?:[^"\\\\]|\\\\.)*)"')); return m ? m[1].replace(/\\"/g, '"') : ""; };
      const n = (k) => { const m = line.match(new RegExp("\\b" + k + ":\\s*(-?[\\d.]+)")); return m ? +m[1] : NaN; };
      const p = { id: g("id"), isPlace: true, city: g("city"), category: g("category"), title: g("title"), photo: g("photo"), lat: n("lat"), lng: n("lng"), photoGeneric: /photoGeneric:\s*true/.test(line) };
      if (p.id && p.city && p.title) out.push(p);
    }
  }
  return out;
}

(async () => {
  const cities = PV.readCities();
  const code = codePlaces(), lm = PV.landmarkPlaces();
  const keys = new Set(code.map((p) => p.city).concat(lm.map((p) => p.city)));
  for (const d of ["data/places", "data/lieux-essentiels", "data/photos-verifiees"]) { try { for (const f of fs.readdirSync(d)) if (/^[a-z0-9_-]+\.json$/.test(f)) keys.add(f.slice(0, -5)); } catch (e) {} }
  const villes = {}, byUrl = {}, verifiedUrls = [];
  const T = { lieux: 0, vraiePhoto: 0, vraiePhotoVerifiee: 0, vraiePhotoOrigine: 0, dessin: 0, sansVisuel: 0 };
  for (const k of [...keys].filter((k) => cities[k]).sort()) {
    // seules les photos contrôlées à l'œil s'affichent (photos-controlees/<ville>.json) : seules elles comptent comme vraies photos
    const trouvees = readJson(path.join("data/photos-verifiees", k + ".json"), {}).items || {}, okH = readJson(path.join("photos-controlees", k + ".json"), {}).valide || {};
    const ver = {}; let aControler = 0;
    for (const [id, it] of Object.entries(trouvees)) { if (!it || !it.u) continue; if (okH[id] === it.file) ver[id] = it; else aControler++; }
    const base = [].concat(readJson(path.join("data/places", k + ".json"), []), code.filter((p) => p.city === k), lm.filter((p) => p.city === k));
    // lieu essentiel qui double un lieu déjà connu (même règle que l'affichage, photo-verifiee.js) : pas compté deux fois
    const km = (a, b) => { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lng - a.lng) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y)); };
    const dbl = (e) => { const we = R.words(e.title, ""); return we.length >= 2 && base.some((b) => b && b.title && isFinite(b.lat) && isFinite(e.lat) && km(b, e) < 0.2 && R.words(b.title, "").filter((x) => we.includes(x)).length >= 2); };
    const all = base.concat(readJson(path.join("data/lieux-essentiels", k + ".json"), []).filter((e) => e && e.title && !dbl(e)));
    const seen = new Set(), places = all.filter((p) => p && p.isPlace && p.title && R.isTourist(p) && !seen.has(p.id) && seen.add(p.id));
    if (!places.length) continue;
    const v = { nom: cities[k].name, lieux: places.length, aControler, vraiePhoto: 0, vraiePhotoVerifiee: 0, vraiePhotoOrigine: 0, dessin: 0, sansVisuel: 0, parGroupe: {} };
    for (const p of places) {
      const g = PV.groupOf(p); v.parGroupe[g] = v.parGroupe[g] || { lieux: 0, vraiePhoto: 0, dessin: 0 }; v.parGroupe[g].lieux++;
      let u = "", kind = "dessin";
      if (ver[p.id] && ver[p.id].u) { u = ver[p.id].u; kind = "verifiee"; verifiedUrls.push({ u, ville: k, id: p.id, titre: p.title }); }
      else if (typeof p.photo === "string" && p.photo && !/^(data|blob):/.test(p.photo) && !p.photoGeneric && !isStock(p.photo) && !POOLS.has(p.photo)) { u = p.photo; kind = "origine"; }
      if (u) (byUrl[u] = byUrl[u] || []).push({ ville: k, id: p.id, titre: p.title, lat: p.lat, lng: p.lng, kind });
      if (kind === "dessin") { v.dessin++; v.parGroupe[g].dessin++; }
      else { v.vraiePhoto++; v.parGroupe[g].vraiePhoto++; if (kind === "verifiee") v.vraiePhotoVerifiee++; else v.vraiePhotoOrigine++; }
    }
    villes[k] = v;
  }
  // une même photo pour plus de 3 lieux différents (hors même site) : alerte
  const alertes = [];
  for (const [u, ps] of Object.entries(byUrl)) {
    if (ps.length <= SEUIL) continue;
    const sites = [];
    for (const p of ps) {
      const w = R.words(p.titre, (cities[p.ville] || {}).name || "", new Set());
      const s = sites.find((x) => x.ville === p.ville && (R.shareWord(x.w, w) || (km(x, p) != null && km(x, p) < 0.15)));
      if (s) s.lieux.push(p); else sites.push({ ville: p.ville, w, lat: p.lat, lng: p.lng, lieux: [p] });
    }
    if (sites.length > SEUIL) alertes.push({ photo: u, nbLieux: ps.length, nbSites: sites.length, lieux: ps.map((p) => ({ ville: p.ville, id: p.id, titre: p.titre, source: p.kind })) });
  }
  alertes.sort((a, b) => b.nbSites - a.nbSites);
  // photos vérifiées qui ne répondent plus (échantillon tournant : toutes sont revues en quelques jours)
  const cassees = [];
  if (verifiedUrls.length && ECHANTILLON > 0 && !process.env.SANS_RESEAU) {
    const day = Math.floor(Date.now() / 86400000), start = (day * ECHANTILLON) % verifiedUrls.length;
    const sample = verifiedUrls.slice(start, start + ECHANTILLON).concat(verifiedUrls.slice(0, Math.max(0, start + ECHANTILLON - verifiedUrls.length)));
    for (const x of sample) {
      let ok = false;
      for (let i = 0; i < 2 && !ok; i++) {
        try { const r = await fetch(x.u, { method: "HEAD", headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) }); ok = r.ok || r.status === 429; if (!ok && r.status < 500) break; }
        catch (e) {}
        await new Promise((s) => setTimeout(s, 300));
      }
      if (!ok) { cassees.push(x); const v = villes[x.ville]; if (v) { v.sansVisuel++; v.vraiePhoto--; v.vraiePhotoVerifiee--; } }
    }
  }
  for (const v of Object.values(villes)) for (const k of Object.keys(T)) T[k] += v[k] || 0;
  const res = {
    _format: "v1 — villes.<clé>.{nom, lieux, vraiePhoto, vraiePhotoVerifiee, vraiePhotoOrigine, dessin, sansVisuel, parGroupe.<groupe>.{lieux, vraiePhoto, dessin}} ; " +
      "total.{mêmes champs} ; alertes[] = même photo pour plus de " + SEUIL + " lieux différents {photo, nbLieux, nbSites, lieux[{ville,id,titre,source}]} ; " +
      "photosCassees[] = photos vérifiées qui ne répondent plus {u, ville, id, titre} ; ok = aucune alerte et aucune photo cassée",
    date: TODAY, genere: new Date().toISOString(), ok: !alertes.length && !cassees.length,
    total: T, nbAlertes: alertes.length, alertes, photosVerifieesTestees: Math.min(ECHANTILLON, verifiedUrls.length), photosCassees: cassees, villes,
  };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "dernier.json"), JSON.stringify(res, null, 1));
  const pct = (a, b) => (b ? Math.round((100 * a) / b) + " %" : "—");
  const L = ["Contrôle des photos des lieux touristiques — " + TODAY, "",
    "TOTAL : " + T.lieux + " lieux · vraie photo " + T.vraiePhoto + " (" + pct(T.vraiePhoto, T.lieux) + ", dont " + T.vraiePhotoVerifiee + " vérifiées par le robot) · dessin " + T.dessin + " · sans visuel " + T.sansVisuel,
    "Alertes (même photo pour plus de " + SEUIL + " lieux différents) : " + alertes.length, ""];
  for (const a of alertes.slice(0, 30)) L.push("  ! " + a.nbSites + " lieux : " + a.lieux.slice(0, 6).map((p) => p.titre + " (" + p.ville + ")").join(", ") + (a.lieux.length > 6 ? "…" : "") + "\n    " + a.photo);
  if (cassees.length) { L.push("", "Photos vérifiées qui ne répondent plus : " + cassees.length); for (const c of cassees.slice(0, 30)) L.push("  × " + c.titre + " (" + c.ville + ") " + c.u); }
  L.push("", "Par ville (vraie photo / dessin / sans visuel) :");
  for (const [k, v] of Object.entries(villes).sort((a, b) => b[1].lieux - a[1].lieux)) L.push("  " + v.nom + " : " + v.vraiePhoto + " / " + v.dessin + " / " + v.sansVisuel + "  (sur " + v.lieux + ", " + pct(v.vraiePhoto, v.lieux) + " avec vraie photo)");
  fs.writeFileSync(path.join(OUT, "dernier.txt"), L.join("\n") + "\n");
  const hist = readJson(path.join(OUT, "historique.json"), []).filter((h) => h.date !== TODAY);
  hist.push({ date: TODAY, total: T, nbAlertes: alertes.length, photosCassees: cassees.length });
  fs.writeFileSync(path.join(OUT, "historique.json"), JSON.stringify(hist.slice(-60), null, 1));
  console.log(L.slice(0, 4).join("\n"));
  if (alertes.length) console.log("::warning::" + alertes.length + " photo(s) utilisée(s) par plus de " + SEUIL + " lieux différents");
})();
