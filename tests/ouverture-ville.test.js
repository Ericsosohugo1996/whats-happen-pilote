// Visiteur qui revient : « Ce soir », choisi pendant l'ouverture, n'est plus effacé quand fast-open.js remet sa ville
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert"), src = fs.readFileSync(path.join(__dirname, "..", "fast-open.js"), "utf8");
function ouvrir(etat) {
  const attente = [], ctx = { console, URL, Date, JSON, Set, CITIES: { lyon: {}, paris: {} }, __hasPickedCity: false, state: Object.assign({ selectedCategories: new Set() }, etat), localStorage: { getItem: () => '{"city":"lyon"}', setItem() {} }, location: { search: "" }, navigator: {}, setTimeout: (f) => attente.push(f), addEventListener() {},
    document: { readyState: "complete", createElement: () => ({}), head: { appendChild() {} } }, renderDiscover() {}, renderCategoryChips() {} };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); while (attente.length) attente.shift()();
  return ctx.state;
}
const meme = ouvrir({ city: "lyon", selectedPeriod: "wz-tonight" }); assert.strictEqual(meme.city, "lyon"); assert.strictEqual(meme.selectedPeriod, "wz-tonight");
const autre = ouvrir({ city: "paris", selectedPeriod: "wz-tonight" }); assert.strictEqual(autre.city, "lyon"); assert.strictEqual(autre.selectedPeriod, null, "choisi pour une autre ville : effacé, puis recalculé");
console.log("ouverture sur sa ville : OK");
