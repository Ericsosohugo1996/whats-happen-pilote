// « Photo souvenir » et « Mon carnet » n'ont pas d'écran « view-… » à eux : app.js ne doit ni remplacer leur geste, ni cacher toute la page.
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../app.js"), "utf8");
assert.ok(!/querySelectorAll\("\.nav-item"\)\.forEach\(b => \{\s*b\.onclick/.test(app), "app.js remplace le geste de tous les boutons de la barre");
assert.ok(/querySelectorAll\("\.nav-item\[data-view\]"\)\.forEach\(b => \{\s*b\.onclick/.test(app));

// showView avec un nom inconnu : rien ne change
const debut = app.indexOf("function showView(name){"), code = app.slice(debut, app.indexOf("\n}", debut) + 2);
const vues = {}; for (const v of ["discover", "detail", "publish", "confirm", "favorites", "photos"]) vues["view-" + v] = { cachee: v !== "discover", classList: { toggle(c, oui) { vues["view-" + v].cachee = oui; } } };
const showView = new Function("document", "window", "choisirVillePublication", "renderFavorites", code + "; return showView;")(
  { getElementById: (id) => vues[id] || null, querySelectorAll: () => [] }, { scrollTo() {} }, () => {}, () => {});
showView(undefined); assert.strictEqual(vues["view-discover"].cachee, false, "page blanche");
showView("favorites"); assert.strictEqual(vues["view-favorites"].cachee, false); assert.strictEqual(vues["view-discover"].cachee, true);
console.log("ok — barre du bas : jamais de page blanche");
