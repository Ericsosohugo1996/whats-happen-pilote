// « Ajouter à mon agenda » (nouveau/agenda-tel.js). Lancer : node tests/agenda-tel.test.js
"use strict";
const assert = require("assert"), { ics } = require("../nouveau/agenda-tel.js"), T = new Date("2026-12-25T10:00:00Z");
const lire = (s) => { assert(s.split("\r\n").every((l) => Buffer.byteLength(l) <= 75)); return s.replace(/\r\n /g, "").split("\r\n"); };
let l = lire(ics({ id: "a1", title: "Concert, suite; fin", date: "2026-12-31", time: "20:30", place: "Le Sucre, 50 quai Rambaud, 69002 Lyon" }, "https://whazup.fr/?ev=a1", T));
assert(l.includes("DTSTART:20261231T203000")); assert(!l.some((x) => /^DTEND/.test(x)), "aucune fin inventée"); assert(l.includes("SUMMARY:Concert\\, suite\\; fin")); assert(l.includes("TRIGGER:-PT3H")); assert(l.includes("DTSTAMP:20261225T100000Z"));
l = lire(ics({ id: "a2", title: "Bal 🎉".repeat(30), date: "2026-12-31", time: "", place: "" }, "https://whazup.fr/", T));
assert(l.includes("DTSTART;VALUE=DATE:20261231") && l.includes("DTEND;VALUE=DATE:20270101")); assert(l.some((x) => /Horaire à vérifier/.test(x))); assert(!l.some((x) => /VALARM/.test(x)));
l = lire(ics({ id: "a3", title: "Nuit", date: "2026-12-31", horaires: { debut: "23:00", fin: "05:00" } }, "https://whazup.fr/", T)); assert(l.includes("DTSTART:20261231T230000") && l.includes("DTEND:20270101T050000"));
l = lire(ics({ id: "a4", title: "Minuit", date: "2026-12-31", time: "00:00" }, "https://whazup.fr/", T)); assert(l.some((x) => /VALUE=DATE/.test(x)));
console.log("agenda : OK");
