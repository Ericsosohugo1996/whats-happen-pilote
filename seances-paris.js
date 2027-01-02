// seances-paris.js — spectacles de paris.fr : seulement les jours où il y a une séance (2 janv. 2027). Appelé par split-data.js.
// paris.fr ne donne que le premier et le dernier jour d'un spectacle (« Le Chat Botté », du 19 septembre au 29 mai) : la fiche s'affichait tous
// les jours, sans heure, alors que la billetterie connaît les vraies séances (le week-end et les vacances).
// Quand la billetterie vend ce spectacle dans la même salle, à au moins 4 dates, ses fiches remplacent celle de paris.fr
// et reprennent son texte, sa photo et son prix. Une séance n'est jamais ajoutée ni déduite : un jour sans billet en vente n'est pas montré.
// Règle : même salle (500 m, l'entrée de la pelouse de Reuilly étant à 460 m du chapiteau, ou même adresse) et tous les mots du titre de la billetterie dans le titre de paris.fr.
// Pour annuler : retirer les deux lignes « seances-paris.js » de split-data.js.
"use strict";
const { joursDe } = require("./representations.js");
const MIN = 4, KM = 0.5;
const VIDES = new Set("le la les l un une et de du des d a au aux en the sur ce c est y musical musicale comedie spectacle show theatre paris".split(" "));
// seuls, ces mots ne nomment pas un spectacle
const COURANTS = new Set("noel concert concerts cirque magie magique festival danse ballet opera humour jazz famille enfants exposition visite atelier impro cabaret revue gala soiree nuit hiver jardin amour".split(" "));
const mots = (s) => [...new Set(String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").map((w) => (w === "7" ? "sept" : w)))].filter((w) => w.length > 1 && !VIDES.has(w));
// « aurai » / « aurais » : la même lettre finale en plus, sur un mot d'au moins cinq lettres
const pareil = (a, b) => a === b || Math.min(a.length, b.length) >= 5 && (a + "s" === b || b + "s" === a);
const MONTANT = /\d ?(€|eur)/i;
// la billetterie écrit « CHAT BOTTE, LE MUSICAL » : le titre de paris.fr, ou sa partie entre guillemets, s'il dit la même chose avec ses accents
const memesMots = (a, b) => { const x = mots(a), y = mots(b); return x.length === y.length && x.every((w) => y.some((v) => pareil(w, v))); };
const beauTitre = (billet, paris) => [(/[«“"]\s*([^»”"]+?)\s*[»”"]/.exec(paris) || [])[1], paris].find((t) => t && memesMots(t, billet)) || billet;
const km = (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lng - b.lng) * 111.2 * Math.cos(a.lat * Math.PI / 180));
// « 6 rue de la Gaité, 75014 » des deux côtés : même salle, même quand paris.fr l'a placée au centre de Paris (« Casse-Noisette »)
const adresse = (e) => { const t = String(e.place || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " "), m = /\b((?:carrefour|\d{1,3} (?:bis |ter )?(?:rue|avenue|av|boulevard|bd|place|quai|passage)) .+?) (75\d{3})\b/.exec(t); return m ? m[1] + " " + m[2] : ""; };
const memeSalle = (a, b) => km(a, b) <= KM || adresse(a) !== "" && adresse(a) === adresse(b);
const memeTitre = (billet, paris) => {
  const b = mots(billet), p = mots(paris);
  return b.length > 0 && b.every((w) => p.some((x) => pareil(w, x))) && !(b.length === 1 && (b[0].length < 4 || COURANTS.has(b[0])));
};
// fiche de plusieurs jours dont la source ne dit pas lesquels
const sansJours = (e) => e.city === "paris" && !!e.dateFin && e.dateFin > e.date && !(e.jours && e.jours.length) && !e.periodes;
// paris : fiches de paris.fr ; billets : fiches Ticketmaster. Rend les fiches de paris.fr à garder ; complète les fiches de la billetterie.
function remplacer(paris, billets, garderId, auj) {
  if (!Array.isArray(paris) || !Array.isArray(billets)) return { paris, n: 0, remplaces: [] };
  const aParis = billets.filter((t) => /\b75\d{3}\b/.test(String(t.place || "")) && +t.lat), remplaces = [];
  const reste = paris.filter((p) => {
    if (!sansJours(p) || !+p.lat) return true;
    const s = aParis.filter((t) => memeSalle(p, t) && memeTitre(t.title, p.title) && t.date <= p.dateFin);
    const jours = new Set(s.flatMap((t) => joursDe(t)).filter((d) => d >= auj && d <= p.dateFin));
    if (jours.size < MIN) return true;
    s.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    for (const t of s) {
      t.title = beauTitre(t.title, p.title);
      const seances = (/^S[ée]ances [àa] [^.]*\. /.exec(t.description || "") || [""])[0], texte = String(p.description || "");
      if (texte.length > String(t.description || "").length - seances.length) t.description = seances + texte;
      if (p.photo && !t.photo) { t.photo = p.photo; if (p.photoCredit) t.photoCredit = p.photoCredit; }
      if (MONTANT.test(p.price || "") && !MONTANT.test(t.price || "")) { t.price = p.price; t.priceSource = p.source; }
    }
    garderId(s[0], p); remplaces.push([p, s, jours.size]);   // l'ancien lien et les favoris ouvrent la prochaine séance
    return false;
  });
  return { paris: reste, n: remplaces.length, remplaces };
}
module.exports = { remplacer, memeTitre };
