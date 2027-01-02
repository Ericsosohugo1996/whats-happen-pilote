// Bas des pages de communes : « Autour de X » (vraies sorties proches, commune et distance écrites) et « Villes et communes proches » (liens).
// Une distance n'est donnée que si l'adresse nomme une commune ET que la position de la sortie le confirme. Une date à vérifier n'est jamais proposée ici. Testé par tests/communes-voisines.test.js
// Pour annuler : dans city-pages.js, retirer les appels à VOISINES.
"use strict";
const A = require("./a-ville.js");
const MAX_SORTIES = 8, MIN_SORTIES = 3, ASSEZ = 4, RAYONS = [20, 40], ECART_MAX = 8, MAX_PAGES = 8, RAYON_PAGES = 60;
const kmDit = (d) => Math.max(1, Math.round(d)) + " km";
function creer({ ents, coords, byName, sorties, outils }) {
  const { km, nameKey, titleKey, venueOf, locate, pickSpread, itemsHtml, esc, isUrl, skipReason, incertaine, today, last, OUT } = outils;
  const centre = (E) => { if (E.kind === "ville") return coords[E.key]; const c = (byName.get(nameKey(E.name)) || []).find((x) => x[1] === E.dept); return c && [c[2], c[3]]; };
  const memo = new Map(), centreDe = (E) => { if (!memo.has(E)) memo.set(E, centre(E)); return memo.get(E); };
  const proches = (E, garder, max, rayon) => { const c = centreDe(E); return !c ? [] : ents.filter((x) => x !== E && x.slug !== E.slug && garder(x) && centreDe(x)).map((x) => ({ x, d: km(c[0], c[1], centreDe(x)[0], centreDe(x)[1]) })).filter((y) => y.d <= rayon).sort((a, b) => a.d - b.d || a.x.name.localeCompare(b.x.name, "fr")).slice(0, max); };
  const bloc = (titre, l) => (l.length ? "<h2>" + esc(titre) + "</h2>\n<ul class=\"cities\">\n" + l.map(({ x, d }) => "<li><a href=\"/" + OUT + "/" + x.slug + "/\">" + esc(x.name) + " · " + kmDit(d) + "</a></li>").join("\n") + "\n</ul>\n" : "");
  // page de commune : les 8 pages les plus proches à 60 km au plus, dont toujours la grande ville la plus proche
  const liens = (E) => {
    const l = proches(E, () => true, MAX_PAGES, RAYON_PAGES), v = proches(E, (x) => x.kind === "ville", 1, 150)[0];
    if (v && !l.some((y) => y.x === v.x)) l.splice(MAX_PAGES - 1, 1, v);
    return bloc("Villes et communes proches", l);
  };
  const communesAutour = (E) => bloc("Communes autour " + A.de(E.name), proches(E, (x) => x.kind === "commune", MAX_PAGES, 30));
  let situees = null;
  const situer = () => sorties.map(({ e }) => {
    if (!e.lat || !e.lng || e.date < today || e.date > last || skipReason(e) || (incertaine && incertaine(e)) || !e.category || e.category === "Divers") return null;
    const L = locate(byName, e, "aucune ville");
    return L && L.c && km(+e.lat, +e.lng, L.c[2], L.c[3]) <= ECART_MAX ? { e, c: L.c } : null;
  }).filter(Boolean);
  const ou = (o) => { const v = venueOf(o.e) || "", court = v.length > 34 ? v.slice(0, 34).replace(/\s+\S*$/, "") + "…" : v; return [nameKey(court) === nameKey(o.c[0]) ? "" : court, o.c[0], kmDit(o.d)].filter(Boolean).join(", "); };
  // w = { du, au, max } : seulement ces jours-là et à 20 km au plus (page « ce week-end ») ; rend alors { n, html }
  const autour = (E, w) => {
    const rien = w ? { n: 0, html: "" } : "", c = centreDe(E); if (!c) return rien;
    situees = situees || situer();
    const ici = new Set((E.ev || []).map((e) => titleKey(e.title)));
    const tout = situees.filter((o) => !(nameKey(o.c[0]) === nameKey(E.name) && o.c[1] === E.dept) && !ici.has(titleKey(o.e.title)) && (!w || o.e.date >= w.du && o.e.date <= w.au)).map((o) => ({ e: o.e, c: o.c, d: km(c[0], c[1], +o.e.lat, +o.e.lng) }));
    let l = [], rayon = 0; for (rayon of w ? RAYONS.slice(0, 1) : RAYONS) { l = tout.filter((o) => o.d <= rayon); if (l.length >= ASSEZ) break; }
    const par = new Map(l.map((o) => [o.e, o])), sel = pickSpread(l.map((o) => o.e), w ? w.max : MAX_SORTIES, (e) => (e.time ? 1 : 0) + (isUrl(e.photo) && !e.photoGeneric ? 1 : 0) - par.get(e).d / 10, { maxMkt: 1 });
    if (sel.length < MIN_SORTIES) return rien;
    const html = "<h2>Autour " + esc(A.de(E.name)) + (w ? " ce week-end" : "") + "</h2>\n<p class=\"lead\"><small>Des sorties à moins de " + rayon + " km à vol d’oiseau. Par la route, c’est souvent plus long.</small></p>\n" +
      itemsHtml(sel.map((e) => Object.assign({}, e, { __ou: ou(par.get(e)) })), today, sel.length);
    return w ? { n: sel.length, html } : html;
  };
  return { autour, liens, communesAutour };
}
module.exports = { creer };
