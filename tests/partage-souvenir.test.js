// Partager un souvenir : menu refermé = rien d'autre ; photo arrivée trop tard pour le téléphone = un second toucher, sans la télécharger deux fois. Lancer : node tests/partage-souvenir.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), s = lire("souvenirs.js");
const a = s.indexOf("    async function doShare() {"), b = s.indexOf('    document.getElementById("souvenir-detail-share").addEventListener("click", doShare);', a);
const c = s.indexOf("    if (sendBtn) {", b), d = s.indexOf('    overlay.querySelectorAll(".souvenir-share-opt")', c);
assert(a > 0 && b > a && c > b && d > c);
const err = (n) => Object.assign(new Error(n), { name: n });
function page(refus) {
  const vu = { liens: 0, fenetres: 0, telecharge: 0, envois: 0 }; let clic;
  const ctx = { console: { error() {} }, File: class {}, fetch: async () => { vu.telecharge++; return { ok: true, blob: async () => ({ type: "image/jpeg" }) }; },
    navigator: { canShare: () => true, share: async (x) => { const r = refus.shift(); if (r) throw err(r); if (x.files) vu.envois++; else vu.liens++; }, clipboard: { writeText: async () => { throw err("NotAllowedError"); } } },
    prompt: () => { vu.fenetres++; }, s: { photoUrl: "https://photo", placeName: "Expo" }, shareText: "", shareLink: "", sendBtn: { textContent: "", addEventListener: (_, f) => { clic = f; } } };
  vm.createContext(ctx); vm.runInContext(s.slice(a, b) + s.slice(c, d) + "\nthis.lien = doShare;", ctx);
  return { vu, lien: ctx.lien, toucher: () => clic(), bouton: ctx.sendBtn };
}
(async () => {
  let p = page(["AbortError"]); await p.lien(); assert.strictEqual(p.vu.fenetres, 0, "menu refermé : pas de fenêtre « Copie ce lien »");
  p = page(["NotAllowedError"]); await p.toucher(); assert(/prête/.test(p.bouton.textContent)); assert.strictEqual(p.bouton.disabled, false); assert.strictEqual(p.vu.fenetres, 0);
  await p.toucher(); assert.deepStrictEqual([p.vu.envois, p.vu.telecharge], [1, 1]); assert(/Envoyer la photo/.test(p.bouton.textContent));
  p = page(["NotAllowedError", "NotAllowedError"]); await p.toucher(); await p.toucher(); assert.strictEqual(p.vu.liens, 1, "toujours refusé : le lien, comme avant");
  // « Trouvée avec Surprends-moi » : seulement si c'est vrai, pas pour une sortie choisie sur sa fiche
  const k = lire("nouveau/surprise.js"); assert(/importKey: \(s\.fiche \? "fiche-" : "surprise-"\) \+ s\.id/.test(k) && /if \(!s\.fiche\) mesure\("s-souvenir"\)/.test(k));
  console.log("Partage d'un souvenir : tests réussis");
})().catch((e) => { console.error(e); process.exit(1); });
