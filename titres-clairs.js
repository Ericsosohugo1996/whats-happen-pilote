// titres-clairs.js — titres trop vagues complétés par la commune, dans les pages Google (déc. 2026). Utilisé par city-pages.js et sortie-pages.js.
// Problème : des centaines de fiches s'appellent seulement « Marché » ou « Loto », et Google lisait « Marché – Strasbourg » pour un marché de Kilstett.
// Règle : on n'ajoute que la commune écrite par la source (DATAtourisme : « adresse, Commune »), si elle existe dans la liste officielle des communes.
// Rien n'est deviné : commune absente ou douteuse = titre inchangé. Ni les données des robots ni les adresses des pages ne changent.
// Pour annuler : retirer les lignes « TITRES » de city-pages.js et de sortie-pages.js, et écrire e.title à la place de TITRES.clair(e).
"use strict";
const fs = require("fs"), path = require("path");
const cle = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
const MOT = "marches?|brocantes?|vide greniers?|vide dressing|lotos?|concerts?|expositions?|spectacles?|theatre|bal|the dansant|repas dansant|soiree dansante|bourse aux jouets|reveillon|visite guidee|karaoke";
const SUITE = "hebdomadaires?|traditionnels?|alimentaires?|provencal|provencaux|nocturnes?|couverts?|bio|(?:de|des) producteurs(?: locaux)?|du terroir|de noel|du nouvel an|du (?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: matin| soir)?";
const VAGUE = new RegExp("^(?:(?:le|les|un|petit|grand|super) )*(?:" + MOT + ")(?: (?:" + SUITE + "))*$");
let noms = null;
function connue(c) {
  if (!noms) { noms = new Set(); try { for (const x of JSON.parse(fs.readFileSync(path.join(__dirname, "communes.json"), "utf8"))) noms.add(cle(x[0])); } catch (e) {} }
  const k = cle(c); return noms.has(k) || noms.has(k.replace(/^(le|la|les|l) /, ""));   // communes.json écrit « Ciotat » pour La Ciotat
}
// commune à ajouter, ou "" si le titre se suffit ou si la commune n'est pas sûre
function commune(e) {
  if (!e || e.source !== "datatourisme" || !VAGUE.test(cle(e.title))) return "";
  const p = String(e.place || "").split(","); if (p.length < 2) return "";
  const c = p[p.length - 1].trim().replace(/\s+\d+(?:er|e|ème) arrondissement$/i, "");
  return c && !/\d/.test(c) && connue(c) ? c : "";
}
const clair = (e) => { const c = commune(e), t = String((e && e.title) || ""); return c ? t.trim() + " – " + c : t; };
// sortie complète : l'organisateur l'écrit dans le titre. Même règle que dans l'appli (nouveau/selection.js), comparée par tests/prix-justes.test.js.
const COMPLET = /^[^a-z0-9]*(complet|sold ?out)\b\s*([-–—:!|\])]|$)|[-–—:|(\[!]\s*(complet|sold ?out)[\s!.)\]]*$/;
const complet = (e) => { const t = String((e && e.title) || ""), f = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); return COMPLET.test(f) || /\sCOMPLET[\s!]*$/.test(t) && !/^[^a-zà-ÿ]*$/.test(t); };
module.exports = { clair, commune, complet };
