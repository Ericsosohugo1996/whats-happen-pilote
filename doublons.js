// doublons.js — doublons que le premier tri de split-data.js laisse passer (déc. 2026).
//  - même sortie, titres différents : « Forever » / « Forever - Tribute To Michael Jackson », « Bertrand Belin » / « Bertrand Belin, Tournée »
//  - même salle placée à deux endroits par deux robots (« Le Cepac Silo » à 1,2 km d'écart)
//  - même sortie rangée dans deux villes voisines (Zénith de Paris : « paris » et « bobigny »)
// Avant, une partie seulement était cachée, et seulement dans l'appli (dedupe.js) : les pages lues par Google gardaient les doublons.
// Règle : même jour ET même heure connue des deux côtés, même lieu, et tous les mots du titre court dans le titre long.
//  - deux robots, l'un sans l'heure (« Mouchette sauve Noël »), ou avec un chiffre ou un mot en plus (« Celtic Legends – 25th Anniversary »)
//    pour ceux-là : au moins deux mots propres à la sortie, tous présents dans l'autre titre, et la même salle
// Dans le doute, on garde les deux. Une fiche de plusieurs jours n'est retirée que si l'autre montre tous ses jours. L'identifiant retiré va dans « anciensIds » (favoris et liens partagés protégés).
// Pour annuler : retirer la ligne « doublons.js » de split-data.js.
"use strict";
const REC = require("./recurrence.js"), { joursDe, champs } = require("./representations.js");
const memo = new Map();
const mots = (s) => { let v = memo.get(s); if (v === undefined) { v = String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&amp;/g, " ").replace(/[^a-z0-9#]+/g, " ").trim(); memo.set(s, v); } return v; };
const set = (t) => new Set(String(t).split(" "));
const VIDES = set("le la les de du des d l un une et a au aux en sur pour par avec chez dans qui que qu est son sa ses s c n the of and in at on to by tournee tour 2026 2027 2028");
// mots qui ne suffisent pas à reconnaître une sortie
const GENERIQUES = set("marche marches noel exposition expo concert concerts spectacle spectacles theatre visite visites guidee guidees libre festival soiree soirees nouvel an reveillon saint sylvestre new year eve nye atelier ateliers stage cours initiation jazz musique live show club party dj set session cie compagnie groupe edition nuit nuits fete journee conference rencontre projection film cine cinema danse ballet opera cirque humour comedie comedy impro match loto quiz bal karaoke blind test famille enfants jeune public adultes ados bebe contes conte lecture lectures heure histoires vernissage finissage animation animations illuminations programme saison vacances decouverte balade rando randonnee messe village place salle maison centre culturel mediatheque bibliotheque musee janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre janv fevr dec lundi mardi mercredi jeudi vendredi samedi dimanche soir matin 1ere premiere partie one man woman stages loisirs histoire menu diner hip hop rnb rap rock techno house electro afro afrobeat latino salsa disco shatta biggest grande best of crew guest guests friends");
const FORMULE = /\b(packages?|packs?|vip|meet greet|abonnements?|pass|parking|navette|croisiere|boat)\b/;
const VARIANTE = /\b(avant premiere|vernissage|finissage|rencontre|dedicace|visite|ateliers?|stages?|initiation|masterclass|conference|before|after|afterparty|brunch|diner|dejeuner|menu|audiodescription|version|vf|vo|vost|lsf|scolaires?|bord de scene|repetition)\b/g;
const SAISON = /\bsaison 20\d\d\s?[/-]\s?(20)?\d\d\b/i;
// Ticketmaster écrit « 00:00 » quand il ne connaît pas l'heure (« Laurent Voulzy ») ; ailleurs, minuit est une vraie heure
const HEURE = (e) => { const h = String(e.time || "").slice(0, 5); return h === "00:00" && e.source === "ticketmaster" ? "" : h; };
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };

function sansDates(titre) {
  // « Le Bourgeois Gentilhomme de Molière » / « Le Bourgeois Gentilhomme (Avec Jean-Paul Rouve) » : l'auteur, en fin de titre, ne distingue pas deux sorties
  return String(titre || "").replace(/\s+(de|d')\s*(moli[eè]re|shakespeare|feydeau|marivaux|victor hugo)\s*$/i, "").replace(/\b\d{1,2}[./]\d{1,2}([./]\d{2,4})?\b(?!\s*ans)/g, " ").replace(/\b\d{1,2}(er)?\s+(janv|f[ée]vr?|mars|avril|mai|juin|juil|ao[uû]t|sept|oct|nov|d[ée]c)[a-zé]*\.?(\s+\d{4})?/gi, " ").replace(/\b\d{1,2}\s?h\s?(\d{2})?\b/gi, " ");
}
const nomLieu = (e) => mots(String(e.place || "").split(",")[0]).split(" ").filter((w) => w.length > 2 && !VIDES.has(w) && !/^\d+$/.test(w));
function fiche(e, i) {
  const t = mots(sansDates(e.title)), lieu = new Set(mots(String(e.place || "")).split(" ").concat(mots(e.city).split(" ")));
  const tous = t.split(" ").filter((w) => w && !VIDES.has(w));
  return { e, i, t, tous: new Set(tous), lieu, nom: new Set(nomLieu(e)), nums: tous.filter((w) => /\d/.test(w) && !lieu.has(w)).sort().join(" "), var: (t.match(VARIANTE) || []).filter((w) => !(/^ateliers?$/.test(w) && /\bl ateliers?\b/.test(t) && lieu.has(w))).sort().join(" "), bruts: mots(e.title) };
}
// mots propres à la sortie : ni la salle, ni la ville, ni un mot passe-partout
const propres = (f, autre) => [...f.tous].filter((w) => !f.lieu.has(w) && !autre.lieu.has(w) && !GENERIQUES.has(w) && w.length > 1);

// 31 décembre : une salle n'a qu'un réveillon qui commence à cette minute. Le titre passe-partout (« Réveillon de la Saint-Sylvestre »)
// est donc la même soirée que l'autre titre de réveillon de la même salle, ou de la même adresse au numéro près.
const REVEILLON = /\b(reveillons?|sylvestre|nouvel an|jour de l an|new years?|nye)\b/, A_PART = /\b(kids|enfants?|ados|famil\w+|services?|etage|salon)\b/;
// « 45-47 rue La Boétie » : 45 et 47 ; un numéro collé à un nom de voie, jamais un code postal
const numeros = (e) => { const m = /\b((?:\d{1,4} )+)(?:bis |ter )?(?:rue|r|avenue|av|place|boulevard|bd|chemin|route|quai|allee|impasse|esplanade|cours) /.exec(mots(e.place)); return m ? m[1].trim().split(" ") : []; };
const voie = (e) => ((/\b\d{1,4} (?:bis |ter )?((?:rue|avenue|place|boulevard|chemin|route|quai|allee|impasse|esplanade|cours) \w+(?: \w+)?)/.exec(mots(e.place)) || [])[1] || "");
// « TMP, 40 rue principale » / « Theatre Musical, 40 rue Principale » : même numéro, même rue, à moins de 300 m
const memeAdresse = (a, b, d) => { const x = numeros(a), y = numeros(b), v = voie(a).split(" ").slice(0, 2).join(" "); return d <= 0.3 && v.length > 8 && v === voie(b).split(" ").slice(0, 2).join(" ") && !/ (de|du|des|la|le|les|l|d)$/.test(v) && x.some((n) => y.includes(n)); };
const montant = (e) => { const m = /(\d+(?:[.,]\d+)?) ?(?:€|eur)/i.exec(String(e.price || "")); return m ? +m[1].replace(",", ".") : 0; };
function memeReveillon(a, b, d, memeSalle, pa, pb) {
  if (String(a.e.date).slice(5) !== "12-31" || a.e.date !== b.e.date || HEURE(a.e) !== HEURE(b.e) || HEURE(a.e) < "17:00") return false;
  if (!REVEILLON.test(a.bruts) || !REVEILLON.test(b.bruts) || A_PART.test(a.bruts) !== A_PART.test(b.bruts) || (pa.length && pb.length)) return false;
  const x = numeros(a.e), y = numeros(b.e), pxa = montant(a.e), pxb = montant(b.e), memeNumero = x.some((v) => y.includes(v));
  if (x.length && y.length && !memeNumero) return false;   // « Comedy Club, 59 rue de Rome » n'est pas « Garage Comedy Club, 15 rue… »
  if (pxa && pxb && Math.abs(pxa - pxb) > 0.1 * Math.max(pxa, pxb)) return false;   // deux prix différents : deux formules, on garde les deux
  // un même robot qui publie deux titres différents parle le plus souvent de deux soirées
  if (a.e.source === b.e.source && (/shotgun/i.test(a.e.source) || ((pa.length || pb.length) && (!pxa || pxa !== pxb)))) return false;
  return (memeSalle && d <= 1) || (memeNumero && !!voie(a.e) && voie(a.e) === voie(b.e) && d <= 0.3);
}
// OpenAgenda relaie deux billetteries (Fnac Spectacles et See Tickets) qui vendent la même soirée : comme deux robots différents
const billetterie = (e) => ((/openagenda\.com\/(fnac-spectacles|seeticket)\//.exec(String(e.link || "")) || [])[1] || "");
function memeSortie(a, b) {
  const ba = billetterie(a.e), bb = billetterie(b.e), deuxBilletteries = !!ba && !!bb && ba !== bb;
  const ha = HEURE(a.e), hb = HEURE(b.e), unRobot = a.e.source === b.e.source && !deuxBilletteries, sansHeure = !ha || !hb;
  // même robot, même titre au mot près, même endroit, aucune des deux n'a d'heure : « Marché de Gannat » publié deux fois
  if (unRobot && !ha && !hb && a.bruts === b.bruts && a.bruts.length > 6 && km(+a.e.lat, +a.e.lng, +b.e.lat, +b.e.lng) <= 0.1) return true;
  if (sansHeure ? unRobot : ha !== hb || ha === "00:00") return false;
  if (FORMULE.test(a.bruts) !== FORMULE.test(b.bruts) || a.var !== b.var) return false;
  const chiffreEnPlus = a.nums !== b.nums, x = a.nums.split(" "), y = b.nums.split(" ");
  // « 500 Voix pour Johnny » / « 500 Voix Pour Johnny - 10 Ans Après » : tous les chiffres d'un titre sont dans l'autre, qui commence pareil
  const memesChiffres = a.nums && b.nums && (x.every((n) => y.includes(n)) ? (b.t + " ").startsWith(a.t + " ") : y.every((n) => x.includes(n)) && (a.t + " ").startsWith(b.t + " "));
  if (chiffreEnPlus && (unRobot || sansHeure || (a.nums && b.nums && !memesChiffres))) return false;
  const d = km(+a.e.lat, +a.e.lng, +b.e.lat, +b.e.lng);
  let commun = 0; for (const w of a.nom) if (b.nom.has(w)) commun++;
  const petit = Math.min(a.nom.size, b.nom.size), memeSalle = petit > 0 && commun / petit >= 0.6 && commun >= Math.min(2, petit) || memeAdresse(a.e, b.e, d);
  if (!(d <= 0.4 || (d <= 2 && memeSalle))) return false;
  // chaque titre nomme sa propre salle : « … Crèche Convention » / « … Crèche Versailles » sont deux sorties
  const saSalle = (x, y) => [...x.tous].some((w) => w.length > 2 && !GENERIQUES.has(w) && x.lieu.has(w) && !y.lieu.has(w) && !y.tous.has(w));
  if (saSalle(a, b) && saSalle(b, a)) return false;
  if (unRobot && !memeSalle && d > 0.05) return false;
  const pa = propres(a, b), pb = propres(b, a);
  if (memeReveillon(a, b, d, memeSalle, pa, pb)) return true;
  if (!pa.length || !pb.length) return false;
  const [court, long, fc, fl] = pa.length <= pb.length ? [pa, pb, a, b] : [pb, pa, b, a];
  if (!court.every((w) => fl.tous.has(w))) return false;
  // deux robots, même minute, même porte (100 m) : un seul nom rare suffit, « Sellig » / « SELLIG "Episode 7" », « Synchronicité » / « Mathieu Chesneau dans Synchronicité »
  if (!unRobot && !sansHeure && d <= 0.1 && court.length === 1 && long.length <= 4 && court[0].length >= 6 && !/^\d/.test(court[0])) return true;
  if (sansHeure || chiffreEnPlus) return court.length >= 2 && (memeSalle || d <= 0.1) && (chiffreEnPlus || court.length / long.length >= 0.5 || fl.t.startsWith(fc.t));
  // deux robots, même salle, même minute : deux mots propres suffisent ; un seul robot : le titre court entier (trois mots propres) dans le long
  if (memeSalle && (unRobot ? court.length >= 3 && (" " + fl.t + " ").includes(" " + fc.t + " ") : court.length >= 2)) return true;
  // « Le Secret » / « Léo Brière - Le Secret » : la description de la fiche au titre court nomme l'artiste de l'autre titre
  if (deuxBilletteries && memeSalle && !chiffreEnPlus && long.length > court.length) { const texte = set(mots(fc.e.description)); if (long.every((w) => fc.tous.has(w) || (w.length > 2 && texte.has(w)))) return true; }
  // un seul mot distinctif : il doit ouvrir les deux titres (« Forever » / « Forever - Tribute To… »)
  if (court.length === 1 && long.length > 1) return court[0].length >= 4 && fl.t.startsWith(fc.t.split(" ").filter((w) => !GENERIQUES.has(w)).join(" ")) && (memeSalle || d <= 0.1);
  // « Un Noël à Pornic » n'est pas « Patinoire / Un Noël à Pornic » : le titre court doit couvrir au moins le tiers du long, ou l'ouvrir
  return court.length / long.length >= (unRobot ? 0.67 : 0.5) || fl.t.startsWith(fc.t);
}
function score(e) {
  const p = String(e.price || "");
  // « Le Touquet, Le Touquet » : seulement la ville ; la fiche qui nomme la salle est préférée
  const l = String(e.place || "").split(",").map(mots), vague = l.length > 1 && l[0] === l[l.length - 1];
  return (vague ? -5 : 0) + (e.photo && !e.photoGeneric ? 4 : 0) + (e.link || e.ticket ? 2 : 0) + (/\d ?(€|eur)|gratuit/i.test(p) ? 1 : 0) + (/ticketmaster|shotgun/.test(e.source) ? 1 : 0) + Math.min(String(e.description || "").length, 400) / 400;
}
// 31/12/2026 : « Max et la Pyramide Magique », jusqu'en février chez Ticketmaster et jusqu'en juin chez OpenAgenda. Aucune des deux fiches ne montre
// tous les jours : les deux restaient, et l'appli cachait la seconde en entier (les dates de mars à juin étaient perdues).
// Même sortie, même heure, au moins un jour en commun : une seule fiche, avec les jours des deux. Rend vrai si c'est fait.
// Seulement entre deux billetteries (leurs dates sont celles des billets vendus) : un agenda qui se trompe d'un jour ne doit pas salir l'autre fiche.
// Pas pour une tournée (les dates peuvent être dans d'autres villes), ni quand une journée a deux séances (« Séances à 14 h 30 et 19 h 30 »).
const MAX_JOURS = 200, VEND = (e) => e.source === "ticketmaster" || !!billetterie(e), DEUX_SEANCES = /^s[ée]ances [àa] /i;
function reunirJours(k, p) {
  if (!VEND(k) || !VEND(p) || /tourn[ée]e/i.test(k.title + p.title) || DEUX_SEANCES.test(k.description || "") || DEUX_SEANCES.test(p.description || "")) return false;
  const a = joursDe(k, MAX_JOURS + 1), b = joursDe(p, MAX_JOURS + 1), h = HEURE(k);
  if (!h || h !== HEURE(p) || !a.length || !b.length || a.length > MAX_JOURS || b.length > MAX_JOURS || !b.some((d) => a.includes(d))) return false;
  const tous = [...new Set(a.concat(b))], fin = k.horaires && k.horaires.fin, finP = p.horaires && p.horaires.fin;
  for (const c of ["dateDebut", "dateFin", "dateEnd", "periodes", "jours"]) delete k[c];
  Object.assign(k, champs(tous));
  k.horaires = fin && (!finP || fin === finP) ? { debut: h, fin } : { debut: h };
  return true;
}
const couvre = (k, p) => joursDe(p).every((d) => REC.isOpenOn(k, d));
function retirerDoublons(items, o) {
  const jours = new Map(), retires = new Set(), paires = [], n = { memeVille: 0, villesVoisines: 0, joursReunis: 0, datesDifferentes: 0 };
  items.forEach((e, i) => { if (e.isPlace || !e.date || !HEURE(e) || !isFinite(+e.lat) || !+e.lat) return; const k = e.date + "|" + HEURE(e); if (!jours.has(k)) jours.set(k, []); jours.get(k).push(fiche(e, i)); });
  // fiches sans heure : comparées à toutes celles du même jour, une fois le premier tri fait
  const suite = new Map(), sansH = new Map(), groupes = [...jours.values()];
  items.forEach((e, i) => { if (e.isPlace || !e.date || HEURE(e) || !isFinite(+e.lat) || !+e.lat) return; if (!sansH.has(e.date)) sansH.set(e.date, []); sansH.get(e.date).push(fiche(e, i)); });
  for (const [k, l] of jours) { const s = sansH.get(k.slice(0, 10)); if (s) s.push(...l); }
  groupes.push(...sansH.values());
  // fiche de plusieurs jours (« Alice in Wonderland », les 23 et 24 à 15 h) et fiche d'un seul de ces jours, à la même heure :
  // la première est aussi comparée aux fiches de ses autres jours (« couvre » garantit qu'aucune date n'est perdue)
  for (const [k, l] of [...jours]) for (const f of l) {
    if (HEURE(f.e) !== k.slice(11)) continue;
    const js = joursDe(f.e); if (js.length < 2 || js.length > 120) continue;
    for (const d of js) { const k2 = d + "|" + k.slice(11); if (d === f.e.date || !jours.has(k2)) continue; if (!suite.has(k2)) suite.set(k2, jours.get(k2).filter((g) => HEURE(g.e))); suite.get(k2).push(f); }
  }
  groupes.push(...suite.values());
  for (const tous of groupes) {
    const l = tous.filter((f) => !retires.has(f.e));
    if (l.length < 2) continue;
    // cases d'environ 3 km : on ne compare que les sorties voisines
    const cases = new Map();
    for (const f of l) {
      const x = Math.floor(+f.e.lat * 35), y = Math.floor(+f.e.lng * 25);
      for (let i = -1; i <= 1 && !retires.has(f.e); i++) for (let j = -1; j <= 1 && !retires.has(f.e); j++) for (const g of cases.get((x + i) + "," + (y + j)) || []) {
        if (retires.has(g.e) || !memeSortie(f, g)) continue;
        let [k, p] = score(f.e) > score(g.e) ? [f.e, g.e] : [g.e, f.e];
        // « Panique au Ministère » / « Panique au Ministère 2 » : on garde le titre qui dit le numéro
        if (f.nums !== g.nums && /^#?\d$/.test(f.nums || g.nums)) [k, p] = f.nums ? [f.e, g.e] : [g.e, f.e];
        // « Lou Rugby - Saison 2026/2027 » / « Lou Rugby / Racing 92 » : on garde le titre qui dit contre qui on joue
        const sf = SAISON.test(f.e.title), sg = SAISON.test(g.e.title);
        if (sf !== sg) [k, p] = sf ? [g.e, f.e] : [f.e, g.e];
        // sortie de plusieurs jours : on ne retire une fiche que si l'autre montre tous ses jours (aucune date perdue)
        if (!couvre(k, p)) { if (couvre(p, k)) [k, p] = [p, k]; else if (reunirJours(k, p)) n.joursReunis++; else { n.datesDifferentes++; continue; } }
        if (k.city !== p.city) { n.villesVoisines++; if (/\b75\d{3}\b/.test(k.place + " " + p.place) && (k.city === "paris" || p.city === "paris")) k.city = "paris"; } else n.memeVille++;
        // « Le Secret » / « Léo Brière - Le Secret - Tournée » : le titre qui nomme l'artiste est gardé
        const entier = String(p.title || "").replace(/\s*[-–,]\s*tourn[ée]e\s*$/i, ""), kt = mots(k.title), pt = mots(entier);
        if (billetterie(k) && billetterie(p) && billetterie(k) !== billetterie(p) && kt && pt.length > kt.length && pt.endsWith(" " + kt) && /\s[-–]\s/.test(entier)) k.title = entier;
        if (!HEURE(k) && HEURE(p)) k.time = p.time;
        if (!k.link && p.link) k.link = p.link;
        if (!k.photo && p.photo) { k.photo = p.photo; if (p.photoCredit) k.photoCredit = p.photoCredit; }
        // la fiche gardée n'a pas de prix, l'autre annonce un montant : on le garde, avec sa source (« Gratuit » n'est jamais repris ici)
        if (!/\d ?(€|eur)|gratuit|payant/i.test(k.price || "")) {
          const a = /\d ?(€|eur)/i.test(p.price || "") ? { price: p.price, source: p.priceSource || p.source } : o.prixDe && o.prixDe(p);
          if (a && /\d ?(€|eur)/i.test(a.price)) { k.price = a.price; k.priceSource = a.source; }
        }
        o.rememberOldId(k, p); retires.add(p); paires.push([k, p]);
        if (p === f.e) break;
      }
      if (!retires.has(f.e)) { const c = x + "," + y; if (!cases.has(c)) cases.set(c, []); cases.get(c).push(f); }
    }
  }
  return { items: retires.size ? items.filter((e) => !retires.has(e)) : items, n, paires };
}
module.exports = { retirerDoublons, memeSortie: (a, b) => memeSortie(fiche(a, 0), fiche(b, 1)) };
