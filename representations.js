// representations.js — un spectacle joué plusieurs fois = une fiche avec TOUS ses jours (et non une seule date, ni cent fiches).
// Utilisé par les robots (ticketmaster-sync.js, openagenda-sync.js, openagenda-en-cours.js) et par split-data.js.
// Règle d'or : l'heure affichée doit être vraie quel que soit le jour choisi. Une fiche ne réunit donc que des jours
// qui ont EXACTEMENT les mêmes horaires ; si l'horaire change (dimanche à 16 h), c'est une autre fiche.
// Les champs écrits sont ceux de recurrence.js (dateDebut, dateFin, periodes, jours, horaires), déjà compris par l'appli.
"use strict";
const REC = require("./recurrence.js");
const MIN_JOURS = 4;        // à partir de 4 jours de représentation, on réunit ; en dessous, une fiche par date comme avant
const MAX_ANCIENS = 80;
const RECUR = ["dateDebut", "dateFin", "dateEnd", "periodes", "jours"];

// liste exacte de jours -> champs de recurrence.js (aucun jour ajouté, aucun jour perdu)
function champs(jours) {
  const dates = [...new Set(jours)].sort(), a = dates[0], b = dates[dates.length - 1];
  const out = { date: a };
  if (a === b) return out;
  out.dateDebut = a; out.dateFin = out.dateEnd = b;
  const set = new Set(dates), sem = [...new Set(dates.map(REC.dow))].sort((x, y) => x - y), periodes = REC.compress(dates);
  if (periodes.length === 1) return out;
  let regulier = sem.length < 7;
  for (let d = a; regulier && d <= b; d = REC.addDays(d, 1)) if (sem.includes(REC.dow(d)) && !set.has(d)) regulier = false;
  if (regulier) out.jours = sem; else out.periodes = periodes;
  return out;
}
const hash = (s) => { let h = 5381; for (const c of String(s)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
const hTxt = (h) => { const [a, b] = h.split(":"); return +a + " h" + (b === "00" ? "" : " " + b); };

// fiches d'une billetterie (une par séance) -> fiches réunies. ancien : fichier de la veille (identifiants déjà publiés)
function reunir(items, fold, ancien) {
  const prev = new Map((ancien || []).map((e) => [e.id, e]));
  const nom = (e) => fold(e.title).replace(/[^a-z0-9]+/g, " ").trim() + "|" + (+e.lat).toFixed(3) + "|" + (+e.lng).toFixed(3);
  const spectacles = new Map();
  for (const e of items) { const k = nom(e); if (!spectacles.has(k)) spectacles.set(k, []); spectacles.get(k).push(e); }
  const out = []; let reunies = 0, fiches = 0;
  for (const [k, l] of spectacles) {
    const parJour = new Map();
    for (const e of l) { if (!parJour.has(e.date)) parJour.set(e.date, []); parJour.get(e.date).push(e); }
    // jours qui ont exactement les mêmes horaires
    const groupes = new Map();
    for (const [d, s] of parJour) {
      s.sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
      const h = [...new Set(s.map((e) => e.time || ""))].join("+");
      if (!groupes.has(h)) groupes.set(h, new Map()); groupes.get(h).set(d, s);
    }
    for (const [h, jours] of groupes) {
      const id = "tms-" + hash(k) + "-" + h.replace(/[^0-9]+/g, ""), avant = prev.get(id);
      if (!avant && (parJour.size < MIN_JOURS || jours.size < 2)) { for (const s of jours.values()) out.push(...s); continue; }
      const dates = [...jours.keys()].sort(), base = jours.get(dates[0])[0], toutes = [...jours.values()].flat();
      const o = Object.assign({}, base, { id }, champs(dates));
      const heures = h.split("+").filter(Boolean);
      if (heures.length && base.time) o.horaires = { debut: base.time };
      if (heures.length > 1) o.description = "Séances à " + heures.map(hTxt).join(heures.length > 2 ? ", " : " et ") + ". " + (base.description || "");
      o.createdAt = Math.min(...toutes.map((e) => +e.createdAt || Date.now()), avant && +avant.createdAt || Infinity);
      // un favori posé sur une ancienne fiche « une séance » retrouve la fiche réunie
      const vieux = new Set(avant && avant.anciensIds || []);
      for (const e of toutes) if (prev.has(e.id)) vieux.add(e.id);
      if (vieux.size) o.anciensIds = [...vieux].slice(-MAX_ANCIENS);
      out.push(o); fiches++; reunies += toutes.length;
    }
  }
  return { items: out, seances: reunies, fiches };
}

// une sortie dont on connaît toutes les séances -> 1 fiche par horaire de début. o : la fiche telle qu'avant (premier jour).
// seances : [{ d, t, et }] à venir, jour et heure du lieu. libre(jour) : faux si une autre source montre déjà la sortie ce jour-là.
function etaler(o, seances, libre) {
  const parJour = new Map();
  for (const s of seances) { const x = parJour.get(s.d); if (!x || s.t < x.t) parJour.set(s.d, s); }
  const groupes = new Map([[o.time || "", [[o.date, o.horaires && o.horaires.fin || (parJour.get(o.date) || {}).et || ""]]]]);
  const net = (t) => (t >= "06:00" ? t : t === "00:00" ? "" : t);
  for (const [d, s] of parJour) {
    if (d <= o.date || (libre && !libre(d))) continue;
    const h = net(s.t); if (!groupes.has(h)) groupes.set(h, []);
    groupes.get(h).push([d, s.et || ""]);
  }
  // plus de 3 horaires différents : on ne multiplie pas les fiches ; les autres jours sont montrés sans heure
  if (groupes.size > 4) {
    const reste = []; for (const [h, l] of [...groupes]) if (h !== (o.time || "")) { reste.push(...l); groupes.delete(h); }
    groupes.set("", (groupes.get("") || []).concat(reste));
  }
  const out = [];
  for (const [h, l] of groupes) {
    const principale = h === (o.time || "");
    const c = Object.assign({}, o); for (const k of RECUR) delete c[k];
    Object.assign(c, champs(l.map((x) => x[0])), { time: h });
    if (!principale) c.id = o.id + "-h" + (h.replace(":", "") || "x");
    delete c.horaires;
    if (c.dateFin && h) { const fins = new Set(l.map((x) => x[1])), f = [...fins][0]; c.horaires = fins.size === 1 && f > h && f < "23:55" ? { debut: h, fin: f } : { debut: h }; }
    out.push(c);
  }
  return out;
}

// jours d'ouverture à venir d'une fiche
function joursDe(e, max) {
  const r = REC.ranges(e); if (!r) return e.date ? [e.date] : [];
  const out = [];
  for (const [a, b] of r) for (let d = a > e.date ? a : e.date, n = 0; d <= b && n < (max || 400); d = REC.addDays(d, 1), n++) if (REC.isOpenOn(e, d)) out.push(d);
  return out;
}
// e serait retirée comme doublon de « gardee » : on ne retire que les jours déjà montrés par celle-ci. Avant, une sortie de
// trois semaines disparaissait en entier parce qu'une autre fiche annonçait UN de ses jours. Rend null s'il ne reste rien.
function resteDe(e, gardee) {
  if (!e.dateFin || !gardee) return null;
  const l = joursDe(e), reste = l.filter((d) => !REC.isOpenOn(gardee, d));
  if (!reste.length || reste.length === l.length) return null;
  const c = Object.assign({}, e);
  for (const k of RECUR) delete c[k];
  Object.assign(c, champs(reste));
  if (!(c.horaires && c.horaires.debut)) c.time = ""; // l'heure d'un autre jour n'est pas sûre
  return c;
}

// split-data.js : une billetterie montre le spectacle à toutes ses dates ; les fiches des autres sources pour ces mêmes dates sont des doublons
function sansDoublons(items, voisins, fold, rememberOldId) {
  const billets = items.filter((e) => /^tms-/.test(String(e.id)));
  if (!billets.length) return { items, n: 0 };
  const cherche = voisins(fold, billets, () => null), jeter = new Set();
  for (const e of items) {
    if (e.source === "ticketmaster" || !e.date || !isFinite(+e.lat) || !e.title) continue;
    if (!["Spectacles", "Musique", "Famille", "Divers", "Festival", "Soirée"].includes(e.category)) continue;
    const t = e.time && e.time !== "00:00" ? e.time : "", r = REC.ranges(e), jours = joursDe(e, 60);
    const memes = cherche({ title: e.title, lat: +e.lat, lng: +e.lng, place: e.place || "" }); if (!memes.length) continue;
    // un seul jour : l'heure doit concorder ; plusieurs jours : tous les jours doivent être couverts (on ne perd jamais une date)
    const pris = (d) => memes.find((m) => REC.isOpenOn(m, d) && (r || !t || !m.time || String(m.description).includes("Séances à") || m.time === t));
    if (!jours.length || !jours.every(pris)) continue;
    const m = pris(jours[0]); jeter.add(e); rememberOldId(m, e);
    if (!m.photo && e.photo) { m.photo = e.photo; m.photoCredit = e.photoCredit; }
  }
  return { items: items.filter((e) => !jeter.has(e)), n: jeter.size };
}
// même titre exact, même endroit (300 m), même jour et même heure (ou heure inconnue d'un côté) sur deux fiches : le jour n'est
// gardé que sur une. Une fiche n'est retirée que s'il ne lui reste aucun jour à elle ; aucune date n'est jamais perdue.
function sansRepetition(items, fold, rememberOldId) {
  const groupes = new Map(), pos = (e) => isFinite(+e.lat) && isFinite(+e.lng) && (+e.lat || +e.lng);
  items.forEach((e, i) => { if (!e.date || !pos(e)) return; const k = e.city + "|" + fold(e.title).replace(/[^a-z0-9]+/g, " ").trim(); if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(i); });
  const sortie = items.slice(); let retirees = 0, raccourcies = 0;
  const h = (e) => (e.time && e.time !== "00:00" ? e.time : ""), pres = (a, b) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180)) * 111 < 0.3;
  const plusieurs = (e) => /Séances à/.test(String(e.description || ""));
  for (const l of groupes.values()) {
    if (l.length < 2 || !l.some((i) => items[i].dateFin)) continue; // que des fiches d'un seul jour : déjà traitées plus haut
    const note = (e) => (h(e) ? 8 : 0) + (/^tms-/.test(e.id) ? 4 : 0) + (e.dateFin ? 2 : 0) + (e.photo && !e.photoGeneric ? 1 : 0);
    const tri = l.slice().sort((a, b) => note(items[b]) - note(items[a]) || a - b), gardees = [];
    for (const i of tri) {
      const e = items[i], jours = joursDe(e), voisines = gardees.filter((g) => pres(g.e, e)); let par = null;
      const reste = jours.filter((d) => { const g = voisines.find((x) => x.jours.has(d) && (!h(e) || !h(x.e) || h(x.e) === h(e) || plusieurs(x.e))); if (g) par = g.e; return !g; });
      if (!jours.length || reste.length === jours.length) { gardees.push({ e, jours: new Set(jours) }); continue; }
      if (!reste.length) { rememberOldId(par, e); sortie[i] = null; retirees++; continue; }
      const c = Object.assign({}, e); for (const k of RECUR) delete c[k]; Object.assign(c, champs(reste));
      if (c.date !== e.date && !(c.horaires && c.horaires.debut)) c.time = "";
      sortie[i] = c; raccourcies++; gardees.push({ e: c, jours: new Set(reste) });
    }
  }
  return { items: sortie.filter(Boolean), retirees, raccourcies };
}
// une source en panne peut répondre à moitié : on ne remplace pas un fichier complet par un fichier nettement plus pauvre.
// On compte les jours de sortie de demain à dans 60 jours. L'ancien fichier se vide de jour en jour : une vraie baisse durable finit
// donc toujours par être acceptée, et le gardien (gardien-nombre.js) prévient dès le premier refus.
function tropPauvre(fichier, neuf, part, log, maintenant) {
  let ancien; try { ancien = JSON.parse(require("fs").readFileSync(fichier, "utf8")); } catch (e) { return false; }
  const auj = new Date(maintenant || Date.now()).toISOString().slice(0, 10), fin = REC.addDays(auj, 60);
  const jours = (l) => l.reduce((n, e) => n + joursDe(e).filter((d) => d > auj && d <= fin).length, 0), a = jours(ancien), b = jours(neuf);
  if (b >= a * part) return false;
  log("Lecture incomplète (" + b + " jours de sortie au lieu de " + a + ") : ancien fichier conservé."); return true;
}
module.exports = { tropPauvre, sansRepetition, champs, reunir, etaler, sansDoublons, joursDe, resteDe, MIN_JOURS };
