// Titres abîmés par une mise en majuscule automatique (tidy-text.js). Lancer : node tests/titres-propres.test.js
const assert = require("assert"), { retoucher: r, tidyText, cleanTitle } = require("../tidy-text.js");
for (const [a, b] of [["Coup de CŒUr", "Coup de Cœur"], ["Atelier « VŒUx »", "Atelier « Vœux »"], ["Autres ŒUvres", "Autres Œuvres"], ["2ÈME Édition", "2ème Édition"], ["Paris 8EME", "Paris 8eme"], ["16ÈMES Rencontres", "16èmes Rencontres"], ["Venise N'Est Pas en Italie", "Venise N'est Pas en Italie"],
  ["New Year'S Eve", "New Year's Eve"], ["Je T’Aime", "Je T’aime"], ["Frida Kahlo, Icône du Xxe Siècle", "Frida Kahlo, Icône du XXe Siècle"], ["Une Femme Aujourd'Hui", "Une Femme Aujourd'hui"],
  // jamais touchés
  ...["Cap à l'Est", "Marché d'Aime", "Marché d'Elles", "L'Hôtel d'Assézat", "NEW YEAR'S EVE by La Bouche", "La Ferme d'Un'Autre", "Les 3T d'A Côté", "Dj Er 12", "B.R.E.T.O.N.S.", "Le cœur", "Les Vig'S.A."].map((x) => [x, x])])
  assert.strictEqual(r(a), b);
assert.strictEqual(tidyText("LE CŒUR DES SŒURS, 2ÈME ÉDITION"), "Le Cœur des Sœurs, 2ème Édition");
assert.strictEqual(cleanTitle("Chut&#8230; la forêt"), "Chut… la forêt");
console.log("titres propres : tout est bon");
