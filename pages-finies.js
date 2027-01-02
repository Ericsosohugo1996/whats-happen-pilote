// Whazup — une sortie terminée garde sa page pendant 30 jours au lieu d'une erreur 404 (déc. 2026). Utilisé par sortie-pages.js.
// Avant, city-pages.js effaçait la page dès le lendemain : un visiteur venu de Google ou d'un lien partagé tombait sur « Cette page n'existe plus ».
// - sortie passée : « Cette sortie est terminée », et trois sorties à venir dans la même ville ;
// - sortie retirée par sa source avant sa date : « Cette sortie n'est plus à l'agenda » (on ne dit pas « annulée », on ne le sait pas) ;
// - fiche réunie avec une autre (doublon, titre corrigé) : le visiteur est envoyé sur la nouvelle page.
// Ces pages sont « noindex » et absentes du plan du site : Google les retire tranquillement.
// Chaque page porte une ligne cachée (fin, ville, identifiants) : c'est elle qu'on relit la nuit suivante.
// Pour annuler : dans city-pages.js, retirer « avant » de l'appel à build().
"use strict";
const fs = require("fs"), path = require("path");
const A = require("./a-ville.js");   // « à Lyon », « au Havre »
const GARDE = 30, MARQUE = /<!--wz (\{.*?\})-->/;
const marque = (o) => "<!--wz " + JSON.stringify(o).replace(/--/g, "-\\u002d").replace(/>/g, "\\u003e") + "-->\n";
const brut = (s) => String(s || "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\u00a0/g, " ").replace(/&amp;/g, "&");

// à lire AVANT que city-pages.js vide « sorties/ »
function lire(dossier) {
  const out = new Map(); let noms = []; try { noms = fs.readdirSync(dossier); } catch (e) { return out; }
  for (const f of noms) {
    if (!f.endsWith(".html")) continue;
    const h = fs.readFileSync(path.join(dossier, f), "utf8"), m = MARQUE.exec(h); if (!m) continue;
    let o; try { o = JSON.parse(m[1]); } catch (e) { continue; }
    const titre = (/<h1[^>]*>([^<]*)<\/h1>/.exec(h) || [])[1]; if (!titre || !/^\d{4}-\d{2}-\d{2}$/.test(o.fin || "")) continue;
    out.set(f.slice(0, -5), { fin: o.fin, v: o.v, ids: Array.isArray(o.ids) ? o.ids : [], titre: brut(titre), lieu: brut((/<h2>Où \?<\/h2>\n<p><b>([^<]*)<\/b>/.exec(h) || [])[1]) });
  }
  return out;
}

// avant : résultat de lire() ; faites : pages écrites cette nuit ; versPage : identifiant (ou ancien identifiant) -> adresse
function ecrire({ avant, faites, versPage, parVille, cities, citySlug, today, addDays, longDate, esc, clip, shell, carte, dossier, base, SITE, OUT }) {
  const n = { terminees: 0, retirees: 0, redirigees: 0 };
  for (const [slug, p] of avant || []) {
    if (faites.has(slug) || addDays(p.fin, GARDE) < today || !cities[p.v]) continue;
    const vers = p.ids.map((id) => versPage.get(id)).find(Boolean), fichier = path.join(dossier, slug + ".html"), cache = marque({ fin: p.fin, v: p.v, ids: p.ids });
    if (vers) {
      n.redirigees++;
      fs.writeFileSync(fichier, "<!doctype html>\n<html lang=\"fr\"><head><meta charset=\"utf-8\"><title>" + esc(p.titre) + " | Whazup</title>\n<link rel=\"canonical\" href=\"" + esc(SITE + vers) + "\">\n<meta http-equiv=\"refresh\" content=\"0;url=" + esc(vers) + "\">\n</head><body>\n<h1>" + esc(p.titre) + "</h1>\n<p><a href=\"" + esc(vers) + "\">Voir la page de cette sortie</a></p>\n" + cache + "</body></html>\n");
      continue;
    }
    const passee = p.fin < today, ville = cities[p.v], vs = citySlug[p.v], vUrl = vs ? "/" + OUT + "/" + vs + "/" : "/?ville=" + encodeURIComponent(p.v);
    const autres = (parVille.get(p.v) || []).slice(0, 3), phrase = passee ? "Cette sortie est terminée depuis le " + longDate(p.fin) + "." : "Cette sortie n’est plus à l’agenda.";
    n[passee ? "terminees" : "retirees"]++;
    const body = "<p class=\"crumb\"><a href=\"/" + OUT + "/\">Sorties</a> › <a href=\"" + vUrl + "\">" + esc(ville) + "</a></p>\n<h1 class=\"ev\">" + esc(p.titre) + "</h1>\n<p class=\"lead\"><b>" + phrase + "</b>" +
      (passee ? "" : " Vérifie auprès de l’organisateur.") + "</p>\n" + (p.lieu ? "<h2>Où ?</h2>\n<p><b>" + esc(p.lieu) + "</b></p>\n" : "") +
      (autres.length ? "<h2>À venir " + esc(A.a(ville)) + "</h2>\n<ul>\n" + autres.map((q) => carte(q)).join("") + "</ul>\n" : "") + "<a class=\"cta\" href=\"" + vUrl + "\">Toutes les sorties " + esc(A.a(ville)) + "</a>\n" + cache;
    fs.writeFileSync(fichier, shell({ title: clip(p.titre, 60) + (passee ? " (terminé)" : "") + " | Whazup", desc: phrase + " Découvre les autres sorties " + A.a(ville) + ".", canonical: SITE + base + slug, body }).replace("</title>\n", "</title>\n<meta name=\"robots\" content=\"noindex,follow\">\n"));
  }
  return n;
}
module.exports = { lire, ecrire, marque, GARDE };
