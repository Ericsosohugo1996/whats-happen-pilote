/* Petit paquet des prochains jours d'une très grande ville (data/events/paris.soon.json), rangé en colonnes : les noms des champs
 ne sont écrits qu'une fois et les valeurs semblables se suivent, donc un quart de moins à télécharger. Rien n'est perdu.
 Écrit par split-data.js, relu par nouveau/vitesse.js. Une liste ordinaire est rendue telle quelle.
 Forme : { n: nombre, c: { champ: [valeurs] ou { i: [rangs], v: [valeurs] } } }, la 2e quand le champ manque à certaines sorties.
 POUR ANNULER : dans split-data.js, remplacer « COLONNES.ecrire(soon) » par « soon ». */
"use strict";
function ecrire(liste) {
  var c = {};
  liste.forEach(function (e, i) {
    Object.keys(e).forEach(function (k) {
      if (e[k] === undefined) return;
      var x = Object.prototype.hasOwnProperty.call(c, k) ? c[k] : (c[k] = { i: [], v: [] });
      x.i.push(i); x.v.push(e[k]);
    });
  });
  Object.keys(c).forEach(function (k) { if (c[k].v.length === liste.length) c[k] = c[k].v; });
  return { n: liste.length, c: c };
}
module.exports = { ecrire };
