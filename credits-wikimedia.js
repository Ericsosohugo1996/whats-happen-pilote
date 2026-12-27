// credits-wikimedia.js — chaque photo venue de Wikipédia porte le nom de son auteur et sa licence (déc. 2026).
// Constat du 27/12/2026 : « Photo du lieu · Wikipédia » ou « Wikimedia Commons » pour tout crédit, sans auteur ni licence,
// alors que les licences libres (CC BY, CC BY-SA…) demandent de les citer.
//
// 1) node credits-wikimedia.js (robots « Photos des salles », « Photos des artistes », « Photos des lieux ») : demande à Wikimedia
//    Commons l'auteur et la licence des photos pas encore connues, et les garde dans photos-credits.json.
// 2) completer(items), appelé par split-data.js : écrit le crédit complet. Une photo sans licence libre, sans auteur, ou qui n'est
//    pas sur Commons (fichier gardé par Wikipédia seulement) n'est plus montrée : photo de la commune ou dessin à la place.
// Si photos-credits.json manque, rien ne change. Pour annuler : retirer les deux appels de split-data.js.
"use strict";
const fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");
const FICHIER = path.join(__dirname, "photos-credits.json");
const SOURCES = ["venue-photos.json", "artist-photos.json", "photos-cache.json"];
const API = "https://commons.wikimedia.org/w/api.php";
const UA = "WhazupPhotoBot/2.0 (https://whazup.fr; auteurs et licences des photos)";
const DE_WIKIMEDIA = /^https:\/\/(?:upload|thumb)\.wikimedia\.org\//;
const LIBRE = /^(CC0|CC[ -]BY|CC[ -]SA|Public domain|PDM|GFDL|FAL\b|Attribution\b|Copyrighted free use|No restrictions|Licence Ouverte|Etalab|OGL|KOGL|GPL|LGPL)/i;
const INTERDITE = /\b(NC|ND)\b/i;                                    // pas d'usage commercial, pas de modification : refusé
const SANS_AUTEUR = /^(CC0|Public domain|PDM|No restrictions)/i;    // licences qui ne demandent pas de citer l'auteur
const AVEC_LICENCE = /\b(CC0|CC[ -](?:BY|SA)|domaine public|public domain|GFDL|FAL|PDM|Attribution|No restrictions|Licence Ouverte)\b/i;

// nom du fichier sur Commons d'après l'adresse de l'image (vide si l'image n'est pas sur Commons)
function fichier(u) {
  const m = String(u || "").match(/^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)/);
  if (!m) return "";
  try { return decodeURIComponent(m[1]).replace(/_/g, " "); } catch (e) { return ""; }
}
// Commons écrit parfois « No machine-readable author provided. Paul~commonswiki assumed (based on copyright claims) » : l'auteur est Paul
const auteur = (a) => String(a || "").replace(/^No machine-readable author provided\.\s*(.+?)(?:~commonswiki)?\s+assumed\b.*$/i, "$1").replace(/^(?:photo by|foto:|photo\s*:)\s*/i, "").replace(/\s+,/g, ",").replace(/[\s,]+$/, "");
const inconnu = (a) => !a || /^(unknown|inconnu|auteur inconnu|unknown author|anonym(?:ous|e)?\b|see below|no machine-readable)/i.test(a);
// « auteur, licence », ou vide si la photo ne peut pas être montrée
function credit(c) {
  if (!c || !c.l || !LIBRE.test(c.l) || INTERDITE.test(c.l)) return "";
  const l = c.l.replace(/^(Public domain|PDM.*)$/i, "domaine public");
  const a = auteur(c.a);
  if (inconnu(a)) return SANS_AUTEUR.test(c.l) ? l : "";
  return a + ", " + l;
}
function charger() { try { return JSON.parse(fs.readFileSync(FICHIER, "utf8")); } catch (e) { return null; } }
function completer(items, credits) {
  const C = credits || charger(), bilan = { credites: 0, retirees: 0 };
  if (!C || !Object.keys(C).length) return bilan;
  for (const ev of items) {
    if (typeof ev.photo !== "string" || !DE_WIKIMEDIA.test(ev.photo) || ev.photoGeneric || AVEC_LICENCE.test(ev.photoCredit || "")) continue;
    const c = credit(C[fichier(ev.photo)]);
    if (c) {
      ev.photoCredit = (ev.photoArtist ? "Photo de l'artiste : " : ev.photoVenue || ev.isPlace ? "Photo du lieu : " : "Photo : ") + c + " · Wikimedia Commons";
      bilan.credites++;
    } else {
      delete ev.photo; delete ev.photoCredit; delete ev.photoVenue; delete ev.photoArtist;
      bilan.retirees++;
    }
  }
  return bilan;
}

/* ---------- robot ---------- */
const attendre = (s) => execFileSync("sleep", [String(s)]);
const texte = (o) => String((o && o.value) || "").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&quot;/g, '"')
  .replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
// 50 photos par demande ; si Wikimedia demande de ralentir, on attend le temps qu'il indique
function demander(noms) {
  const r = execFileSync("curl", ["-s", "-m", "40", "-A", UA, "-w", "\n%{http_code} %header{retry-after}", API,
    "--data-urlencode", "titles=" + noms.map((n) => "File:" + n).join("|"),
    "-d", "action=query&format=json&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist|Attribution|LicenseShortName"], { encoding: "utf8", maxBuffer: 1e8 });
  const i = r.lastIndexOf("\n"), [code, pause] = r.slice(i + 1).split(" ");
  if (code !== "200") return { pause: Math.min(60, (parseInt(pause, 10) || 5) + 1) };
  const q = JSON.parse(r.slice(0, i)).query; if (!q || !q.pages) return { pause: 10 };
  const avant = {}, lus = {};
  for (const n of q.normalized || []) avant[n.to] = n.from;
  for (const p of Object.values(q.pages)) {
    const e = p.imageinfo && p.imageinfo[0] && p.imageinfo[0].extmetadata, nom = (avant[p.title] || p.title).replace(/^File:/, "");
    if (!e) { if (p.missing !== undefined) lus[nom] = { ko: 1 }; continue; }   // plus sur Commons
    lus[nom] = { a: (texte(e.Attribution) || texte(e.Artist)).slice(0, 80), l: texte(e.LicenseShortName).slice(0, 40) };
  }
  return { lus };
}
function robot(minutes) {
  const C = charger() || {}, noms = new Set(), fin = Date.now() + minutes * 60000;
  for (const s of SOURCES) {
    let j = {}; try { j = JSON.parse(fs.readFileSync(path.join(__dirname, s), "utf8")); } catch (e) {}
    for (const v of Object.values(j)) { const n = fichier(v && v.u); if (n && !C[n]) noms.add(n); }
  }
  const liste = [...noms]; let pannes = 0;
  console.log("photos connues :", Object.keys(C).length, "| à demander :", liste.length);
  while (liste.length && Date.now() < fin && pannes < 30) {
    let r; try { r = demander(liste.slice(0, 50)); } catch (e) { r = { pause: 5 }; }
    if (!r.lus) { pannes++; attendre(r.pause); continue; }
    pannes = 0; liste.splice(0, 50); Object.assign(C, r.lus);
    fs.writeFileSync(FICHIER, "{\n" + Object.keys(C).sort().map((k) => JSON.stringify(k) + ":" + JSON.stringify(C[k])).join(",\n") + "\n}\n");
    attendre(2);
  }
  console.log("restent à demander :", liste.length, "| montrables :", Object.values(C).filter(credit).length, "sur", Object.keys(C).length);
}
if (require.main === module) robot(parseFloat(process.env.MINUTES || "10"));
module.exports = { completer, credit, fichier };
