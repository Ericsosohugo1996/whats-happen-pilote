// doublons.js — doublons que le premier tri de split-data.js laisse passer (déc. 2026).
//  - même sortie, titres différents : « Forever » / « Forever - Tribute To Michael Jackson », « Bertrand Belin » / « Bertrand Belin, Tournée »
//  - même salle placée à deux endroits par deux robots (« Le Cepac Silo » à 1,2 km d'écart)
//  - même sortie rangée dans deux villes voisines (Zénith de Paris : « paris » et « bobigny »)
// Avant, une partie seulement était cachée, et seulement dans l'appli (dedupe.js) : les pages lues par Google gardaient les doublons.
// Règle : même jour ET même heure connue des deux côtés, même lieu, et tous les mots du titre court dans le titre long.
// Dans le doute, on garde les deux. Une fiche de plusieurs jours n'est retirée que si l'autre montre tous ses jours. L'identifiant retiré va dans « anciensIds » (favoris et liens partagés protégés).
// Pour annuler : retirer la ligne « doublons.js » de split-data.js.
"use strict";
const REC = require("./recurrence.js"), { joursDe } = require("./representations.js");
const memo = new Map();
const mots = (s) => { let v = memo.get(s); if (v === undefined) { v = String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&amp;/g, " ").replace(/[^a-z0-9#]+/g, " ").trim(); memo.set(s, v); } return v; };
const set = (t) => new Set(String(t).split(" "));
const VIDES = set("le la les de du des d l un une et a au aux en sur pour par avec chez dans qui que qu est son sa ses s c n the of and in at on to by tournee tour 2026 2027 2028");
// mots qui ne suffisent pas à reconnaître une sortie
const GENERIQUES = set("marche marches noel exposition expo concert concerts spectacle spectacles theatre visite visites guidee guidees libre festival soiree soirees nouvel an reveillon saint sylvestre new year eve nye atelier ateliers stage cours initiation jazz musique live show club party dj set session cie compagnie groupe edition nuit nuits fete journee conference rencontre projection film cine cinema danse ballet opera cirque humour comedie comedy impro match loto quiz bal karaoke blind test famille enfants jeune public adultes ados bebe contes conte lecture lectures heure histoires vernissage finissage animation animations illuminations programme saison vacances decouverte balade rando randonnee messe village place salle maison centre culturel mediatheque bibliotheque musee janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre janv fevr dec lundi mardi mercredi jeudi vendredi samedi dimanche soir matin 1ere premiere partie one man woman stages loisirs histoire menu diner hip hop rnb rap rock techno house electro afro afrobeat latino salsa disco shatta biggest grande best of crew guest guests friends");
const FORMULE = /\b(packages?|packs?|vip|meet greet|abonnements?|pass|parking|navette|croisiere|boat)\b/;
const VARIANTE = /\b(avant premiere|vernissage|finissage|rencontre|dedicace|visite|atelier|stage|initiation|masterclass|conference|before|after|afterparty|brunch|diner|dejeuner|menu|audiodescription|version|vf|vo|vost|lsf|scolaires?|bord de scene|repetition)\b/g;
const HEURE = (e) => String(e.time || "").slice(0, 5);
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };

function sansDates(titre) {
  return String(titre || "").replace(/\b\d{1,2}[./]\d{1,2}([./]\d{2,4})?\b(?!\s*ans)/g, " ").replace(/\b\d{1,2}(er)?\s+(janv|f[ée]vr?|mars|avril|mai|juin|juil|ao[uû]t|sept|oct|nov|d[ée]c)[a-zé]*\.?(\s+\d{4})?/gi, " ").replace(/\b\d{1,2}\s?h\s?(\d{2})?\b/gi, " ");
}
const nomLieu = (e) => mots(String(e.place || "").split(",")[0]).split(" ").filter((w) => w.length > 2 && !VIDES.has(w) && !/^\d+$/.test(w));
function fiche(e, i) {
  const t = mots(sansDates(e.title)), lieu = new Set(mots(String(e.place || "")).split(" ").concat(mots(e.city).split(" ")));
  const tous = t.split(" ").filter((w) => w && !VIDES.has(w));
  return { e, i, t, tous: new Set(tous), lieu, nom: new Set(nomLieu(e)), nums: tous.filter((w) => /\d/.test(w) && !lieu.has(w)).sort().join(" "), var: (t.match(VARIANTE) || []).sort().join(" "), bruts: mots(e.title) };
}
// mots propres à la sortie : ni la salle, ni la ville, ni un mot passe-partout
const propres = (f, autre) => [...f.tous].filter((w) => !f.lieu.has(w) && !autre.lieu.has(w) && !GENERIQUES.has(w) && w.length > 1);

function memeSortie(a, b) {
  const ha = HEURE(a.e), hb = HEURE(b.e);
  if (!ha || ha !== hb || ha === "00:00") return false;
  if (FORMULE.test(a.bruts) !== FORMULE.test(b.bruts) || a.nums !== b.nums || a.var !== b.var) return false;
  const d = km(+a.e.lat, +a.e.lng, +b.e.lat, +b.e.lng);
  let commun = 0; for (const w of a.nom) if (b.nom.has(w)) commun++;
  const petit = Math.min(a.nom.size, b.nom.size), memeSalle = petit > 0 && commun / petit >= 0.6 && commun >= Math.min(2, petit);
  if (!(d <= 0.4 || (d <= 2 && memeSalle))) return false;
  // chaque titre nomme sa propre salle : « … Crèche Convention » / « … Crèche Versailles » sont deux sorties
  const saSalle = (x, y) => [...x.tous].some((w) => w.length > 2 && !GENERIQUES.has(w) && x.lieu.has(w) && !y.lieu.has(w) && !y.tous.has(w));
  if (saSalle(a, b) && saSalle(b, a)) return false;
  const unRobot = a.e.source === b.e.source;
  if (unRobot && !memeSalle && d > 0.05) return false;
  const pa = propres(a, b), pb = propres(b, a);
  if (!pa.length || !pb.length) return false;
  const [court, long, fc, fl] = pa.length <= pb.length ? [pa, pb, a, b] : [pb, pa, b, a];
  if (!court.every((w) => fl.tous.has(w))) return false;
  // un seul mot distinctif : il doit ouvrir les deux titres (« Forever » / « Forever - Tribute To… »)
  if (court.length === 1 && long.length > 1) return court[0].length >= 4 && fl.t.startsWith(fc.t.split(" ").filter((w) => !GENERIQUES.has(w)).join(" ")) && (memeSalle || d <= 0.1);
  // « Un Noël à Pornic » n'est pas « Patinoire / Un Noël à Pornic » : le titre court doit couvrir au moins le tiers du long, ou l'ouvrir
  return court.length / long.length >= (unRobot ? 0.67 : 0.5) || fl.t.startsWith(fc.t);
}
function score(e) {
  const p = String(e.price || "");
  return (e.photo && !e.photoGeneric ? 4 : 0) + (e.link || e.ticket ? 2 : 0) + (/\d ?(€|eur)|gratuit/i.test(p) ? 1 : 0) + (/ticketmaster|shotgun/.test(e.source) ? 1 : 0) + Math.min(String(e.description || "").length, 400) / 400;
}
const couvre = (k, p) => joursDe(p).every((d) => REC.isOpenOn(k, d));
function retirerDoublons(items, o) {
  const jours = new Map(), retires = new Set(), paires = [], n = { memeVille: 0, villesVoisines: 0, datesDifferentes: 0 };
  items.forEach((e, i) => { if (e.isPlace || !e.date || !HEURE(e) || !isFinite(+e.lat) || !+e.lat) return; const k = e.date + "|" + HEURE(e); if (!jours.has(k)) jours.set(k, []); jours.get(k).push(fiche(e, i)); });
  for (const l of jours.values()) {
    if (l.length < 2) continue;
    // cases d'environ 3 km : on ne compare que les sorties voisines
    const cases = new Map();
    for (const f of l) {
      const x = Math.floor(+f.e.lat * 35), y = Math.floor(+f.e.lng * 25);
      for (let i = -1; i <= 1 && !retires.has(f.e); i++) for (let j = -1; j <= 1 && !retires.has(f.e); j++) for (const g of cases.get((x + i) + "," + (y + j)) || []) {
        if (retires.has(g.e) || !memeSortie(f, g)) continue;
        let [k, p] = score(f.e) > score(g.e) ? [f.e, g.e] : [g.e, f.e];
        // sortie de plusieurs jours : on ne retire une fiche que si l'autre montre tous ses jours (aucune date perdue)
        if (!couvre(k, p)) { if (!couvre(p, k)) { n.datesDifferentes++; continue; } [k, p] = [p, k]; }
        if (k.city !== p.city) { n.villesVoisines++; if (/\b75\d{3}\b/.test(k.place + " " + p.place) && (k.city === "paris" || p.city === "paris")) k.city = "paris"; } else n.memeVille++;
        if (!k.time && p.time) k.time = p.time;
        if (!k.link && p.link) k.link = p.link;
        if (!k.photo && p.photo) { k.photo = p.photo; if (p.photoCredit) k.photoCredit = p.photoCredit; }
        o.rememberOldId(k, p); retires.add(p); paires.push([k, p]);
        if (p === f.e) break;
      }
      if (!retires.has(f.e)) { const c = x + "," + y; if (!cases.has(c)) cases.set(c, []); cases.get(c).push(f); }
    }
  }
  return { items: retires.size ? items.filter((e) => !retires.has(e)) : items, n, paires };
}
module.exports = { retirerDoublons, memeSortie: (a, b) => memeSortie(fiche(a, 0), fiche(b, 1)) };
