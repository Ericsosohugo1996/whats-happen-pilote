// Tests de agenda-pages.js — aucun accès réseau.  Lancer :  node tests/agenda-pages.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const { agenda, PAR_PAGE } = require("../agenda-pages.js");
const ici = process.cwd(), d = fs.mkdtempSync(path.join(os.tmpdir(), "agenda-")); process.chdir(d);
try {
  const s = (i, date, fin) => ({ titre: "Sortie <" + i + ">", href: "/sorties/evenement/s-" + i, date, fin: fin || "", lieu: "Salle" });
  const grande = []; for (let i = 0; i < PAR_PAGE + 50; i++) grande.push(s("g" + i, "2027-01-15"));
  const urls = agenda({ today: "2026-12-23", SITE: "https://whazup.fr", OUT: "sorties", longDate: (x) => x, esc: (t) => String(t).replace(/</g, "&lt;").replace(/>/g, "&gt;"), shell: (o) => "<meta charset=\"utf-8\">" + o.canonical + "\n" + o.body,
    villes: [{ nom: "Lyon", slug: "lyon", pageVille: "/sorties/lyon/", sorties: grande.concat(s("deja", "2026-11-02", "2027-03-01")) }, { nom: "Vichy", slug: "vichy", pageVille: "", sorties: [s("v", "2027-01-02")] }, { nom: "Vide", slug: "vide", pageVille: "", sorties: [] }] });
  assert.deepStrictEqual(urls.map((u) => u.replace("https://whazup.fr/sorties/agenda/", "")).sort(), ["", "lyon/", "lyon/2027-01-2/", "lyon/2027-01/", "vichy/"]);
  const lire = (u) => fs.readFileSync(path.join("sorties/agenda", u, "index.html"), "utf8"), tout = ["lyon/2026-12", "lyon/2027-01", "lyon/2027-01-2", "vichy"].map(lire).join("");
  // un mois presque vide (1 sortie) reste ouvert aux visiteurs, mais n'est ni dans le plan du site ni proposé à Google
  assert.ok(/noindex,follow/.test(lire("lyon/2026-12")) && !/noindex/.test(lire("lyon/2027-01") + lire("lyon") + lire("vichy") + lire("")));
  // chaque sortie est dans l'agenda, une seule fois
  for (const x of grande.map((g) => g.href).concat("/sorties/evenement/s-deja", "/sorties/evenement/s-v")) assert.strictEqual(tout.split("\"" + x + "\"").length, 2, x);
  assert.ok(/jusqu’au 2027-03-01/.test(lire("lyon/2026-12")));                      // déjà commencée : rangée dans le mois en cours
  assert.ok(!/<g0>/.test(tout) && /agenda\/lyon\/"/.test(lire("")) && !/vide/.test(lire("")));
} finally { process.chdir(ici); fs.rmSync(d, { recursive: true }); }
console.log("tests agenda-pages réussis");
