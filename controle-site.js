// Whazup — contrôle du vrai site, chaque matin après la mise à jour des données (.github/workflows/controle-site.yml). Déc. 2026.
// alerte-robots.js surveille les robots, gardien-nombre.js le nombre de sorties ; celui-ci ouvre whazup.fr comme un visiteur sur téléphone :
//  1) l'accueil s'affiche, sans erreur ; 2) une ville montre ses sorties ; 3) une fiche s'ouvre avec « Réserver » ;
//  4) les pages lues par Google répondent (ville, sortie, plan du site) ; 5) l'empreinte du code est à jour ;
//  6) « Retour » ramène à la liste (page du week-end et application) ; 7) le formulaire de l'email est là (jamais envoyé) ;
//  8) les prix et les horaires n'ont pas disparu d'un coup, et aucun billet vendu en ligne n'est écrit « Gratuit » ;
//  9) les alertes de sante-fiches.js, qui mesure toutes les villes ; 10) les gestes principaux vont au bout, Surprends-moi compris (controle-gestes.js).
// Passe aussi après chaque mise en ligne du code (fin de « Empreinte du code »).
// Lecture seule : aucun compte, aucune écriture (les envois vers la base sont bloqués), visite non comptée par Cloudflare.
// Un problème doit se produire deux fois de suite pour alerter. Une issue GitHub (donc un e-mail), une seule à la fois, fermée toute seule ensuite.
// Essai sans rien ouvrir :  DRY_RUN=true node controle-site.js      (il faut playwright-core et Chrome)
"use strict";
const { gestes } = require("./controle-gestes.js");
const SITE = process.env.SITE || "https://whazup.fr", VILLE = "lyon", LABEL = "alerte-robot", TITRE = "⚠️ whazup.fr : une page ne marche pas bien";
const MIN_SORTIES = 500,   // sorties des robots à Lyon : environ 1 200 en décembre 2026, dont 400 dans le premier petit fichier
  MIN_PAGES = 10000, MAX_OUVERTURE = 12000,
  // 14 prochains jours de ces villes, du 23 au 25 décembre 2026 : 43 à 47 % des sorties avaient un prix, 84 % une heure
  VILLES_DONNEES = ["paris", "lyon", "marseille", "toulouse", "bordeaux", "nantes"], MIN_PRIX = 33, MIN_HEURES = 70;
const TELEPHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block" };

async function etape(pb, nom, f) { try { const x = await f(); if (x) pb.push("**" + nom + "** : " + x); } catch (e) { pb.push("**" + nom + "** : " + String(e.message).split("\n")[0].slice(0, 200)); } }

async function navigateur(chromium, o) {
  const pb = [], b = await chromium.launch(o.lancement);
  try {
    const c = await b.newContext(TELEPHONE), erreurs = [];
    await c.route(/firestore\.googleapis\.com.*(Write\/channel|:commit)|cloudflareinsights\.com|sibforms\.com/, (r) => r.abort());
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
    const semaine = o.site + "/sorties/" + VILLE + "/ce-week-end/", choisir = async (l) => { if (!(await l.count())) return 0; await l.scrollIntoViewIfNeeded(); return p.evaluate(() => Math.round(scrollY)); };
    await etape(pb, "Email du jeudi", async () => {
      const r = await p.goto(semaine, { waitUntil: "load", timeout: 30000 }); if (!r.ok()) return "page du week-end : réponse " + r.status();
      if (!(await p.locator("#wz-mail input[type=email]").waitFor({ state: "attached", timeout: 8000 }).then(() => 1, () => 0))) return "le formulaire n'apparaît pas sur la page du week-end";
    });
    // une sortie avec sa page rapide, puis une sortie qui ouvre l'application : dans les deux cas, on doit retrouver la liste, au même endroit
    await etape(pb, "Retour à la liste du week-end", async () => {
      for (const [nom, lien, bouton] of [["page rapide", 'a[href^="/sorties/evenement/"]'], ["application", 'a[href^="/?ev="]', "#btn-back-detail"]]) {
        await p.goto(semaine, { waitUntil: "load", timeout: 30000 });
        const l = p.locator(lien).nth(3), y = await choisir(l); if (!y) { o.log("Retour, " + nom + " : pas assez de sorties pour le contrôler"); continue; }
        await l.tap(); await p.waitForURL((u) => u.href !== semaine, { timeout: 15000 });
        if (bouton) { await p.locator("#view-detail #detail-title").waitFor({ state: "visible", timeout: 20000 }); await p.waitForTimeout(2500); await p.locator(bouton).tap(); } else await p.goBack({ waitUntil: "load" });
        const la = await p.waitForURL(semaine, { timeout: 8000 }).then(() => p.waitForTimeout(1000)).then(() => p.waitForFunction((v) => Math.abs(scrollY - v) < 400, y, { timeout: 4000 })).then(() => 1, () => 0);
        if (!la) return nom + " : « Retour » ne ramène pas à la même place dans la liste";
      }
    });
    await etape(pb, "Retour à la liste dans l'application", async () => {
      await p.goto(o.site + "/?ville=" + VILLE + "&page=accueil", { waitUntil: "domcontentloaded", timeout: 30000 }); await pret(); await p.waitForTimeout(6000);
      if (await p.locator("#arrival-screen-overlay").count()) return "l'ancien écran d'accueil cache la page";
      // Nouvel An ou Noël en saison, sinon « Nouveautés »
      const ouvert = await p.evaluate(() => {
        for (const [b, l, c] of [[".nv-ny", "#wz-ny-ov", ".event-card"], [".nv-nl", "#wz-nl-ov", ".event-card"], ["", "#newfinds-overlay", ".explore-pick"]]) {
          if (b) { const x = [...document.querySelectorAll(b)].find((e) => e.getClientRects().length); if (!x) continue; x.click(); } else __newFindsShow();
          const o = document.querySelector(l), f = o && o.querySelectorAll(c); if (f && f.length) { f[Math.min(3, f.length - 1)].click(); return l; }
          if (o) o.remove();
        }
        return "";
      });
      if (!ouvert) { o.log("Retour dans l'application : aucune liste à contrôler aujourd'hui"); return; }
      await p.locator("#view-detail #detail-title").waitFor({ state: "visible", timeout: 10000 }); await p.locator("#btn-back-detail").tap();
      if (!(await p.locator(ouvert).waitFor({ state: "visible", timeout: 4000 }).then(() => 1, () => 0))) return "« Retour » ramène à l'accueil, pas à la liste";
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
    for (const n of ["index.html", "min/app.js", "min/home-v2.js", "min/lot-1.js", "min/lot-6.js"]) if (f[n] && f[n] !== require("crypto").createHash("sha256").update(await lire("/" + (n === "index.html" ? "" : n))).digest("hex").slice(0, 16)) vieux.push(n);
    if (vieux.length) return "pas à jour pour " + vieux.join(", ") + " (relancer « Empreinte du code » sur GitHub)";
  });
  await etape(pb, "Prix et horaires", async () => { const l = []; for (const v of VILLES_DONNEES) l.push(...JSON.parse(await lire("/data/events/" + v + ".json"))); return donnees(l, new Date().toISOString().slice(0, 10), o.log); });
  // chutes repérées le matin même par sante-fiches.js (heures, prix, photos, textes, villes qui se vident) ; pas de fichier du jour : rien à dire
  await etape(pb, "Santé des fiches", async () => sante(o.sante || "data/sante-fiches/dernier.json", new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" })));
  return pb;
}

// part des sorties des 14 prochains jours qui ont un vrai prix et une vraie heure ; « Voir sur place », « Billetterie en ligne »… ne sont pas des prix
function donnees(liste, jour, log) {
  const fin = new Date(Date.parse(jour) + 14 * 864e5).toISOString().slice(0, 10), l = liste.filter((e) => e.date >= jour && e.date <= fin); if (!l.length) return "aucune sortie dans les 14 prochains jours";
  const part = (f) => Math.round(l.filter(f).length / l.length * 100), prix = part((e) => e.price && !/v[ée]rif|voir|billetterie|^payant$/i.test(e.price)), heures = part((e) => e.time && e.time !== "00:00");
  const faux = l.filter((e) => /^gratuit/i.test(e.price || "") && /ticketmaster\.fr|fnacspectacles\.com/.test(e.link || "")), pb = [];
  if (log) log("Sur " + l.length + " sorties : " + prix + " % ont un prix, " + heures + " % une heure");
  if (prix < MIN_PRIX) pb.push("seulement " + prix + " % des sorties ont un prix");
  if (heures < MIN_HEURES) pb.push("seulement " + heures + " % des sorties ont une heure");
  if (faux.length) pb.push(faux.length + " billet(s) vendu(s) en ligne écrit(s) « Gratuit », par exemple « " + faux[0].title + " »");
  return pb.join(" ; ");
}

// lu dans le dépôt, pas sur le site : la mesure du matin n'est pas forcément déjà publiée. Une mesure d'un autre jour ne dit rien.
function sante(fichier, jour) { let s; try { s = JSON.parse(require("fs").readFileSync(fichier, "utf8")); } catch (e) { return ""; } return s.jour === jour ? (s.alertes || []).join(" ; ") : ""; }

async function controler(chromium, o) {
  const une = async () => [...(await navigateur(chromium, o)), ...(await gestes(chromium, o)), ...(await google(o))];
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
  console.log(pb.length ? "PROBLÈMES :\n- " + pb.join("\n- ") : "Tout marche : accueil, ville, fiche, retour à la liste, email, pages Google, prix et horaires, gestes principaux.");
  const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPOSITORY; if (String(process.env.DRY_RUN) === "true" || !token) return;
  await prevenir(pb, async (method, chemin, body) => {
    const r = await fetch("https://api.github.com/repos/" + repo + chemin, { method, headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "User-Agent": "whazup-alerte", "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(method + " " + chemin + " : HTTP " + r.status); return r.json();
  });
}
module.exports = { controler, navigateur, google, donnees, sante, prevenir, TITRE };
if (require.main === module) main().catch((e) => { console.error("Erreur :", e.message); process.exitCode = 1; });
