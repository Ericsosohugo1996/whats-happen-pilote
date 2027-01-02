// premieres-villes.js — hors de Paris : les premières cartes d'« À ne pas manquer » choisies à l'avance par le robot (janv. 2027).
// Sur un téléphone lent, la première photo de Lyon ou de Limoges arrivait plus d'une seconde après l'accueil : le téléphone recevait puis triait toutes les sorties de la ville.
// Ici, les vrais fichiers du site (controle-affichage.js) tournent sur les sorties de la ville, à plusieurs heures d'aujourd'hui et de demain : même moment
// (« ce soir », « aujourd'hui »…) que l'accueil, mêmes règles de choix (nouveau/selection.js). Écrit data/premieres/<ville>.json, même format que
// premieres-cartes.js (Paris), avec en plus le moment de chaque créneau. Trop peu de sorties : créneau vide, le téléphone choisit seul, comme avant.
// Petites villes : le moment est choisi en comptant les villes voisines, comme le site ; les cartes préparées sont seulement celles de la ville elle-même
// (le fichier des voisines arrive plus tard : leurs cartes disparaîtraient puis reviendraient).
// Moins de deux sorties à montrer pour ce moment : les plus belles à venir, comme « À ne pas manquer bientôt » de nouveau/nouveau.js. Le créneau porte alors un « 1 » de plus.
// Lancé à part par split-data.js (les fichiers du site ont besoin de l'heure de Paris). Pour annuler : retirer cet appel et vider data/premieres (sauf paris.json).
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const { site } = require("./controle-affichage.js"), { CHAMPS, copies, cle } = require("./premieres-cartes.js"), REC = require("./recurrence.js");
const HEURES = ["00:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "19:30", "21:00"], NOMBRE = 8, MINI = 2;
const MOMENTS = ["wz-tonight", "today", "tomorrow", "wz-weekend"];

function coords(racine) {
  const s = fs.readFileSync(path.join(racine, "app.js"), "utf8"), o = {}; let m;
  const re = /^\s*"?([a-z0-9]+)"?\s*:\s*\{\s*name:\s*"[^"]*",\s*lat:\s*(-?[\d.]+),\s*lng:\s*(-?[\d.]+)/gm;
  while ((m = re.exec(s))) o[m[1]] = [+m[2], +m[3]];
  return o;
}
function km(a, b) {
  const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2;
  return 12742 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
// même ordre que openOnTonight (nouveau/nouveau.js) : le premier moment qui a 6 sorties. Le téléphone suit ce choix dès qu'il montre ces cartes :
// la rangée et la liste parlent toujours du même moment.
const moment = (n) => MOMENTS.find((p) => n[p] >= 6) || ["wz-tonight", "wz-weekend"].find((p) => n[p] >= 3) || "";

// un seul site par heure pour toutes les villes : le charger coûte plus cher que de s'en servir
function horloge(racine, quand) {
  const w = site(racine, [], quand); w.CITIES = {}; w.window = w;
  const serie = /const EN_SERIE = \/(.+)\/i;/.exec(fs.readFileSync(path.join(racine, "app.js"), "utf8")); if (!serie) throw new Error("EN_SERIE introuvable dans app.js"); w.__serie = new RegExp(serie[1], "i");
  // ce que le site fait à l'arrivée des sorties : déjà commencée, ramenée à son prochain jour ; sortie retirée ; même sortie donnée par deux robots
  for (const f of ["ongoing-events.js", "divers-rescue.js", "dedupe.js", "nouveau/selection.js"]) vm.runInContext(fs.readFileSync(path.join(racine, f), "utf8"), w, { filename: f });
  // l'heure ne bouge pas ici : le jour est calculé une fois, pas des centaines de milliers
  const jour = w.__wzIsoDay, connu = new Map(); w.__wzIsoDay = (n) => { const k = n || 0; if (!connu.has(k)) connu.set(k, jour(k)); return connu.get(k); };
  return w;
}
// sorties d'une ville telles que le site les voit ce jour-là (ne dépend pas de l'heure : calculé une fois par jour)
function duJour(w, sorties) {
  // annonces en série, jamais affichées : la règle d'app.js, lue dans app.js
  w.__S = sorties.filter((e) => !w.__serie.test(e.link || "")).map((e) => Object.assign({}, e));
  // dedupe.js refait ses comparaisons quand le nombre de sorties change : deux villes de suite n'ont jamais le même nombre
  if (w.__S.length === w.__avant) w.__S.push({ id: "", title: "", isPlace: true }); w.__avant = w.__S.length;
  const auj = w.__wzIsoDay(0); return vm.runInContext("allEvents()", w).filter((e) => !e.isPlace && !e.isBar && e.date && e.date >= auj);
}
// sorties des villes voisines que le site ajoute à celles d'une petite ville : mêmes règles que __wzNeighbors et __wzConcertsAutour (data-loader.js, app.js)
const musique = (e) => e.category === "Musique" || e.category === "Soirée";
function autour(v, L, C, jour, fin) {
  const ici = C[v]; if (!ici) return [];
  const nc = (l) => l.filter((e) => musique(e) && e.date >= jour && e.date <= fin && !/-12-31$/.test(e.date)).length, proche = (max, ok) => Object.keys(L).filter((k) => k !== v && C[k] && ok(L[k])).map((k) => [k, km(ici, C[k])]).filter((x) => x[1] <= max).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  const nb = L[v].length >= 60 ? [] : proche(45, (l) => l.length >= 60).slice(0, 3), ca = nc(L[v]) >= 10 ? [] : proche(60, (l) => l.length <= 2500 && nc(l) >= 5).slice(0, 2);
  const pres = (e, max) => !e.isPlace && !e.isBar && e.date <= fin && km(ici, [e.lat, e.lng]) <= max;
  return [...new Set(nb.concat(ca))].flatMap((k) => L[k].filter((e) => nb.includes(k) && pres(e, 45) || ca.includes(k) && musique(e) && pres(e, 60)));
}
// proches : les sorties du premier fichier reçu par le téléphone (<ville>.soon.json) ; une carte absente de ce fichier s'en irait
function creneau(w, S, centre, tout, proches) {
  const n = {}, ici = {}; for (const p of MOMENTS) { ici[p] = w.__wzCompte(S, p); n[p] = tout ? w.__wzCompte(tout, p) : ici[p]; }
  const p = moment(n); if (!p || ici[p] < 3) return ["", [], n];   // sous 3, le téléphone choisirait un autre moment (openOnTonight)
  const garde = vm.runInContext("matchesPeriod", w), l = S.filter((e) => garde(e, p)).map((e) => centre && e.lat ? Object.assign({}, e, { distance: km(centre, [e.lat, e.lng]) }) : e);
  const choix = Array.from(w.WzSelection.choisir(l, p, NOMBRE)); return choix.length >= MINI ? [p, choix, n] : (() => {
    // les villes voisines ont de quoi remplir la rangée : le téléphone les attend, des cartes « bientôt » seraient remplacées sous les yeux (Alençon, Évreux)
    if (tout && w.WzSelection.choisir(tout.filter((e) => garde(e, p)).map((e) => centre && e.lat ? Object.assign({}, e, { distance: km(centre, [e.lat, e.lng]) }) : e), p, NOMBRE).length >= MINI) return ["", [], n];
    const s = w.WzSelection, loin = w.__wzIsoDay(30), L = S.filter((e) => e.photo && e.date <= loin && (!proches || proches.has(e.id)) && !s.passee(e)).map((e) => centre && e.lat ? Object.assign({}, e, { distance: km(centre, [e.lat, e.lng]) }) : e);
    const b = choix.concat(Array.from(s.choisir(L, null, NOMBRE)).filter((e) => !choix.some((x) => x.id === e.id))).slice(0, NOMBRE); return b.length < MINI ? ["", [], n] : [p, b, n, 1];
  })();
}
function fabriquer(racine, villes, jours) {
  const C = coords(racine), nos = copies(racine), dos = path.join(racine, "data", "events"), R = {};
  const V = (villes || fs.readdirSync(dos).filter((f) => /^[a-z0-9-]+\.json$/.test(f)).map((f) => f.slice(0, -5))).filter((v) => v !== "paris");
  const L = {}; for (const v of V) { try { L[v] = JSON.parse(fs.readFileSync(path.join(dos, v + ".json"), "utf8")); } catch (e) { L[v] = []; } R[v] = { j: {}, e: [] }; }
  const T = Object.assign({}, L); for (const f of fs.readdirSync(dos)) { const k = (/^([a-z0-9-]+)\.json$/.exec(f) || [])[1]; if (k && !T[k]) try { T[k] = JSON.parse(fs.readFileSync(path.join(dos, f), "utf8")); } catch (e) {} }
  const place = {}, P = {}; for (const v of V) { try { P[v] = new Set(JSON.parse(fs.readFileSync(path.join(dos, v + ".soon.json"), "utf8")).map((e) => e.id)); } catch (e) {} }
  for (const jour of jours) { const vues = {}, avec = {}, fin = new Date(Date.parse(jour) + 30 * 864e5).toISOString().slice(0, 10); for (const h of HEURES) {
    const w = horloge(racine, jour + "T" + h + ":00");
    for (const v of V) {
      const r = R[v], J = r.j[jour] = r.j[jour] || [], x = creneau(w, vues[v] = vues[v] || duJour(w, L[v]), C[v], avec[v] = avec[v] === undefined ? ((a) => a.length ? duJour(w, L[v].concat(a)) : null)(autour(v, T, C, jour, fin)) : avec[v], P[v]);
      const ids = x[1].map((e) => {
        const k = v + "|" + e.date + "|" + e.id; if (place[k] === undefined) {
          const c = {}; CHAMPS.forEach((f) => { if (e[f] !== undefined && e[f] !== "") c[f] = e[f]; });
          const ti = w.WzSelection.titre(e); if (ti !== e.title) c.ti = ti; if (e.distance != null) c.distance = Math.round(e.distance * 10) / 10; if (nos.has(cle(String(e.photo)))) c.local = 1;
          const lim = w.WzSelection.limite(e); if (lim !== null && e.date === jour) c.lim = lim; place[k] = r.e.push(c) - 1;
        }
        return place[k];
      }), d = J[J.length - 1];
      if (!d || JSON.stringify([d[1], d[2], d[3]]) !== JSON.stringify([ids, x[0], x[3]])) J.push(x[3] ? [h, ids, x[0], 1] : [h, ids, x[0]]);
    }
  } }
  return R;
}
function ecrire(racine) {
  const R = fabriquer(racine, null, [REC.parisToday(0), REC.parisToday(1)]), d = path.join(racine, "data", "premieres"); let n = 0, pretes = 0; fs.mkdirSync(d, { recursive: true });
  for (const v of Object.keys(R)) { const f = path.join(d, v + ".json"), t = JSON.stringify(R[v]); if (R[v].e.length) pretes++; if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== t) { fs.writeFileSync(f, t); n++; } }
  return { villes: Object.keys(R).length, avecCartes: pretes, change: n };
}
module.exports = { fabriquer, moment, coords, duJour, creneau, horloge };
if (require.main === module) console.log("premières cartes des villes :", JSON.stringify(ecrire(__dirname)));
