// Une même soirée vendue par Fnac Spectacles et par See Tickets sur OpenAgenda : une seule fiche. node tests/doublons-billetteries.test.js
const assert = require("assert"), { retirerDoublons, memeSortie } = require("../doublons.js");
const f = (agence, title, place, plus) => Object.assign({ id: agence + title, source: "openagenda", city: "cherbourg", date: "2027-02-10", time: "20:30", title, place, lat: 49.63552, lng: -1.659125, link: "https://openagenda.com/" + agence + "/events/x", description: "" }, plus);
const A = "Agora - Espace cultures, rue du Thivet, 50120", B = "Agora Espace Cultures, Avenue du Thivet 50120 Cherbourg en Cotentin";
const court = f("seeticket", "Le Secret", B, { lat: 49.635322, lng: -1.660563, price: "Tarif : 17,80 €", description: "LE SECRET - LEO BRIÈRE (MENTALISME)" }), long = f("fnac-spectacles", "Léo Brière - Le Secret - Tournée", A);
const r = retirerDoublons([{ ...court }, { ...long }], { rememberOldId() {} });
assert.strictEqual(r.items.length, 1); assert.strictEqual(r.items[0].title, "Léo Brière - Le Secret"); assert.ok(/17,80/.test(r.items[0].price), "le prix est gardé");
assert.ok(!memeSortie({ ...court, description: "Un autre spectacle" }, long), "description qui ne nomme pas l'artiste : deux fiches");
assert.ok(!memeSortie({ ...court, time: "18:00" }, long), "autre heure : deux séances");
assert.ok(!memeSortie(court, { ...long, link: court.link }), "même billetterie : rien ne change");
console.log("6 vérifications réussies");
