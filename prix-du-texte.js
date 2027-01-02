"use strict";
// Prix que l'organisateur écrit dans SON texte, relus un par un (prix-du-texte.json) : ceux que prix-textes.js laisse de côté par prudence.
// La ligne ne vaut que si la phrase lue (« dit ») est toujours dans le texte de la fiche ; sinon la fiche reste « Prix à vérifier ».
// Jamais à la place d'un montant ou d'un « Gratuit » déjà connu. id : exact, ou « oa-123 » pour toutes les séances de la même sortie.
const fs = require("fs"), path = require("path");
const net = (t) => String(t || "").replace(/\s+/g, " ");
const charger = () => JSON.parse(fs.readFileSync(path.join(__dirname, "prix-du-texte.json"), "utf8"));
function appliquer(items, lignes, long = (e) => e.description) {
  const par = new Map(lignes.map((l) => [l.id, l])); let n = 0;
  for (const e of items) {
    const id = String(e.id), l = par.get(id) || par.get((id.match(/^oa-\d+/) || [])[0]);
    if (!l || /\d|gratuit|libre/i.test(e.price || "")) continue;
    if (!net(e.description + " " + long(e)).includes(net(l.dit))) continue;   // long : texte entier, la fiche n'en garde que le début
    e.price = l.prix; e.priceSource = "description"; n++;
  }
  return n;
}
module.exports = { appliquer, charger };
