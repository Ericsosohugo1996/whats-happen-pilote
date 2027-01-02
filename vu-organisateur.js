// vu-organisateur.js — ce que le site de l'organisateur dit et que la source ne dit pas (30 déc. 2026). Appelé par split-data.js.
// 1) dates() : une date fausse, corrigée d'après la page officielle (table vu-organisateur.json, avec la page et le jour où on l'a lue).
//    « note » : ce que la page précise, ajouté en tête du texte (bal qui commence à minuit, la nuit du 31).
//    « heure » : la nouvelle heure ; vide quand elle n'est pas encore annoncée.
//    La ligne ne sert plus dès que la source change sa date.
// 2) complets() : « COMPLET » ajouté au titre, comme l'écrivent les organisateurs ; le site montre alors son étiquette « Complet ».
//    Seulement si la table le dit, ou si le texte de l'organisateur commence par « COMPLET » en capitales. Le texte n'est pas changé.
// Pour annuler : retirer les deux lignes « vu-organisateur.js » de split-data.js.
"use strict";
const REC = require("./recurrence.js");
const DEBUT = /^[^A-Za-zÀ-ÿ0-9]*COMPLET(?![A-Za-zÀ-ÿ])(?!\s*(?:\d|:|le |les |pour |à ))/;
const DEJA = /\bcomplets?\b|sold ?out/i;
// une série d'OpenAgenda porte dans son identifiant la date du prochain jour, qui change chaque matin : la table écrit « oa-123-*-h1900 »
const ligne = (t, e) => t.get(e.id) || t.get(String(e.id).replace(/^(oa-\d+)-\d{4}-\d\d-\d\d/, "$1-*"));
const jourDe = (e) => String(e.date || "").slice(0, 10);
function dates(items, table) {
  const t = new Map(table.filter((x) => x.nouvelleDate).map((x) => [x.id, x])); let n = 0;
  for (const e of items) { const x = ligne(t, e); if (x && jourDe(e) === x.date && !e.dateFin) { e.date = x.nouvelleDate; if (x.heure !== undefined) { e.time = x.heure; if (e.horaires) e.horaires = x.heure ? { debut: x.heure } : undefined; } if (x.note) e.description = x.note + "\n\n" + String(e.description || ""); n++; } }
  return n;
}
const vaut = (x, e) => jourDe(e) === x.date || !!x.jusqua && jourDe(e) > x.date && jourDe(e) <= x.jusqua;   // « jusqua » : sortie de plusieurs dates
function complets(items, table, coche) {   // coche : « Complet » coché sur OpenAgenda (openagenda-etat.js)
  const t = new Map(table.filter((x) => x.complet).map((x) => [x.id, x])); let n = 0;
  for (const e of items) {
    if (e.isPlace || !e.title || DEJA.test(e.title)) continue;
    const x = ligne(t, e), un = !e.dateFin || e.dateFin === e.date;
    if ((x && vaut(x, e)) || coche && coche(e) || (un && !(e.jours && e.jours.length > 1) && !e.periodes && DEBUT.test(String(e.description || "")))) { e.title = "COMPLET - " + e.title; n++; }
  }
  return n;
}
// 3) details() : prix, heure ou précision lus sur la page officielle (« inscriptions closes », « deux séances »)
function details(items, table) {
  const t = new Map(table.filter((x) => !x.nouvelleDate && (x.prix || x.heure || x.note || x.periodes || x.jours || x.prochaine || x.nouveauTitre || x.lieu || x.lienPerime)).map((x) => [x.id, x])); let n = 0;
  for (const e of items) {
    const x = ligne(t, e); if (!x || !vaut(x, e)) continue;
    if (x.nouveauTitre) e.title = x.nouveauTitre;   // la source a recopié le titre d'un autre spectacle
    if (x.lieu) { e.place = x.lieu; e.lat = x.lat; e.lng = x.lng; }   // la source donne un autre stade, une autre salle
    if (x.lienPerime) delete e.link;   // le lien ouvre la billetterie d'une date passée ou d'un autre spectacle
    if (x.prix) e.price = x.prix;
    if (x.periodes) { const seul = !e.dateFin; e.periodes = x.periodes; e.dateDebut = x.periodes[0][0]; e.dateFin = e.dateEnd = x.periodes[x.periodes.length - 1][1]; if (jourDe(e) < e.dateDebut || seul) e.date = e.dateDebut; }   // dates exactes d'une série
    if (x.jours) e.jours = x.jours;   // la source a saisi le jour de fermeture à la place des jours d'ouverture
    // « prochaine » : l'organisateur n'annonce que la première et la dernière date ; la prochaine des deux est montrée seule, sans période ni « plus que 2 dates »
    if (x.prochaine) { const d = x.prochaine.find((j) => j >= jourDe(e)); if (d) { for (const c of ["dateDebut", "dateFin", "dateEnd", "periodes", "jours"]) delete e[c]; e.date = d; } }
    // la date affichée est le prochain jour de la série, et non le jour de la fabrication (3 janvier, pour une visite des 2 janvier et 16 juillet)
    if (x.periodes || x.jours) { const d = REC.nextOpening(e, jourDe(e)); if (d) e.date = d; }
    if (x.heure) { e.time = x.heure; if (e.horaires || x.fin) e.horaires = x.fin ? { debut: x.heure, fin: x.fin } : { debut: x.heure }; }
    if (x.note) e.description = x.note + "\n\n" + String(e.description || "");
    n++;
  }
  return n;
}
// 4) doublons() : deux fiches de la même soirée, titres trop différents pour doublons.js ; l'ancien lien ouvre la fiche gardée
function doublons(items, table, garderId) {
  const t = new Map(table.filter((x) => x.doublonDe).map((x) => [x.id, x])), par = new Map(items.map((e) => [e.id, e]));
  // la fiche gardée a pu être elle-même réunie à une autre : on suit ses anciens identifiants, sinon la copie réapparaît (2 janv. 2027)
  for (const e of items) for (const a of e.anciensIds || []) if (!par.has(a)) par.set(a, e);
  const reportees = new Map(table.filter((x) => x.reportee).map((x) => [x.id, x]));   // reportée sans nouvelle date : la date de la source est fausse, la fiche attend la nouvelle
  items = items.filter((e) => { const x = ligne(reportees, e); return !(x && vaut(x, e)); });   // avec « jusqua » : sortie d'un seul jour, passée, que la source étale sur un an (feu d'artifice d'Aniane)
  return items.filter((e) => { const x = ligne(t, e), g = x && vaut(x, e) && par.get(x.doublonDe); if (!g || g === e || jourDe(g) !== jourDe(e)) return true; garderId(g, e); return false; });
}
// 4 bis) seances() : un spectacle dont l'heure change selon le jour (20 h 30 en semaine, 15 h le dimanche), d'après le calendrier officiel (2 janv. 2027).
//    « seances » : [[heure, [jours]], …]. Une fiche par heure, comme pour la billetterie (representations.js) : l'heure affichée est vraie chaque jour.
//    La première heure de la ligne garde l'identifiant d'origine, les autres portent « -hHHMM » ; quand elle est finie, la suivante prend sa place.
//    À appeler après complets() : chaque fiche garde le mot « COMPLET ». Les séances passées ne sont plus montrées.
function seances(items, table, auj) {
  const t = new Map(table.filter((x) => x.seances).map((x) => [x.id, x])), { champs } = require("./representations.js"); let n = 0;
  const out = [];
  for (const e of items) {
    const x = ligne(t, e);
    if (!x || !vaut(x, e)) { out.push(e); continue; }
    const g = x.seances.map(([h, jours]) => [h, jours.filter((d) => d >= auj).sort()]).filter((y) => y[1].length);
    n++;
    g.forEach(([h, jours], i) => {
      const c = Object.assign({}, e, i ? { id: e.id + "-h" + h.replace(":", "") } : {});
      for (const k of ["dateDebut", "dateFin", "dateEnd", "periodes", "jours"].concat(i ? ["anciensIds"] : [])) delete c[k];
      if (!i && h !== x.seances[0][0]) c.anciensIds = [...(c.anciensIds || []), e.id + "-h" + h.replace(":", "")];
      out.push(Object.assign(c, champs(jours), { time: h, horaires: { debut: h } }));
    });
  }
  items.splice(0, items.length, ...out);
  return n;
}
// 5) liensCoupes() : « helloasso.com/.../titre », lien recopié avec ses points de suspension : il n'ouvre rien
function liensCoupes(items) { let n = 0; for (const e of items) for (const k of ["link", "billetterie"]) if (/\/(\.\.\.|…)\/|(\.\.\.|…)$/.test(e[k] || "")) { delete e[k]; n++; } return n; }
module.exports = { seances, liensCoupes, dates, complets, details, doublons };
