// split-data.js : même titre, même jour, mais dans deux salles = deux sorties ; même salle mal placée = un doublon.
// Lancer : node tests/split-sources.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const rac = path.join(__dirname, ".."), d = fs.mkdtempSync(path.join(os.tmpdir(), "sd-"));
fs.copyFileSync(path.join(rac, "app.js"), path.join(d, "app.js")); fs.mkdirSync(path.join(d, "data", "events"), { recursive: true });
const e = (id, source, title, place, lat, lng, time, x) => Object.assign({ id, source, title, place, lat, lng, time, city: "lyon", date: "2027-01-15", category: "Spectacles", scene: "spectacle", description: "Une description assez longue pour compter.", createdAt: 1 }, x);
const w = (f, l) => fs.writeFileSync(path.join(d, f), JSON.stringify(l));
w("datatourisme-events.json", [e("dt-1", "datatourisme", "Expo Durable", "Musée Gadagne, Lyon", 45.764, 4.827, "10:00")]);
w("ticketmaster-events.json", [e("tm-1", "ticketmaster", "Myra", "Le Ferrailleur, 21 Quai des Antilles, Lyon", 45.76, 4.83, "20:30")]);
w("openagenda-events.json", [
  e("oa-1-2027-01-15", "openagenda", "Myra", "Le Ferrailleur, Quai des Antilles, 69000 Lyon", 45.79, 4.86, "20:30"),
  e("oa-2-2027-01-15", "openagenda", "Festival Drôle", "Salle Victor Hugo, 33 rue Bossuet, Lyon", 45.767, 4.857, "20:00"),
  e("oa-3-2027-01-15", "openagenda", "Festival Drôle", "L'Île Ö, Berge Bertha Von Suttner, Lyon", 45.745, 4.83, "20:00"),
  e("oa-4-2027-01-15", "openagenda", "Expo Durable", "Musée Gadagne, Lyon", 45.764, 4.827, "10:00", { dateDebut: "2027-01-15", dateFin: "2027-01-20", dateEnd: "2027-01-20", horaires: { debut: "10:00" } }),
]);
execFileSync(process.execPath, [path.join(rac, "split-data.js")], { cwd: d, stdio: "pipe" });
const r = JSON.parse(fs.readFileSync(path.join(d, "data", "events", "lyon.json"), "utf8")), REC = require("../recurrence.js");
assert.strictEqual(r.filter((x) => x.title === "Myra").length, 1); console.log("ok — même salle mal placée : un seul exemplaire");
assert.strictEqual(r.filter((x) => x.title === "Festival Drôle").length, 2); console.log("ok — festival dans deux salles : les deux sont montrés");
for (const j of ["2027-01-15", "2027-01-16", "2027-01-20"]) assert.strictEqual(r.filter((x) => x.title === "Expo Durable" && REC.isOpenOn(x, j)).length, 1);
console.log("ok — expo en double sur un jour : ses autres jours restent, sans doublon\n3 tests réussis");
