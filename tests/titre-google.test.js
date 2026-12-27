// Titres des pages de sorties dans Google : la ville et la date restent toujours lisibles. Lancer : node tests/titre-google.test.js
const assert = require("assert"), G = require("../titre-google.js");
assert.strictEqual(G.date("du mercredi 3 février au vendredi 5 février"), "du 3 au 5 février");
assert.strictEqual(G.date("du mardi 29 décembre au vendredi 1er janvier"), "du 29 décembre au 1er janvier");
assert.strictEqual(G.date("jusqu’au samedi 30 janvier"), "jusqu’au 30 janvier");
assert.strictEqual(G.titre({ quoi: "Bel-Ami - Tournée", ville: "Melun", quand: "samedi 30 janvier" }), "Bel-Ami – Melun, 30 janvier | Whazup");
const long = G.titre({ quoi: "Conférence au Musée Soulages : \"la Sculpture Comme Architecture de l'espace", ville: "Rodez", quand: "mercredi 13 janvier" });
assert.ok(long.length <= G.MAX && /… – Rodez, 13 janvier$/.test(long), long);
assert.strictEqual(G.couper("Visite de la ferme et de la fromagerie", 30), "Visite de la ferme…", "pas de petit mot avant les points de suspension");
const a = { quoi: "Projection Ciné-mômes à la médiathèque pour les petits", ville: "La Rochelle", quand: "mardi 29 décembre" }, b = { ...a, quoi: a.quoi.replace("petits", "grands") };
assert.strictEqual(G.titre(a), G.titre(b)); assert.notStrictEqual(G.titre({ ...a, entier: 1 }), G.titre({ ...b, entier: 1 }));
assert.ok(/ – Le Kiwi, Toulouse, 3 mars/.test(G.titre({ quoi: "Atelier", ville: "Toulouse", quand: "mercredi 3 mars", lieu: "Le Kiwi" })));
console.log("titre-google : tout est bon");
