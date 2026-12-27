// Image de partage des pages de villes et de communes (WhatsApp, Facebook, Google) : une photo libre de l'endroit, jamais une photo d'ailleurs.
// photos-villes.json et photos-communes/<ville>.json : { n: nom, u: image, a: auteur, l: licence, p: page Commons }. Sans auteur, licence et page : pas de photo.
const fs = require("fs"), path = require("path");
// photos vues et refusées le 27/12/2026 (bâtiment récent peut-être protégé, drapeaux, façade méconnaissable) : la ville garde l'image Whazup tant que sa photo n'a pas changé
// (Évry, deuxième photo : en hauteur, recadrage pas encore vu)
const REFUS = /1986_EVRY_II|EvryEgliseStPierreStPaul\.JPG|Cergy_Grand_Centre|Ch%C3%A2teauroux_-_Town_hall|Aix-en-Provence_with_the_flags|Sainte-maxime-eglise-001/;
const lire = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return {}; } };

function lecteur(dossier) {
  const villes = lire(path.join(dossier, "photos-villes.json")), communes = {};
  const bonne = (x) => x && x.u && x.a && x.l && /^https:\/\/commons\.wikimedia\.org\//.test(x.p || "") && !REFUS.test(x.p) ? {
    image: "https://wsrv.nl/?url=" + encodeURIComponent(x.u) + "&w=1200&h=630&fit=cover&a=attention&output=jpg&q=78", nom: x.n, auteur: x.a, licence: x.l, page: x.p } : null;
  return {
    ville: (cle) => bonne(villes[cle]),
    // deux communes portent souvent le même nom : à plus de 5 km, ce n'est pas la bonne
    commune: (cle, nom, lat, lng) => {
      const c = communes[cle] = communes[cle] || lire(path.join(dossier, "photos-communes", cle + ".json")), x = c[nom];
      return x && lat && Math.hypot((x.lat - lat) * 111, (x.lng - lng) * 111 * Math.cos(lat * Math.PI / 180)) <= 5 ? bonne(x) : null;
    }
  };
}
const credit = (p, esc) => p ? "Image de partage de cette page : " + esc(p.nom) + ", <a href=\"" + esc(p.page) + "\" rel=\"noopener\">photo de " + esc(p.auteur) + "</a>, " + esc(p.licence) + ", recadrée." : "";
module.exports = { lecteur, credit };
