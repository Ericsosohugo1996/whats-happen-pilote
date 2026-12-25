// Fiche ouverte depuis une liste plein écran (Nouvel An, Noël, Halloween, Nouveautés) : « Retour » ramène à la liste, à la même place. Lancer : node tests/retour-liste.test.js
const assert = require("assert"), fs = require("fs");
const lire = (f) => fs.readFileSync(__dirname + "/../" + f, "utf8"), s = lire("nouveau/fiche.js");
const morceau = (nom) => new RegExp("  function " + nom + "\\([\\s\\S]*?\\r?\\n  \\}").exec(s)[0];
const vue = /  showView = function[\s\S]*?\r?\n  \};/.exec(s)[0].replace("showView = ", "var montrerVue = ");
function monde(trouvee) {
  const html = { style: { overflow: "hidden" } }, ov = { style: { display: "block" }, scrollTop: 740, innerHTML: "la liste", remove() { this.retiree = true; } };
  const m = new Function("ov", "document", "trouvee", `
    var vd = {}, fiche = false, revenir = false, place = null, pile = [], favoris = null, dessous = null;
    var visible = function () { return fiche; }, baseVue = function (n) { fiche = n === "detail"; }, remettre = function () {};
    var openDetail = function () { if (trouvee) montrerVue("detail"); };
    ${vue}\n${morceau("depuisPanneau")}\n${morceau("quitter")}
    return { ouvrir: function () { depuisPanneau(ov, "x"); }, retour: function () { revenir = true; montrerVue("discover"); }, aller: function (n) { montrerVue(n); }, dessous: function () { return dessous; } };`)(ov, { documentElement: html }, trouvee);
  return { m, ov, html };
}
let t = monde(true); t.m.ouvrir();
assert.strictEqual(t.ov.style.display, "none"); assert.strictEqual(t.html.style.overflow, ""); assert.ok(t.m.dessous(), "la liste attend sous la fiche");
t.ov.scrollTop = 0;   // un élément caché perd sa position
t.m.retour();
assert.strictEqual(t.ov.style.display, "block"); assert.strictEqual(t.ov.scrollTop, 740); assert.strictEqual(t.ov.innerHTML, "la liste"); assert.strictEqual(t.html.style.overflow, "hidden"); assert.strictEqual(t.m.dessous(), null);
for (const n of ["discover", "publish"]) {   // logo, menu… : la liste ne revient pas toute seule
  t = monde(true); t.m.ouvrir(); t.m.aller(n);
  assert.strictEqual(t.ov.style.display, "none"); assert.ok(t.ov.retiree); assert.strictEqual(t.m.dessous(), null);
}
t = monde(false); t.m.ouvrir(); assert.strictEqual(t.ov.style.display, "block", "sortie introuvable : on reste dans la liste");
// nav-back.js suit ces listes, même gardées sous la fiche
const nav = lire("nav-back.js");
for (const [f, id] of [["nouvel-an.js", "wz-ny-ov"], ["noel.js", "wz-nl-ov"], ["halloween.js", "wz-hw-ov"]]) {
  assert.ok(nav.includes('"' + id + '"'), id); assert.ok(lire(f).includes('depuisPanneau(document.getElementById("' + id + '"), id)'), f);
}
assert.ok(lire("arrival-screen.js").includes("depuisPanneau(overlay, btn.dataset.id)") && nav.includes('"newfinds-overlay"'), "Nouveautés");
console.log("retour-liste : tout est bon");
