// L'ancien écran d'arrivée ne reste jamais affiché, même ouvert en retard (home-v2.js). Lancer : node tests/ancien-ecran.test.js
const assert = require("assert"), fs = require("fs");
const s = fs.readFileSync(__dirname + "/../home-v2.js", "utf8");
const corps = /    var sansArrivee = function[\s\S]*?childList: true \}\);/.exec(s)[0];
const page = {}, poser = (id) => { page[id] = { remove() { delete page[id]; } }; };
let guet;
poser("arrival-screen-overlay");
new Function("document", "MutationObserver", corps)({ body: {}, getElementById: (id) => page[id] || null }, function (f) { guet = f; this.observe = () => {}; });
assert.deepStrictEqual(Object.keys(page), [], "déjà là au chargement : retiré");
poser("arrival-screen-overlay"); poser("arrival-back-floating"); poser("view-detail"); guet();
assert.deepStrictEqual(Object.keys(page), ["view-detail"], "ouvert en retard : retiré, sans toucher au reste");
console.log("ancien-ecran : tout est bon");
