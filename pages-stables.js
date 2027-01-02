// pages-stables.js — une page de ville déjà en ligne garde son adresse (déc. 2026). Utilisé par city-pages.js.
// Avant : une commune avait sa page à partir de 12 sorties sur 14 jours, et la perdait dès le passage à 11. Son adresse,
// déjà connue de Google et peut-être partagée, menait alors à « Cette page n'existe plus ». 229 pages de villes perdues ainsi entre octobre et le 24 déc.
//  - 5 sorties ou plus : la page normale est gardée ;
//  - moins de 5 : page légère à la même adresse, avec les sorties de la commune s'il y en a, puis celles des environs, présentées comme telles.
//    Elle n'est pas proposée à Google (noindex, hors du plan du site) ;
//  - page ciblée disparue (« Expos à … ») : elle renvoie vers la page de la ville.
// adresses-perdues.json : pages ciblées proposées à Google entre le 21 sept. 2026 et le 2 janv. 2027, disparues avant cette règle. Elles renvoient aussi vers la page de la ville.
// Une ville qui n'a jamais eu de page doit toujours atteindre le minimum habituel.
// Mémoire : sorties/communes.json, { adresse: [nom, département ou ville du site] }, relu avant que sorties/ soit refait.
// Pour annuler : retirer les lignes « STABLES » de city-pages.js.
"use strict";
const fs = require("fs");
const path = require("path");
const A = require("./a-ville.js");   // « à Lyon », « au Havre »
const FICHIER = "communes.json", MIN_GARDE = 5, RAYONS_KM = [20, 50], MAX_AUTOUR = 20;
const RESERVES = new Set(["e", "carnaval", "evenement", "salle", "agenda", "nouvel-an"]);

function lire(dossier) {
  let villes = {}; const sous = [];
  try { villes = JSON.parse(fs.readFileSync(path.join(dossier, FICHIER), "utf8")); } catch (e) {}
  for (const s of Object.keys(villes)) {
    let l = []; try { l = fs.readdirSync(path.join(dossier, s), { withFileTypes: true }); } catch (e) { continue; }
    for (const d of l) if (d.isDirectory() && fs.existsSync(path.join(dossier, s, d.name, "index.html"))) sous.push(s + "/" + d.name);
  }
  return { villes, sous };
}
// adresse déjà donnée à cette commune (le département évite de confondre deux communes du même nom)
const adresse = (villes, base, dept) => [base, base + "-" + dept].find((s) => villes[s] && villes[s][1] === dept) || "";
const minimum = (villes, base, dept, normal) => (adresse(villes, base, dept) ? Math.min(MIN_GARDE, normal) : normal);
const prisePar = (villes, base, dept) => !!(villes[base] && villes[base][1] !== dept);

function ecrire(dossier, villes, ents) {
  const m = Object.assign({}, villes);
  for (const E of ents) m[E.slug] = [E.name, E.kind === "ville" ? E.key : E.dept];
  fs.writeFileSync(path.join(dossier, FICHIER), "{\n" + Object.keys(m).sort().map((k) => JSON.stringify(k) + ":" + JSON.stringify(m[k])).join(",\n") + "\n}\n");
}

const de = (nom) => (/^[aeiouyàâéèêëîïôœh]/i.test(nom) ? "d’" : "de ") + nom;
const sansGoogle = (html, plus) => html.replace("<meta name=\"theme-color\"", "<meta name=\"robots\" content=\"noindex,follow\">\n" + (plus || "") + "<meta name=\"theme-color\"");

const perdues = () => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "adresses-perdues.json"), "utf8")).filter((r) => /^[a-z0-9-]+\/[a-z0-9-]+$/.test(r)); } catch (e) { return []; } };

// pages légères et renvois ; rend le nombre de chaque
function completer({ dossier, connus, ents, communes, cities, hubs, coords, lointaines, propres, voisines, outils, anciennes = perdues() }) {
  const { shell, esc, km, itemsHtml, nameKey, sortEv, today, SITE, DAYS } = outils;
  const faites = new Set(ents.map((E) => E.slug)), n = { legeres: 0, renvois: 0 };
  const existe = (rel) => fs.existsSync(path.join(dossier, rel, "index.html"));
  const poser = (rel, html) => { fs.mkdirSync(path.join(dossier, rel), { recursive: true }); fs.writeFileSync(path.join(dossier, rel, "index.html"), html); };
  for (const [slug, [name, dept]] of Object.entries(connus.villes)) {
    if (faites.has(slug) || RESERVES.has(slug) || existe(slug)) continue;
    const ville = !!cities[dept], c = ville ? coords[dept] : (communes.find((x) => x[1] === dept && nameKey(x[0]) === nameKey(name)) || []).slice(2, 4);
    if (!c || c.length < 2) continue;
    const proche = ville ? dept : Object.keys(coords).filter((k) => cities[k]).sort((a, b) => km(c[0], c[1], coords[a][0], coords[a][1]) - km(c[0], c[1], coords[b][0], coords[b][1]))[0];
    if (!proche) continue;
    const ici = ville ? hubs[dept] || [] : propres(name, dept), vus = new Set(ici.map((e) => e.id));
    // les environs : 20 km, ou 50 km si l'on n'y trouve rien
    let autour = [], rayon = 0;
    if (!ville) for (rayon of RAYONS_KM) { autour = sortEv((hubs[proche] || []).concat(lointaines || []).filter((e) => !vus.has(e.id) && e.lat && e.lng && km(c[0], c[1], e.lat, e.lng) <= rayon)); if (autour.length || ici.length) break; }
    const cta = "<a class=\"cta\" href=\"/?ville=" + encodeURIComponent(proche) + "&amp;page=accueil\">Voir les sorties autour " + esc(de(name)) + " sur Whazup</a>\n";
    const lead = ici.length ? ici.length + " sortie" + (ici.length > 1 ? "s" : "") + " " + A.a(name) + " dans les " + DAYS + " prochains jours." : "Aucune sortie annoncée " + A.a(name) + " dans les " + DAYS + " prochains jours, à notre connaissance.";
    const body = "<p class=\"crumb\"><a href=\"/sorties/\">Sorties</a> › " + esc(name) + "</p>\n<h1>Sorties " + esc(A.a(name)) + " et autour</h1>\n<p class=\"lead\">" + esc(lead) + " Mise à jour chaque jour.</p>\n" + cta +
      (ici.length ? itemsHtml(ici, today, MAX_AUTOUR) : "") +
      (autour.length ? "<h2>À moins de " + rayon + " km " + esc(de(name)) + "</h2>\n" + itemsHtml(autour, today, MAX_AUTOUR) : "") +
      (faites.size && !ville && ents.some((E) => E.kind === "ville" && E.key === proche) ? "<a class=\"cta\" href=\"/sorties/" + ents.find((E) => E.kind === "ville" && E.key === proche).slug + "/\">Toutes les sorties " + esc(A.a(cities[proche])) + "</a>\n" : "") +
      (voisines ? voisines(ville ? { kind: "ville", key: dept, name, slug } : { kind: "commune", name, dept, slug }) : "");
    poser(slug, sansGoogle(shell({ title: "Sorties " + A.a(name) + " et autour | Whazup", desc: "Les sorties " + A.a(name) + " et dans les communes voisines, mises à jour chaque jour.", canonical: SITE + "/sorties/" + slug + "/", body })));
    n.legeres++;
  }
  for (const rel of new Set(connus.sous.concat(anciennes))) {
    const slug = rel.split("/")[0]; if (existe(rel) || !existe(slug) || !connus.villes[slug]) continue;
    const name = connus.villes[slug][0], url = "/sorties/" + slug + "/";
    poser(rel, sansGoogle(shell({ title: "Sorties " + A.a(name) + " | Whazup", desc: "Les sorties " + A.a(name) + ", mises à jour chaque jour.", canonical: SITE + url,
      body: "<h1>Sorties " + esc(A.a(name)) + "</h1>\n<p class=\"lead\">Cette liste n’a plus assez de sorties en ce moment.</p>\n<a class=\"cta\" href=\"" + url + "\">Voir toutes les sorties " + esc(A.a(name)) + "</a>\n" }), "<meta http-equiv=\"refresh\" content=\"0;url=" + url + "\">\n"));
    n.renvois++;
  }
  return n;
}
module.exports = { lire, ecrire, adresse, minimum, prisePar, completer, MIN_GARDE, FICHIER };
