// « Photo souvenir » s'ouvre au toucher, sans attendre la position du téléphone. Lancer : node tests/photo-souvenir-tout-de-suite.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const js = lire("souvenirs.js"), clic = /btn\.addEventListener\("click", function \(\) \{\s*(if \(state\.userPos\)[\s\S]*?)\n      \}\);/.exec(js);
assert(clic, "le bouton « Photo souvenir » a changé : relire ce test");
const jouer = (pos, geo) => { const vu = []; new Function("state", "navigator", "openAddSouvenirModal", "lieuProche", clic[1])({ userPos: pos }, { geolocation: geo }, (p) => { vu.push(["ouvre", p]); return (o) => vu.push(["situe", o]); }, (lat, lng) => ({ lat, lng })); return vu; };
assert.deepStrictEqual(jouer({ lat: 1, lng: 2 }), [["ouvre", { lat: 1, lng: 2 }]]);                       // position déjà connue
assert.deepStrictEqual(jouer(null, { getCurrentPosition() {} }), [["ouvre", {}]]);                         // téléphone muet : ouvert quand même
assert.deepStrictEqual(jouer(null, { getCurrentPosition(ok, non) { non({ code: 1 }); } }), [["ouvre", {}]]);
assert.deepStrictEqual(jouer(null, undefined), [["ouvre", {}]]);
assert.deepStrictEqual(jouer(null, { getCurrentPosition(ok) { ok({ coords: { latitude: 3, longitude: 4 } }); } }), [["ouvre", {}], ["situe", { lat: 3, lng: 4 }]]);
// le lieu trouvé ensuite n'écrase jamais ce que le visiteur a écrit, ni une fenêtre fermée ou en cours d'enregistrement
const situer = /return function situer\(ou\) \{([\s\S]*?)\n    \};/.exec(js)[1];
assert(/!overlay\.isConnected \|\| prefill\.lat \|\| [^\n]*disabled\) return/.test(situer) && /if \(placeEdited \|\| placeInput\.style\.display !== "none"[^\n]*return;[\s\S]*chosenPlace = /.test(situer));
// touché pendant le premier écran écrit dans la page : les fichiers des grands boutons partent tout de suite
assert(/if \(window\.__wzTouche\) return charger\(\);/.test(lire("plus-tard.js")));
console.log("photo souvenir : tout est bon");
