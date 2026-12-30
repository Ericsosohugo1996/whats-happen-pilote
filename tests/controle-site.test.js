// Tests de controle-site.js (alerte) et pages-finies.js — aucun accès réseau.  Lancer :  node tests/controle-site.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const { prevenir, donnees, TITRE } = require("../controle-site.js"), F = require("../pages-finies.js");
(async () => {
  const essai = async (pb, ouvertes) => { const vus = []; await prevenir(pb, async (m, p) => { vus.push(m + " " + p.split("?")[0]); return m === "GET" ? ouvertes : {}; }); return vus.slice(1); };
  const une = [{ number: 7, title: TITRE }], autre = [{ number: 3, title: "autre alerte" }];
  assert.deepStrictEqual(await essai(["x"], autre), ["POST /issues"]);
  assert.deepStrictEqual(await essai(["x"], une), ["PATCH /issues/7"]);
  assert.deepStrictEqual(await essai([], une), ["POST /issues/7/comments", "PATCH /issues/7"]);
  assert.deepStrictEqual(await essai([], autre), []);

  // prix et horaires : une baisse brutale ou un billet « Gratuit » alerte, une journée normale non
  const sorties = (prix, heures) => Array.from({ length: 100 }, (_, i) => ({ title: "S" + i, date: "2026-12-26", price: i < prix ? "Dès 10 €" : "Voir sur place", time: i < heures ? "20:00" : "00:00", link: "https://www.ticketmaster.fr/x" }));
  assert.strictEqual(donnees(sorties(45, 84), "2026-12-25"), "");
  assert.ok(/20 % des sorties ont un prix/.test(donnees(sorties(20, 84), "2026-12-25")));
  assert.ok(/50 % des sorties ont une heure/.test(donnees(sorties(45, 50), "2026-12-25")));
  assert.ok(/1 billet.*« Gratuit », par exemple « Bal »/.test(donnees([...sorties(45, 84), { title: "Bal", date: "2026-12-26", price: "Gratuit", time: "20:00", link: "https://www.ticketmaster.fr/bal" }], "2026-12-25")));
  assert.ok(/aucune sortie/.test(donnees(sorties(45, 84), "2027-03-01")), "sorties trop lointaines ou passées : non comptées");
  // lancé à l'heure par la fin de l'alerte des robots : les deux noms doivent rester les mêmes
  const wf = (f) => fs.readFileSync(path.join(__dirname, "../.github/workflows", f), "utf8");
  // et par la fin de « Empreinte du code », après chaque mise en ligne
  const nomDe = (f) => /^name: (.+?)\r?$/m.exec(wf(f))[1];
  assert.deepStrictEqual(JSON.parse(/workflow_run:\s+workflows: (\[.+\])/.exec(wf("controle-site.yml"))[1]), [nomDe("alerte-robots.yml"), nomDe("empreinte.yml")]);

  const d = fs.mkdtempSync(path.join(os.tmpdir(), "finies-"));
  const page = (slug, titre, o) => fs.writeFileSync(path.join(d, slug + ".html"), "<h1 class=\"ev\">" + titre + "</h1>\n<h2>Où ?</h2>\n<p><b>Salle &amp; Cie</b></p>\n" + (o ? F.marque(o) : ""));
  page("passee", "Bal &amp; fête", { fin: "2026-12-22", v: "lyon", ids: ["a--b>"] });
  page("vieille", "Vieille", { fin: "2026-11-01", v: "lyon", ids: ["v"] });
  page("retiree", "Retirée", { fin: "2026-12-30", v: "lyon", ids: ["r"] });
  page("reunie", "Réunie", { fin: "2026-12-30", v: "lyon", ids: ["ancien"] });
  page("vivante", "Vivante", { fin: "2026-12-30", v: "lyon", ids: ["ok"] });
  page("sansmarque", "Sans marque");
  const nuit = (today) => {
    const avant = F.lire(d); for (const f of fs.readdirSync(d)) fs.unlinkSync(path.join(d, f));
    const n = F.ecrire({ avant, faites: new Set(["vivante"]), versPage: new Map([["ancien", "/sorties/evenement/vivante"]]), parVille: new Map(), cities: { lyon: "Lyon" }, citySlug: { lyon: "lyon" }, today,
      addDays: (x, k) => new Date(Date.parse(x) + k * 864e5).toISOString().slice(0, 10), longDate: (x) => x, esc: (s) => String(s).replace(/&/g, "&amp;"), clip: (s) => s, carte: () => "", dossier: d, base: "/sorties/evenement/", SITE: "https://whazup.fr", OUT: "sorties",
      shell: (o) => "<title>" + o.title + "</title>\n" + o.body });
    return { n, fichiers: fs.readdirSync(d).sort(), lire: (s) => fs.readFileSync(path.join(d, s + ".html"), "utf8") };
  };
  let r = nuit("2026-12-24");
  assert.deepStrictEqual(r.n, { terminees: 1, retirees: 1, redirigees: 1 });
  assert.deepStrictEqual(r.fichiers, ["passee.html", "retiree.html", "reunie.html"]);
  assert.ok(/est terminée depuis le 2026-12-22/.test(r.lire("passee")) && /noindex/.test(r.lire("passee")) && /<h1 class="ev">Bal &amp; fête</.test(r.lire("passee")) && /Salle &amp; Cie/.test(r.lire("passee")));
  assert.ok(/plus à l’agenda/.test(r.lire("retiree")) && !/terminée|annulé/.test(r.lire("retiree")));
  assert.ok(/url=\/sorties\/evenement\/vivante"/.test(r.lire("reunie")));
  r = nuit("2026-12-25"); assert.strictEqual(r.fichiers.length, 3); assert.ok(/<h1 class="ev">Bal &amp; fête</.test(r.lire("passee")));   // relue la nuit suivante, sans déformer le titre
  r = nuit("2027-01-22"); assert.ok(!r.fichiers.includes("passee.html") && r.fichiers.includes("retiree.html"));                          // 30 jours après la fin : effacée
  fs.rmSync(d, { recursive: true });
  console.log("tests controle-site et pages-finies réussis");
})().catch((e) => { console.error(e); process.exit(1); });
