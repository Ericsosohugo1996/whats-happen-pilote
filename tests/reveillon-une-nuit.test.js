// Un réveillon du 31 décembre qui finit après minuit n'est pas reproposé le soir du 1er janvier ; Surprends-moi écarte les réservations closes.
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), { uneSeuleNuit } = require("../reveillons.js"), M = require("../jours-marche.js");
const f = (title, time, fin, x) => Object.assign({ title, time, horaires: fin ? { debut: time, fin } : undefined, date: "2026-12-31", dateDebut: "2026-12-31", dateFin: "2027-01-01", dateEnd: "2027-01-01", jours: [4, 5] }, x);
const nuit = (...a) => { const e = f(...a); const n = uneSeuleNuit([e]); if (n) { assert.equal(e.date, "2026-12-31"); assert(!e.dateFin && !e.dateEnd && !e.jours); } return !!n; };
assert(nuit("Réveillon de la Saint-Sylvestre au Cabaret", "20:00", "05:00")); assert(nuit("Revue Nuit Magik", "19:00", "05:00")); assert(nuit("Réveillon", "", ""));
assert(nuit("La guinguette", "21:30", "", { description: "Pour le réveillon, le jeudi 31 décembre à 21h30" })); assert(nuit("Soirée Nouvel An", "19:00", ""));
assert(nuit("Réveillon", "20:00", "04:00", { date: "2027-01-01" }), "déjà avancée au 1er janvier par le robot : remise au 31"); assert(nuit("Le Village des Réveillons du 31 Décembre", "12:00", "02:00"));
// vraiment deux jours, ou pas sûr : rien ne change
assert(!nuit("Menu de la Saint-Sylvestre et du jour de l'an", "20:00", "")); assert(!nuit("Nouvel an : réveillon & brunch", "19:30", "")); assert(!nuit("Les Anges Sylvestre", "19:30", "06:00", { description: "le 31 Décembre 2026 et le 1er Janvier 2027 à 19h30" }));
assert(!nuit("Gospel Dream", "16:00", "18:00")); assert(!nuit("Comédie à succès", "19:30", "21:00")); assert(!nuit("Réveillon", "20:00", "04:00", { dateFin: "2027-01-03", dateEnd: "2027-01-03" })); assert(!nuit("Soirée", "23:00", "05:00", { date: "2026-12-18", dateDebut: "2026-12-18", dateFin: "2026-12-19", dateEnd: "2026-12-19" }));

// réservation close, vente terminée, lieu fermé ce jour-là
const J = "2026-12-31", e = (description, x) => Object.assign({ title: "Réveillon", date: J, description }, x), p = (d, x) => M.pasSure(e(d, x), J), leger = (d) => M.pasSure({ title: "Réveillon", date: J, resa: M.extraitResa(e(d)) }, J);
for (const d of ["Réservation obligatoire avant le 10/12 au 06 00 00 00 00", "Date limite de réservation : 24 décembre 2026", "Clotûre des inscriptions le 6 décembre.", "Réservation avant le 15/12/26", "Réservations jusqu'au 20/12/2026", "Inscriptions closes, d'après la billetterie de l'organisateur. Appelle avant de te déplacer.\n\nMenu"]) { assert(p(d), d); assert(leger(d), "petit paquet : " + d); }
for (const d of ["Réservation avant le 31/12", "Réservation au 06 10 12 20 26", "Réservation conseillée. Ouvert de 10 h à 12 h", "Le marché sera exceptionnellement fermé samedi 19 décembre", "Billets avant le spectacle", ""]) if (d !== "Réservation avant le 31/12") assert(!p(d), d);
assert(M.pasSure({ title: "Bonne année", date: "2027-01-01", description: "Le MERRY est exceptionnellement fermé aujourd'hui, 1er janvier." }, "2027-01-01"));
assert.equal(M.limiteResa(e("Réservation avant le 10/12"), J), "Réservation demandée avant le 10 décembre");
// la règle de Surprends-moi
const src = fs.readFileSync(path.join(__dirname, "..", "idea.js"), "utf8"), a = src.indexOf("  var CLOSED_START_RE"), b = src.indexOf("  var BENEV_RE"), c = {}; vm.createContext(c); vm.runInContext(src.slice(a, b), c);
for (const t of ["Bal Réveillon du Nouvel An : Complet", "Bal [complet]", "COMPLET - Gala", "Réveillon Folk COMPLET", "Soirée (sold out)"]) assert(c.isClosed(t), t);
for (const t of ["Dictionnaire (presque) complet de la photographie", "Festival : programme complet", "Repas complet"]) assert(!c.isClosed(t), t);
assert(/WzMarches\.pasSure\(ev, today\(\)\)/.test(src));
console.log("Réveillon d'une seule nuit : tests réussis");
