// Les sorties d'une ville déjà reçues ne sont jamais effacées par la réponse « vide » du démarrage (02/01/2027 : à Gap, sur un téléphone lent, un lien reçu disait
// « Cette sortie n'est plus dans notre liste » alors qu'elle y était). Aucun accès réseau. Lancer : node tests/sorties-gardees.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), s = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const a = s.indexOf('fetch("/datatourisme-events.json")'), b = s.indexOf("// Événements publiés par les utilisateurs", a); assert(a > 0 && b > a, "chargement de départ introuvable dans app.js");
const charger = async (reponse, state) => {
  new Function("fetch", "state", "renderDiscover", "console", s.slice(a, b))(() => Promise.resolve({ ok: true, json: () => Promise.resolve(reponse) }), state, () => {}, console);
  await new Promise((ok) => setTimeout(ok, 20)); return state;
};
(async () => {
  const plein = () => ({ dataTourismeEvents: [{ id: "e" }], dataTourismePlaces: [{ id: "l" }], osmBars: [{ id: "b" }] });
  assert.deepStrictEqual(await charger([], plein()), plein(), "réponse vide : rien n'est effacé");
  const n = await charger([{ id: "n" }], { dataTourismeEvents: [], dataTourismePlaces: [], osmBars: [] });
  assert(["dataTourismeEvents", "dataTourismePlaces", "osmBars"].every((k) => n[k].length === 1 && n[k][0].id === "n"), "sans data-loader.js, les gros fichiers servent comme avant");
  console.log("sorties-gardees : tout est bon");
})();
