// « ← Retour » de l'écran des bars ouvert par whazup.fr/#bars : l'écran se rouvrait aussitôt (31/12/2026)
const assert = require("assert"), fs = require("fs"), path = require("path");
const code = /    var ici = location\.href;\n[\s\S]*?pushed--; break; \} \}\n/.exec(fs.readFileSync(path.join(__dirname, "..", "nav-back.js"), "utf8"))[0];
function ouvrir(hash, pushed) {   // petit historique : adresses, la dernière est celle affichée
  const h = ["https://whazup.fr/?ville=paris" + hash], location = { get href() { return h[h.length - 1]; }, get hash() { return (/#.*/.exec(h[h.length - 1]) || [""])[0]; }, pathname: "/", search: "?ville=paris" };
  const history = { state: null, pushState: (e, t, u) => h.push(new URL(u, "https://whazup.fr").href), replaceState: (e, t, u) => { h[h.length - 1] = new URL(u, "https://whazup.fr").href; } };
  new Function("location", "history", "pushed", "d", code)(location, history, pushed, pushed + 1);
  return h.map((x) => x.replace("https://whazup.fr/?ville=paris", "/"));
}
for (const l of ["#bars", "#inscrire-bar", "#inscrire-lieu"]) assert.deepStrictEqual(ouvrir(l, 0), ["/", "/" + l]);
assert.deepStrictEqual(ouvrir("#bars", 1), ["/#bars", "/#bars"], "un écran ouvert par-dessus ne change rien");
assert.deepStrictEqual(ouvrir("#autre", 0), ["/#autre", "/#autre"], "les autres adresses ne changent pas");
console.log("retour de l'écran des bars : bon");
