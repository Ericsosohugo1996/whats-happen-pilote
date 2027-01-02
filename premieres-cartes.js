// premieres-cartes.js — Paris : les cartes d'« À ne pas manquer ce soir » choisies à l'avance, dans un tout petit fichier (déc. 2026).
// À Paris, le téléphone devait recevoir puis trier plusieurs centaines de sorties avant de montrer la première photo. Ici le robot fait ce tri :
// même règle (nouveau/selection.js), sur le calendrier complet, pour aujourd'hui et demain, et à chaque demi-heure du soir (une sortie commencée s'en va).
// Écrit par split-data.js dans data/premieres/<ville>.json, demandé par data-loader.js, affiché par nouveau/nouveau.js jusqu'à l'arrivée du calendrier.
// Essayé aussi à Lyon : aucun gain, donc Paris seulement. Fichier absent ou jour passé : tout se passe comme avant.
// Pour annuler : dans split-data.js, retirer la ligne « CARTES.ecrire », et supprimer data/premieres.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), REC = require("./recurrence.js");
const VILLES = ["paris"], NOMBRE = 8, MINI = 6;   // l'accueil ne s'ouvre sur « Ce soir » qu'à partir de 6 sorties (openOnTonight, nouveau/nouveau.js)
const HEURES = ["00:00"].concat(["17", "18", "19", "20", "21", "22", "23"].reduce((l, h) => l.concat(h + ":00", h + ":30"), []));
const CHAMPS = ["id", "city", "category", "title", "date", "time", "place", "source", "photo", "photoCredit", "price", "recurring", "dateDebut", "dateFin", "dateEnd", "jours", "periodes", "horaires"];   // et « lim » : la minute après laquelle la carte n'est plus montrée (selection.js)

// la règle du site, lue dans son propre fichier, comme s'il était telle heure de tel jour à Paris
function regle(racine, jour, heure) {
  const min = +heure.slice(0, 2) * 60 + +heure.slice(3);
  const w = { window: { __wzIsoDay: (n) => new Date(Date.parse(jour + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10) }, CITIES: {}, Math, RegExp, String, Object, Array, Date: { now: () => min * 6e4, parse: Date.parse } };
  // l'heure du moment est donnée, sans fuseau
  w.Date = function (t) { this.toLocaleTimeString = () => { const m = Math.max(0, Math.round(t / 6e4)); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }; };
  w.Date.now = () => min * 6e4; w.Date.parse = Date.parse;
  vm.runInNewContext(fs.readFileSync(path.join(racine, "nouveau", "selection.js"), "utf8"), w);
  return w.window.WzSelection;
}
// photos dont une copie réduite est chez nous (photo-cache.js) : marquées, pour que le téléphone demande tout de suite la bonne adresse (data-loader.js)
function copies(racine) { try { return new Set(JSON.parse(fs.readFileSync(path.join(racine, "photos-local", "index.json"), "utf8")).h); } catch (e) { return new Set(); } }
function cle(s) { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return ("00000000" + x.toString(16)).slice(-8); }   // même calcul que data-loader.js
// « Ce soir » : la même définition que window.__wzIsTonight (app.js), relue dans app.js
function ceSoir(racine) {
  const s = fs.readFileSync(path.join(racine, "app.js"), "utf8"), a = s.indexOf("window.__wzIsTonight = window.__wzIsTonight ||"), b = s.indexOf("\n};", a);
  if (a < 0 || b < 0) throw new Error("règle « Ce soir » introuvable dans app.js");
  const w = { window: {} }; vm.runInNewContext(s.slice(a, b + 3), w); return w.window.__wzIsTonight;
}
// comme ongoing-events.js : une sortie de plusieurs jours est datée de son prochain jour d'ouverture
function auJour(e, jour) {
  if (e.date === jour) return e;
  if (!REC.hasRecurrence(e) || REC.nextOpening(e, jour) !== jour) return null;
  const c = Object.assign({}, e, { date: jour });
  if (e.horaires && e.horaires.debut) c.time = e.horaires.debut; else if (!/^(paris-opendata|officiel-ville)$/.test(String(e.source))) c.time = "";
  return c;
}
function preparer(racine, liste, jours) {
  const soir = ceSoir(racine), chezNous = copies(racine), sorties = [], place = new Map(), j = {};
  for (const jour of jours) {
    const l = liste.map((e) => auJour(e, jour)).filter((e) => e && soir(e, jour)), creneaux = [];
    for (const h of HEURES) {
      const S = regle(racine, jour, h), choix = S.choisir(l, "wz-tonight", NOMBRE); if (choix.length < MINI) { creneaux.push([h, []]); continue; }
      const nos = Array.from(choix).map((e) => {
        const k = jour + "|" + e.id; if (!place.has(k)) { const c = {}; CHAMPS.forEach((x) => { if (e[x] !== undefined && e[x] !== "") c[x] = e[x]; }); if (S.titre(e) !== e.title) c.ti = S.titre(e); if (chezNous.has(cle(String(e.photo)))) c.local = 1; if (S.limite(e) !== null) c.lim = S.limite(e); place.set(k, sorties.push(c) - 1); }
        return place.get(k);
      });
      if (!creneaux.length || JSON.stringify(creneaux[creneaux.length - 1][1]) !== JSON.stringify(nos)) creneaux.push([h, nos]);
    }
    j[jour] = creneaux;
  }
  return { j, e: sorties };
}
function ecrire(racine, ville, liste, jourDe) {
  if (!VILLES.includes(ville)) return 0;
  const p = preparer(racine, liste, [jourDe(0), jourDe(1)]), d = path.join(racine, "data", "premieres"), f = path.join(d, ville + ".json"), t = JSON.stringify(p);
  fs.mkdirSync(d, { recursive: true });
  if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== t) fs.writeFileSync(f, t);
  return p.e.length;
}
module.exports = { preparer, ecrire, VILLES, CHAMPS, copies, cle };
