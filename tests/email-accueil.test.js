// email du jeudi : villes peu fournies prévenues à l'inscription (villes-email.js), proposition au premier cœur (idea.js), promesse de l'accueil
const assert = require("assert"), fs = require("fs"), path = require("path"), Module = require("module"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const V = { a: { nom: "Pauvre", lat: 45, lng: 3 }, b: { nom: "Le Riche", lat: 45.3, lng: 3 }, c: { nom: "Seule", lat: 16, lng: -61 }, d: { nom: "Aussi Pauvre", lat: 45.05, lng: 3 } }, vus = [];
const vraie = Module._load;
Module._load = function (n) { return n === "./weekend-email.js" ? { villes: () => V, fabriquer: async (v, d) => { vus.push(d.toISOString().slice(0, 10)); return v === "b" || (v === "a" && d.getDate() === 26) ? {} : null; } } : vraie.apply(this, arguments); };
const M = require("../villes-email.js"); Module._load = vraie;
(async () => {
  const esc = (s) => s.replace(/&/g, "&amp;"), adr = (k) => "/sorties/" + k + "/#wz-mail";
  assert.equal(await M.preparer("2026-12-26"), 3); assert(vus.includes("2027-01-02"), "le week-end suivant compte aussi");
  assert.equal(M.mot("b", "Le Riche", esc, adr), "", "ville bien fournie : rien");
  const t = M.mot("a", "Pauvre", esc, adr); assert(/peu de sorties à Pauvre/.test(t) && t.includes('href="/sorties/b/#wz-mail">Le Riche</a>, à 33\u00a0km'), t);
  assert(!/href/.test(M.mot("c", "Seule", esc, adr)), "aucune ville proche : pas de lien"); assert(!/href/.test(M.mot("a", "Pauvre", esc, () => "")), "pas de page : pas de lien");
  // le premier cœur : une seule fois, seulement si la page de la ville a le formulaire
  const i = lire("idea.js"); assert(i.includes('localStorage.setItem("wz-mail-nudge", "1")') && i.includes("id=\"wz-mail\" data-v=\"") && lire("sortie-pages.js").includes('<div id=\\"wz-mail\\" data-v=\\"'));
  // plus de promesse « 35 000 villes »
  for (const f of ["index.html", "intro-globe.js", "search-pill.js"]) assert(!/plus de 35.000 villes/.test(lire(f)), f);
  console.log("email et accueil : OK");
})().catch((e) => { console.error(e); process.exit(1); });
