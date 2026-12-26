// Recherche de communes : l'appli et le limiteur de demandes (geocode-throttle.js) visent la même adresse officielle, dite dans la page Confidentialité.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
for (const f of ["app.js", "geocode-throttle.js"]) assert(lire(f).includes("data.geopf.fr/geocodage/search"), f);
assert(!lire("app.js").includes("api-adresse.data.gouv.fr"), "ancien service, arrêt annoncé");
assert(lire("confidentialite.html").includes("data.geopf.fr"));

(async () => {
  let envois = 0, enCours = 0, max = 0;
  const window = { fetch: async () => { envois++; max = Math.max(max, ++enCours); await new Promise((r) => setTimeout(r, 5)); enCours--; return { ok: true, clone() { return this; } }; } };
  new Function("window", lire("geocode-throttle.js"))(window);
  const u = (q) => "https://data.geopf.fr/geocodage/search/?q=" + q;
  await Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 1, 2].map((q) => window.fetch(u(q))));
  assert.strictEqual(envois, 8); assert(max <= 4);
  console.log("adresses : OK");
})();
