// Whazup — contrôle du vrai site, chaque matin après la mise à jour des données (.github/workflows/controle-site.yml). Déc. 2026.
// alerte-robots.js surveille les robots, gardien-nombre.js le nombre de sorties ; celui-ci ouvre whazup.fr comme un visiteur sur téléphone :
//  1) l'accueil s'affiche, sans erreur ; 2) une ville montre ses sorties ; 3) une fiche s'ouvre avec « Réserver » ;
//  4) les pages lues par Google répondent (ville, sortie, plan du site) ; 5) l'empreinte du code est à jour.
// Lecture seule : aucun compte, aucune écriture (les envois vers la base sont bloqués), visite non comptée par Cloudflare.
// Un problème doit se produire deux fois de suite pour alerter. Une issue GitHub (donc un e-mail), une seule à la fois, fermée toute seule ensuite.
// Essai sans rien ouvrir :  DRY_RUN=true node controle-site.js      (il faut playwright-core et Chrome)
"use strict";
const SITE = process.env.SITE || "https://whazup.fr", VILLE = "lyon", LABEL = "alerte-robot", TITRE = "⚠️ whazup.fr : une page ne marche pas bien";
const MIN_SORTIES = 500,   // sorties des robots à Lyon : environ 1 200 en décembre 2026, dont 400 dans le premier petit fichier
  MIN_PAGES = 10000, MAX_OUVERTURE = 12000;
const TELEPHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block" };

async function etape(pb, nom, f) { try { const x = await f(); if (x) pb.push("**" + nom + "** : " + x); } catch (e) { pb.push("**" + nom + "** : " + String(e.message).split("\n")[0].slice(0, 200)); } }

async function navigateur(chromium, o) {
  const pb = [], b = await chromium.launch(o.lancement);
  try {
    const c = await b.newContext(TELEPHONE), erreurs = [];
    await c.route(/firestore\.googleapis\.com.*(Write\/channel|:commit)|cloudflareinsights\.com/, (r) => r.abort());
    if (o.preparer) await o.preparer(c);
    const p = await c.newPage();
    p.on("pageerror", (e) => erreurs.push(e.message.slice(0, 150)));
    p.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(o.site) && /\.(js|css|json)(\?|$)/.test(r.url())) erreurs.push("fichier absent : " + r.url().slice(o.site.length)); });
    const pret = () => p.waitForFunction(() => !document.documentElement.classList.contains("wz-boot") && !document.getElementById("splash-screen"), null, { timeout: MAX_OUVERTURE });

    await etape(pb, "Accueil", async () => {
      const r = await p.goto(o.site + "/", { waitUntil: "domcontentloaded", timeout: 30000 }); if (!r.ok()) return "réponse " + r.status();
      await pret(); if (!(await p.locator("#wz-locate-top").waitFor({ state: "visible", timeout: 5000 }).then(() => 1, () => 0))) return "le bouton « Me localiser » n'apparaît pas";
    });
    let fiche = null;
    await etape(pb, "Sorties d'une ville (Lyon)", async () => {
      await p.goto(o.site + "/?ville=" + VILLE, { waitUntil: "domcontentloaded", timeout: 30000 }); await pret();
      const n = await p.waitForFunction(([min, v]) => { const l = allEvents().filter((e) => !e.isPlace && e.source && e.city === v).length; return l >= min && l; }, [MIN_SORTIES, VILLE], { timeout: 15000 }).then((h) => h.jsonValue(), () => 0);
      if (!n) return "moins de " + MIN_SORTIES + " sorties chargées";
      fiche = await p.evaluate((v) => { const j = window.__wzIsoDay(1), e = allEvents().filter((x) => x.source === "ticketmaster" && x.city === v && x.date >= j && /ticketmaster\.fr/.test(x.link || "") && !/gratuit/i.test(x.price || "")).sort((x, y) => x.date.localeCompare(y.date))[0]; return e && { id: e.id, date: e.date, titre: e.title }; }, VILLE);
    });
    if (!fiche) o.log("Pas de billet Ticketmaster à venir à Lyon : la fiche n'est pas contrôlée");
    else await etape(pb, "Fiche d'une sortie", async () => {
      await p.goto(o.site + "/?ev=" + encodeURIComponent(fiche.id) + "&v=" + VILLE + "&d=" + fiche.date, { waitUntil: "domcontentloaded", timeout: 30000 });
      await p.locator("#view-detail #detail-title").waitFor({ state: "visible", timeout: 20000 });
      if (!(await p.locator("#nv-fb a.nv-res").waitFor({ state: "visible", timeout: 8000 }).then(() => 1, () => 0))) return "« Réserver » n'apparaît pas sur « " + fiche.titre + " »";
    });
    if (erreurs.length) pb.push("**Erreurs dans les pages** : " + [...new Set(erreurs)].slice(0, 5).join(" ; "));
  } finally { await b.close(); }
  return pb;
}

async function google(o) {
  const pb = [], lire = async (u) => { const r = await fetch(o.site + u, { headers: { "User-Agent": "whazup-controle/1.0 (+https://whazup.fr)" }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(u + " : réponse " + r.status); return r.text(); };
  await etape(pb, "Page de ville pour Google", async () => { const h = await lire("/sorties/" + VILLE + "/"); if (!/href="\/sorties\/evenement\//.test(h)) return "aucune sortie dans la page de Lyon"; });
  await etape(pb, "Pages des sorties pour Google", async () => {
    const u = [...(await lire("/sorties/sitemap.xml")).matchAll(/<loc>https:\/\/whazup\.fr([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (u.length < MIN_PAGES) return "seulement " + u.length + " adresses dans le plan du site";
    for (const i of [0, 0.25, 0.5, 0.75]) if (!/<h1/.test(await lire(u[Math.floor(i * u.length)]))) return "page vide : " + u[Math.floor(i * u.length)];
  });
  // empreinte.json en retard : les téléphones garderaient l'ancien code jusqu'à 3 jours (voir empreinte.js)
  await etape(pb, "Empreinte du code", async () => {
    const r = await fetch(o.site + "/empreinte.json"); if (!r.ok) return;   // retirée exprès
    const f = (await r.json()).fichiers || {}, vieux = [];
    for (const n of ["index.html", "min/app.js", "min/home-v2.js", "min/nouveau/nouveau.js"]) if (f[n] && f[n] !== require("crypto").createHash("sha256").update(await lire("/" + (n === "index.html" ? "" : n))).digest("hex").slice(0, 16)) vieux.push(n);
    if (vieux.length) return "pas à jour pour " + vieux.join(", ") + " (relancer « Empreinte du code » sur GitHub)";
  });
  return pb;
}

async function controler(chromium, o) {
  const une = async () => [...(await navigateur(chromium, o)), ...(await google(o))];
  const a = await une(); if (!a.length) return a;
  o.log("Premier passage, à confirmer :\n- " + a.join("\n- ")); await new Promise((r) => setTimeout(r, o.pause == null ? 60000 : o.pause));
  const nom = (x) => x.split("** :")[0], b = await une(), vus = new Set(a.map(nom)); return b.filter((x) => vus.has(nom(x)));
}

// une seule issue à la fois : créée, mise à jour, puis fermée quand tout remarche
async function prevenir(pb, api) {
  const deja = (await api("GET", "/issues?state=open&labels=" + LABEL + "&per_page=100")).find((i) => i.title === TITRE);
  const corps = "Le contrôle du site a trouvé :\n\n- " + pb.join("\n- ") + "\n\nQue faire : ouvrir Claude et lui dire « regarde l'alerte sur whazup.fr ».\nCette alerte se fermera toute seule quand tout remarchera.";
  if (pb.length && !deja) await api("POST", "/issues", { title: TITRE, body: corps, labels: [LABEL] });
  else if (pb.length) await api("PATCH", "/issues/" + deja.number, { body: corps });
  else if (deja) { await api("POST", "/issues/" + deja.number + "/comments", { body: "Revenu à la normale.\n\n_Fermée automatiquement par controle-site.js._" }); await api("PATCH", "/issues/" + deja.number, { state: "closed", state_reason: "completed" }); }
}

async function main() {
  const { chromium } = require("playwright-core"), pb = await controler(chromium, { site: SITE, lancement: { channel: "chrome" }, log: console.log });
  console.log(pb.length ? "PROBLÈMES :\n- " + pb.join("\n- ") : "Tout marche : accueil, ville, fiche, pages Google.");
  const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPOSITORY; if (String(process.env.DRY_RUN) === "true" || !token) return;
  await prevenir(pb, async (method, chemin, body) => {
    const r = await fetch("https://api.github.com/repos/" + repo + chemin, { method, headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "User-Agent": "whazup-alerte", "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(method + " " + chemin + " : HTTP " + r.status); return r.json();
  });
}
module.exports = { controler, navigateur, google, prevenir, TITRE };
if (require.main === module) main().catch((e) => { console.error("Erreur :", e.message); process.exitCode = 1; });
