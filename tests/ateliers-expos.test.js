// Ateliers et escape games hors de « Expo » (categories.js). Lancer : node tests/ateliers-expos.test.js
const assert = require("assert"), { corrigerCategories } = require("../categories.js");
const c = (title, plus) => { const e = Object.assign({ id: "a", title, category: "Expo", scene: "expo", source: "openagenda", place: "Musée" }, plus); corrigerCategories([e]); return e.category; };
for (const t of ["Atelier tricot", "Stage de dessin intensif", "Escape Game au musée", "« Atelier » : pâte de verre", "Les ateliers du samedi"]) assert.strictEqual(c(t), "Divers", t);
for (const t of ["Atelier en famille à la Bourse de Commerce", "Atelier \"Fabrique tes images\" 3- 6 ans", "Atelier Petite Enfance Les Couleurs"]) assert.strictEqual(c(t), "Famille", t);
for (const t of ["Exposition et ateliers", "Atelier et exposition de vitraux", "Visite-atelier du château", "Le cours Mirabeau : histoire", "L'atelier de Cézanne, visite guidée", "Conférence sur Monet"]) assert.strictEqual(c(t), "Expo", t);
assert.strictEqual(c("Atelier tricot", { category: "Sport" }), "Sport"); assert.strictEqual(c("Atelier", { source: "ticketmaster" }), "Expo");
console.log("ateliers-expos : tout est bon");
