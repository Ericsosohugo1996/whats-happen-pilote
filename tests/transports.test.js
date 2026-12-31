// « Transports en commun » (route-modes.js) : visible dès que la rue est connue, même sans position exacte. Lancer : node tests/transports.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "../route-modes.js"), "utf8").replace(/\}\)\(\);\s*$/, "window.__t = { transports, fiable, lienPlans, ligne: ligne };})();");
const c = { lat: 48.856578, lng: 2.351828, name: "Paris" };
const w = { window: {}, navigator: { userAgent: "iPhone" }, CITIES: { paris: c }, state: { city: "paris", userPos: null }, distanceToEvent: () => 4.3, console,
  haversineKm: (a, b, x, y) => Math.hypot((x - a) * 111, (y - b) * 73), document: { getElementById: () => null, addEventListener() {} } };
vm.createContext(w); vm.runInContext(src, w);
const { transports, fiable, lienPlans, ligne } = w.window.__t, ici = (place, lat) => ({ title: "Le Cabaret Burlesque", city: "paris", place, lat: lat || c.lat, lng: c.lng });
const seine = ici("La Nouvelle Seine, Sur berges, 3 quai de Montebello, 75005 Paris");
assert(!fiable(seine) && transports(seine));   // vu par Eric le 26/12/2026 : bouton caché à tort
assert(decodeURIComponent(lienPlans(seine)).includes("daddr=La Nouvelle Seine, Sur berges, 3 quai de Montebello, 75005 Paris") && /dirflg=r$/.test(lienPlans(seine)));
for (const p of ["Théâtre de l'Esplanade, Bd Georges Clemenceau, 75003 Paris", "108 allées Paul Riquet, Paris", "Rue de la Gaité, Paris"]) assert(transports(ici(p)), p);
for (const p of ["", "Paris, Paris", "Divers lieux, Paris", "Multi-lieux, Paris", "Coeur de Ville, 75000, Paris", "Lieu à convenir au moment de la réservation, Paris"]) assert(!transports(ici(p)), p);
assert(transports(ici("Salle X, Paris", 48.87)));   // position sûre : comme avant
assert.strictEqual(ligne(seine), "📍 Distance exacte inconnue");
w.state.userPos = { lat: 48.84, lng: 2.3 }; assert.strictEqual(ligne(seine), "📍 À environ 4,3 km de toi");
// une adresse à découvrir : ses coordonnées (nom peu connu, numéro « Vers 20 Rue… »), dans la forme que comprend l'iPhone
const am = { title: "Amagat", isPlace: true, exact: true, city: "paris", place: "Vers 20 Rue X, Paris", lat: 48.85796, lng: 2.396532 };
assert.strictEqual(lienPlans(am), "https://maps.apple.com/?saddr=48.840000,2.300000&daddr=48.857960%2C2.396532&sll=48.857960,2.396532&dirflg=r");
w.navigator = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) Version/26.0" }; w.state.userPos = null; vm.runInContext(src, w);
assert.strictEqual(w.window.__t.lienPlans(am), "https://maps.apple.com/directions?destination=48.857960,2.396532&mode=transit");
assert(w.window.__t.lienPlans(seine).includes("daddr=La%20Nouvelle"), "les sorties : comme avant");
console.log("transports : OK");
