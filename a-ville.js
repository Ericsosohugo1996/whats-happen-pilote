// a-ville.js — « à Lyon », « au Havre », « aux Sables-d'Olonne » et « de Lyon », « d'Agen », « du Havre » dans les pages lues par Google (janv. 2027).
// Utilisé par city-pages.js, agenda-pages.js, sortie-pages.js, pages-finies.js et pages-stables.js.
"use strict";
const a = (nom) => (/^Le /.test(nom) ? "au " + nom.slice(3) : /^Les /.test(nom) ? "aux " + nom.slice(4) : "à " + nom);
const de = (nom) => (/^Le /.test(nom) ? "du " + nom.slice(3) : /^Les /.test(nom) ? "des " + nom.slice(4) : (/^(hy|hé|[aeiouyàâéèêëîïôœ])/i.test(nom) ? "d’" : "de ") + nom);
module.exports = { a, de };
