// Une randonnée, une balade ou un loto n'est pas rangé avec les expositions ; une visite ou une exposition n'en sort jamais
const assert = require("assert"), { corrigerCategories } = require("../categories.js");
const c = (title, description, category = "Expo", source = "datatourisme") => { const e = { title, description, category, source }; corrigerCategories([e]); return e.category; };
const cas = {
  Sport: ["Balade raquettes au coucher de soleil et luge", "Randonnée au clair de lune"],
  Divers: ["Sortie accompagnée : Observation des rapaces", "Sortie Nature - Découverte des Oiseaux du Bagnas", "Après-midi jeux de société", "Loto: AVF Salon-de-Provence", "Jeu de piste à la découverte de Guebwiller", "Atelier poterie"],
  Famille: ["Balade contée en famille"],
  Expo: ["Visite guidée : Balade à Saint Esprit", "Balade muséale « le Musée Cernuschi de Paris »", "Conférence : Marco Polo, le voyageur des merveilles", "Exposition et balade", "Visite guidée de Saint-Malo : la Cité corsaire", "Les couleurs de Matisse", "Galerie des jeux de société"]
};
let ko = 0;
for (const k in cas) for (const t of cas[k]) if (c(t) !== k) { ko++; console.log("KO  ", t, "→", c(t), "au lieu de", k); }
assert.strictEqual(c("Balade en mer", "Une exposition de marines du XIXe siècle"), "Expo");
assert.strictEqual(c("Conférence musicale", "", "Musique"), "Musique");
assert.strictEqual(ko, 0); console.log("pas-une-expo : tout est bon");
