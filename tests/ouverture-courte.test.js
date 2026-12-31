// Ouverture du bonhomme : 2 s à la première visite, clin d'œil fini avant de partir (accord d'Eric, 31/12/2026). Lancer :  node tests/ouverture-courte.test.js
"use strict";
const assert = require("assert"), s = require("fs").readFileSync(require("path").join(__dirname, "..", "nouveau", "ouverture-3d.js"), "utf8");
const duree = +/revient \? \d+ : (\d+)\)/.exec(s)[1], ouvert = +/OPEN = ([\d.]+)/.exec(s)[1], paupiere = +/\(t - OPEN\) \/ ([\d.]+)/.exec(s)[1];
assert(duree <= 2000, "l'accueil est déjà prêt derrière lui"); assert(duree >= (ouvert + paupiere) * 1000, "l'œil doit être rouvert avant qu'il parte");
console.log("1 test réussi");
