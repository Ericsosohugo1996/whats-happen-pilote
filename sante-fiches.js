// Whazup — santé des fiches, chaque matin après la mise à jour des données (.github/workflows/sante-fiches.yml). Déc. 2026.
// Mesure les 14 prochains jours, sans rien corriger ni masquer : part des sorties avec heure, prix, photo, texte ; villes pauvres ; fiches suspectes.
// Écrit data/sante-fiches/dernier.json (détail) et historique.json (une ligne par jour, 400 jours) : c'est l'avant / après du site.
// Alerte (reprise par controle-site.js, donc une seule issue) quand un indicateur ou une grande ville chute d'un coup par rapport aux 7 derniers jours.
// Essai sans rien écrire :  DRY_RUN=true node sante-fiches.js
"use strict";
const fs = require("fs"), path = require("path");
const DOSSIER = path.join("data", "sante-fiches"), JOURS = 14, MAX_LISTE = 40;
const plus = (d, k) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
const lireJson = (f, defaut) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return defaut; } };
const plie = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };

// --- une fiche : ce qu'elle a ---
const A = {
  heure: (e) => /^\d\d:\d\d/.test(e.time || "") && !/^00:00/.test(e.time),
  prix: (e) => /gratuit|libre|chapeau|\d\s*(€|euro|chf)/i.test(String(e.price || "")) && !/^(billetterie|voir)/i.test(String(e.price)),
  photo: (e) => !!e.photo && !e.photoGeneric && !/^illustration/i.test(e.photoCredit || ""),
  texte: (e, textes) => !!(textes && textes.has(String(e.id))) || String(e.description || "").length > 40 && !/^Événement importé/.test(e.description),
  lien: (e) => !!(e.link || e.phone)
};
// note de 0 à 5, invisible pour le visiteur
const note = (e, textes) => Object.values(A).filter((f) => f(e, textes)).length;

// --- une fiche : ce qui paraît faux. Une raison courte, ou rien. ---
function suspecte(e, ville) {
  const t = String(e.title || "").trim(), prix = String(e.price || "");
  if (t.length < 3) return "titre vide ou trop court";
  if (/�|Ã[©¨ª]|&(amp|quot|#\d+);|<\/?[a-z][^>]*>/i.test(t + " " + (e.place || ""))) return "caractères abîmés";
  if (/\b(annule|reporte)e?s?\b/.test(plie(t))) return "annulée ou reportée, d'après son titre";
  if (e.dateFin && e.dateFin < e.date) return "finit avant de commencer";
  const m = prix.match(/\d[\d\s]*(?=(?:[.,]\d+)?\s*€)/g); if (m && m.some((x) => +x.replace(/\s/g, "") > 1500)) return "prix très élevé";
  if (ville && e.lat && e.lng && km(+e.lat, +e.lng, ville.lat, ville.lng) > 80) return "à plus de 80 km de sa ville";
  return "";
}
// même titre, même jour, même heure et même point sur la carte, sous deux numéros (« Marché hebdomadaire, place de l'Église » existe dans bien des communes)
function doublons(l) {
  const vu = new Map(), d = [];
  for (const e of l) { const k = [plie(e.title), e.date, e.time || "", (+e.lat).toFixed(3), (+e.lng).toFixed(3)].join("|"); if (vu.has(k) && vu.get(k) !== String(e.id)) d.push(e); else vu.set(k, String(e.id)); }
  return d;
}

function mesurer(parVille, villes, jour, textes) {
  const fin = plus(jour, JOURS), l = [], vu = new Set(), nb = {};
  for (const [k, liste] of Object.entries(parVille)) { nb[k] = 0; for (const e of liste) { if (!e || !e.id || vu.has(e.id) || e.date < jour || e.date >= fin) continue; vu.add(e.id); l.push(e); nb[k]++; } }
  const part = (x, f) => (x.length ? Math.round(1000 * x.filter((e) => f(e, textes)).length / x.length) / 10 : 0);
  const ligne = (x) => Object.assign({ sorties: x.length }, Object.fromEntries(Object.entries(A).map(([k, f]) => [k, part(x, f)])), { completes: part(x, (e) => note(e, textes) === 5) });
  const src = {}; for (const e of l) (src[e.source || "à la main"] = src[e.source || "à la main"] || []).push(e);
  const sus = l.map((e) => [e, suspecte(e, villes[e.city])]).filter((x) => x[1]).concat(doublons(l).map((e) => [e, "doublon exact"]));
  const raisons = {}; sus.forEach((x) => { raisons[x[1]] = (raisons[x[1]] || 0) + 1; });
  const vues = {}, montre = sus.filter((x) => (vues[x[1]] = (vues[x[1]] || 0) + 1) <= Math.ceil(MAX_LISTE / Object.keys(raisons).length));
  return { jour, toutes: ligne(l), sources: Object.fromEntries(Object.entries(src).filter((x) => x[1].length >= 50).map(([k, x]) => [k, ligne(x)])), villes: nb,
    pauvres: Object.keys(villes).filter((k) => !((nb[k] || 0) >= 10)).sort(), suspectes: raisons, exemples: montre.map(([e, r]) => ({ id: e.id, ville: e.city, date: e.date, titre: String(e.title || "").slice(0, 90), raison: r })) };
}

// --- alerte : une chute nette par rapport au milieu des 7 derniers jours, jamais une petite variation ---
const milieu = (l) => { const x = l.filter((n) => typeof n === "number").sort((a, b) => a - b); return x.length ? x[Math.floor(x.length / 2)] : null; };
function alertes(m, histo) {
  const h = histo.filter((x) => x.jour < m.jour).slice(-7), a = []; if (h.length < 3) return a;
  const nom = { heure: "une heure", prix: "un prix", photo: "une vraie photo", texte: "un texte", lien: "un lien ou un téléphone" };
  for (const k of Object.keys(nom)) { const av = milieu(h.map((x) => x[k])); if (av != null && m.toutes[k] < av - 8) a.push("sorties avec " + nom[k] + " : " + m.toutes[k] + " % au lieu de " + av + " %"); }
  const s = milieu(h.map((x) => x.sorties)); if (s && m.toutes.sorties < s * 0.7) a.push("sorties des 14 prochains jours : " + m.toutes.sorties + " au lieu de " + s);
  for (const k of Object.keys(m.villes)) { const v = milieu(h.map((x) => (x.villes || {})[k])); if (v >= 60 && m.villes[k] < v * 0.4) a.push("ville « " + k + " » : " + m.villes[k] + " sorties au lieu de " + v); }
  const f = milieu(h.map((x) => x.suspectes)), n = Object.values(m.suspectes).reduce((x, y) => x + y, 0); if (f != null && n > f * 2 + 50) a.push("fiches suspectes : " + n + " au lieu de " + f);
  return a.slice(0, 12);
}

function lireVilles() {
  const app = fs.readFileSync("app.js", "utf8"), a = app.indexOf("const CITIES = {"), bloc = app.slice(a, app.indexOf("\n};", a)), re = /^\s*(\w+):\s*\{\s*name:\s*"([^"]*)",\s*lat:\s*([-\d.]+),\s*lng:\s*([-\d.]+)/gm, v = {};
  let m; while ((m = re.exec(bloc))) v[m[1]] = { nom: m[2], lat: +m[3], lng: +m[4] };
  return v;
}
function main() {
  const jour = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), villes = lireVilles(), parVille = {}, textes = new Set();
  // la version complète d'abord : « .soon » est le premier petit fichier de l'appli, les mêmes sorties sans leur description
  for (const k of Object.keys(villes)) parVille[k] = [].concat(lireJson(path.join("data", "events", k + ".json"), []), lireJson(path.join("data", "events", k + ".soon.json"), []));
  // descriptions longues, rangées à part
  try { for (const v of fs.readdirSync("data/textes")) for (const f of fs.readdirSync(path.join("data/textes", v))) for (const [id, t] of Object.entries(lireJson(path.join("data/textes", v, f), {}))) if (String(t).length > 40) textes.add(id); } catch (e) {}
  const m = mesurer(parVille, villes, jour, textes); if (!m.toutes.sorties) throw new Error("aucune sortie lue : rien n'est écrit");
  const fh = path.join(DOSSIER, "historique.json"), histo = lireJson(fh, []); m.alertes = alertes(m, histo);
  console.log(JSON.stringify({ toutes: m.toutes, sources: m.sources, pauvres: m.pauvres, suspectes: m.suspectes, alertes: m.alertes }, null, 1));
  if (process.env.DRY_RUN === "true") { m.exemples.forEach((x) => console.log(x.raison, "|", x.ville, "|", x.date, "|", x.titre)); return; }
  const ligne = Object.assign({ jour }, m.toutes, { suspectes: Object.values(m.suspectes).reduce((x, y) => x + y, 0), pauvres: m.pauvres.length, villes: m.villes });
  // le détail par ville n'est gardé que 30 jours, les moyennes 400 jours
  const suite = histo.filter((x) => x.jour !== jour).concat(ligne).slice(-400), limite = plus(jour, -30); suite.forEach((x) => { if (x.jour < limite) delete x.villes; });
  fs.mkdirSync(DOSSIER, { recursive: true }); fs.writeFileSync(path.join(DOSSIER, "dernier.json"), JSON.stringify(m, null, 1) + "\n");
  fs.writeFileSync(fh, "[\n" + suite.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n");
}
module.exports = { note, suspecte, doublons, mesurer, alertes };
if (require.main === module) main();
