// Les sorties saisies à la main (SEED_EVENTS) vont aussi dans les pages lues par Google, sans doubler celles des robots. Lancer : node tests/saisies.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), S = require("../saisies.js"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const J = "2027-01-02", cay = S.ajouter("cayenne", null, J);
assert.ok(cay.length > 20 && cay.every((e) => e.city === "cayenne" && e.date >= J), "Cayenne n'a pas de fichier de robots : ses saisies suffisent");
assert.strictEqual(S.ajouter("inconnue", null, J), null, "ni robot ni saisie : rien ne change");
const robots = [{ id: "r", source: "openagenda", title: "Autre chose", date: J, city: "cayenne" }]; assert.strictEqual(S.ajouter("inconnue", robots, J), robots);
// la même sortie trouvée par un robot : pas de copie, et la fiche du robot n'est pas modifiée
const s = cay.find((e) => e.time), r = { id: "dt-1", source: "datatourisme", title: s.title, date: s.date, time: s.time, city: s.city, place: s.place, lat: s.lat, lng: s.lng, price: "", link: "https://x" }, avant = JSON.stringify(r);
const l = S.ajouter("cayenne", [r], J); assert.strictEqual(l.length, cay.length, "une saisie en moins, un robot en plus"); assert.ok(!l.some((e) => e.id === s.id)); assert.strictEqual(JSON.stringify(r), avant);
assert.ok(!cay.some((e) => /^(Théâtre|Humour|Danse|Spectacle|Musique classique)$/.test(e.category)), "rubriques du site");
// une sortie passée n'est jamais ajoutée ; une exposition compte à sa prochaine ouverture
assert.ok(S.de("cayenne", "2035-01-01").length === 0);
for (const f of ["city-pages.js", "sortie-pages.js"]) assert.ok(/SAISIES\.ajouter\(key, /.test(lire(f)), f);
console.log("saisies : OK");
