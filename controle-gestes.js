// Whazup — les gestes principaux d'un visiteur, refaits dans un vrai navigateur au format téléphone. 30 déc. 2026.
// Pourquoi : du 28 au 30 décembre 2026, l'enveloppe de « Surprends-moi » restait vide. Aucun message d'erreur, et aucun contrôle ne la touchait.
// Ici, chaque geste va au bout et regarde le RÉSULTAT à l'écran (l'enveloppe s'ouvre et montre une sortie), pas seulement l'absence d'erreur.
// AVANT une mise en ligne : sur le dossier du dépôt (.github/workflows/gestes.yml, à chaque demande de fusion). Rouge = on ne fusionne pas.
// APRÈS, et chaque matin : sur whazup.fr (controle-site.js).
//   DOSSIER=. node controle-gestes.js         le code du dossier (fabriquer min/ avant : node alleger.js && node empreinte.js)
//   node controle-gestes.js                   whazup.fr            NAVIGATEUR=webkit : le moteur de Safari, au lieu de Chrome
// Lecture seule : aucun compte, aucune écriture, aucun total dans « Mes chiffres » (tous ces envois sont bloqués).
// Un nouveau bouton principal = un geste de plus dans GESTES.
"use strict";
const fs = require("fs"), path = require("path");
const VILLE = "lyon", AUTRE = "Marseille", ATTENTE = 12000;
const TELEPHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block" };
const INTERDITS = /firestore\.googleapis\.com.*(Write\/channel|:commit)|identitytoolkit|securetoken|whazup-chiffres|cloudflareinsights\.com|sibforms\.com/;

// ---------- outils : on touche ce qui se voit, et on attend le résultat ----------
const voir = (p, quoi, css, o = {}) => (o.texte ? p.locator(css + ":visible").filter({ hasText: o.texte }) : p.locator(css + ":visible")).first().waitFor({ state: "visible", timeout: ATTENTE }).catch(() => { throw new Error(quoi + " n'apparaît pas"); });
// plusieurs écrans se superposent : on vise le premier élément qui est vraiment au-dessus, comme un doigt
const toucher = async (p, quoi, css, texte) => {
  const tous = texte ? p.locator(css + ":visible").filter({ hasText: texte }) : p.locator(css + ":visible"); await tous.first().waitFor({ timeout: ATTENTE }).catch(() => { throw new Error(quoi + " n'apparaît pas"); });
  let n = -1; for (const fin = Date.now() + ATTENTE; n < 0 && Date.now() < fin; n < 0 && await p.waitForTimeout(200)) n = await tous.evaluateAll((l) => l.findIndex((x) => { const r = x.getBoundingClientRect(), d = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return d && (x.contains(d) || d.contains(x) && d.closest("button,a") === x); }));
  await tous.nth(Math.max(0, n)).tap({ timeout: ATTENTE }).catch((e) => { throw new Error("impossible de toucher " + quoi + (/intercepts pointer/.test(e.message) ? " (quelque chose est par-dessus)" : "")); });
};
const attendre = (p, sinon, f, arg) => p.waitForFunction(f, arg, { timeout: ATTENTE, polling: 200 }).catch(() => { throw new Error(sinon); });
const texte = (p, css) => p.locator(css).first().innerText().then((t) => t.replace(/\s+/g, " ").trim());
const CARTE = ".nv-aff", COEUR = '#nv-fb button[aria-label*="avori"], #nv-fb button:has-text("Favori")';
async function ouvrirFiche(p) { await toucher(p, "la première sortie", CARTE); await voir(p, "La fiche", "#view-detail #detail-title"); if (!(await texte(p, "#detail-title"))) throw new Error("la fiche s'ouvre sans titre"); }

const GESTES = {
  "Accueil": async (p) => { await voir(p, "La recherche", "#nv-q"); await attendre(p, "moins de 3 sorties sur l'accueil", () => [...document.querySelectorAll(".nv-aff")].filter((x) => x.offsetWidth && x.textContent.trim()).length >= 3);
    // personne ne touche à rien : la page doit se reposer. Une mention enlevée et remise sans fin occupait le téléphone (2 janv. 2027)
    const n = await p.evaluate(() => new Promise((ok) => { let n = 0; const m = new MutationObserver((l) => l.forEach((r) => r.addedNodes.forEach((x) => { if (x.className === "wz-amb-tag") n++; }))); m.observe(document.body, { childList: true, subtree: true }); setTimeout(() => { m.disconnect(); ok(n); }, 3000); }));
    if (n > 90) throw new Error("la page travaille sans arrêt (" + n + " mentions remises en 3 s)"); },
  "Fiche et retour": async (p) => { await ouvrirFiche(p); await voir(p, "« J'y vais »", "#nv-fb button", { texte: /J.y vais/ }); await toucher(p, "« Retour »", "#btn-back-detail"); await voir(p, "L'accueil après « Retour »", "#nv-q"); },
  "Changer de ville": async (p) => {
    await toucher(p, "le nom de la ville", '[aria-label="Changer de ville"]'); await toucher(p, AUTRE, "button.row", AUTRE); await toucher(p, "« Voir les sorties »", "button.go");
    await voir(p, "Le nouveau nom de ville", '[aria-label="Changer de ville"]', { texte: AUTRE }); await voir(p, "Une sortie à " + AUTRE, CARTE);
  },
  "Choisir un jour": async (p) => { await toucher(p, "« Demain »", "button", /^\s*Demain/); await attendre(p, "aucune sortie de demain ne s'affiche", () => [...document.querySelectorAll(".nv-aff")].some((x) => x.offsetWidth && /demain/i.test(x.textContent))); },
  "Recherche": async (p) => {
    await toucher(p, "la recherche", "#nv-q"); await voir(p, "L'écran de recherche", "#nv-rq"); await p.locator("#nv-rq").pressSequentially("concert", { delay: 60 });
    // dans l'écran de recherche lui-même : l'accueil, derrière, a aussi ses cartes et son nombre de sorties
    await attendre(p, "« concert » ne trouve rien", () => { const e = document.getElementById("nv-rech"); return /[1-9]\d* sorties?.*concert/i.test(e.querySelector(".nr-d span").textContent) && [...e.querySelectorAll(".nv-aff")].some((x) => x.offsetWidth); });
    await toucher(p, "le premier résultat", "#nv-rech " + CARTE); await voir(p, "La fiche", "#view-detail #detail-title"); if (!(await texte(p, "#detail-title"))) throw new Error("la fiche s'ouvre sans titre");
  },
  "Une idée ?": async (p) => { await toucher(p, "« Une idée ? »", "#nav-idea"); await toucher(p, "une envie", "button.id-m", "Gratuit"); await voir(p, "Une sortie gratuite", CARTE); },
  "Favoris": async (p) => {
    await ouvrirFiche(p); const t = await texte(p, "#detail-title");
    // fiche lue plus bas : le cœur ne doit pas la faire remonter (vu sur l'iPhone d'Eric, 30 déc. 2026)
    await attendre(p, "la fiche ne défile pas", () => { window.scrollTo(0, 300); return window.scrollY > 250; }); await toucher(p, "le cœur", COEUR);
    await attendre(p, "le nombre du cœur ne passe pas à 1", () => [...document.querySelectorAll(".nv-badge")].some((x) => !x.hidden && x.textContent.trim() === "1"));
    await p.waitForTimeout(300); if (await p.evaluate(() => window.scrollY) < 200) throw new Error("le cœur fait remonter la fiche tout en haut");
    if (await p.locator(COEUR).first().getAttribute("aria-pressed") !== "true") throw new Error("le cœur touché ne se remplit pas");
    await toucher(p, "« Mes favoris »", '.nv-btn[aria-label*="avori"]'); await attendre(p, "la sortie gardée n'est pas dans la liste", (x) => [...document.querySelectorAll("#favorites-list .event-card")].some((c) => c.offsetWidth && c.textContent.replace(/\s+/g, " ").includes(x.slice(0, 12))), t);
  },
  "Comment y aller": async (p) => { await ouvrirFiche(p); await toucher(p, "l'adresse", ".info-row-place"); await voir(p, "« À pied »", "button", { texte: "À pied" }); await voir(p, "« Transports en commun »", "#wz-rt-transit"); },
  "Partager": async (p) => {
    await p.evaluate(() => { window.__partage = 0; const f = () => { window.__partage++; return Promise.resolve(); }; try { Object.defineProperty(navigator, "share", { value: f, configurable: true }); } catch (e) {} });
    await ouvrirFiche(p); await toucher(p, "« Partager »", '#nv-fb button[aria-label*="artager"], #nv-fb button:has-text("Partager")'); await attendre(p, "le menu de partage n'est pas demandé", () => window.__partage > 0);
  },
  "Surprends-moi": async (p) => {
    await toucher(p, "« Surprends-moi »", "button", "Surprends-moi");
    const R = (f, arg, sinon) => attendre(p, sinon, new Function("a", "const r = (document.getElementById('wz-sur') || {}).shadowRoot; if (!r) return false; const $ = (i) => r.getElementById(i); return (" + f + ")(r, $, a);"), arg);
    await R("(r, $) => $('indices').textContent.trim().length > 3 && /ouvrir/i.test($('consigne').textContent)", null, "l'enveloppe reste vide");
    await p.locator("#wz-sur #cachet").tap({ timeout: ATTENTE }).catch(() => { throw new Error("impossible de toucher l'enveloppe"); });
    await R("(r, $) => !$('carte').hidden && $('carte').querySelector('h1').textContent.trim().length > 2", null, "l'enveloppe ne s'ouvre pas");
  },
  "Mon carnet": async (p) => { await toucher(p, "« Mon carnet »", "#nav-carnet-btn"); await voir(p, "« Ajouter une photo »", "#cn-photo"); await toucher(p, "« Passeport »", "button", /^\s*Passeport/); await voir(p, "Le passeport", "*", { texte: /^\s*Mon passeport\s*$/ }); await toucher(p, "« Retour » du passeport", "button", /Retour/); await toucher(p, "« Retour » du carnet", "#souvenirs-close-btn"); await voir(p, "L'accueil après le carnet", "#nv-q"); },
  "Photo souvenir": async (p) => { await toucher(p, "« Photo souvenir »", ".wz-cam"); await voir(p, "« Enregistrer »", "#souvenir-save-btn"); await toucher(p, "« Annuler »", "#souvenir-cancel-btn"); await voir(p, "L'accueil après la photo", "#nv-q"); },
  "Publie ton événement": async (p) => {
    await toucher(p, "« Publie ton événement »", ".nv-qa", "Publie ton événement"); await voir(p, "La case du prix", '#publish-form [name="price"]'); await toucher(p, "« Ta commune n'est pas dans la liste ? »", "#publish-commune-btn");
    await p.locator("#publish-commune-input").pressSequentially("chamonix", { delay: 60 }); await toucher(p, "la commune proposée", "#publish-commune-res button", "Chamonix"); await attendre(p, "la commune touchée n'est pas gardée", () => (window.__wzPublier.commune() || {}).dep === "74");
    await toucher(p, "« Retour »", "#btn-back-publish"); await voir(p, "L'accueil après le formulaire", "#nv-q");
  },
  "Mes amis": async (p) => { await toucher(p, "« Mes amis »", '[aria-label="Mes amis"]'); await voir(p, "« Inviter un ami »", "#friends-invite-big"); },
  "Mon compte": async (p) => { await toucher(p, "« Mon compte »", '[aria-label="Mon compte"]'); await voir(p, "« Se connecter »", "#btn-account-login"); }
};

// un geste = une visite neuve ; l'écran est gardé en image quand il échoue (o.images)
async function un(b, nom, o) {
  const c = await b.newContext({ ...TELEPHONE, ...(o.contexte || {}) }), erreurs = []; let pb = "";
  try {
    await c.route(INTERDITS, (r) => r.abort()); if (o.preparer) await o.preparer(c);
    const p = await c.newPage(); p.on("pageerror", (e) => erreurs.push(e.message.slice(0, 150)));
    try {
      await p.goto(o.site + "/?ville=" + VILLE + "&page=accueil", { waitUntil: "domcontentloaded", timeout: 30000 });
      await p.waitForFunction(() => document.body.classList.contains("wz-v2") && !document.documentElement.classList.contains("wz-boot") && !document.getElementById("splash-screen") && !document.getElementById("wz-veil-mascot"), null, { timeout: 25000 }).catch(() => { throw new Error("l'accueil ne s'ouvre pas"); });
      await voir(p, "La première sortie", CARTE); await p.waitForTimeout(o.pose == null ? 2500 : o.pose);   // le temps que le code chargé après l'accueil soit là, comme pour un visiteur
      await GESTES[nom](p);
    } catch (e) { pb = String(e.message).split("\n")[0].slice(0, 200); 
      if (o.log) o.log("   écran de « " + nom + " » : " + await p.evaluate(() => { const d = document.elementFromPoint(innerWidth / 2, innerHeight / 2), q = (x) => x ? x.tagName + "#" + x.id + "." + String(x.className).slice(0, 40) : "-"; return "au centre " + q(d) + " dans " + q(d && d.closest("[id]")) + " ; cœurs " + [...document.querySelectorAll(".nv-badge")].map((x) => (x.hidden ? "caché " : "") + x.textContent).join("/") + " ; gardés " + (typeof state === "undefined" ? "?" : state.favorites.size) + " ; " + document.body.innerText.replace(/\s+/g, " ").slice(0, 160); }).catch(() => "illisible"));
      if (o.images) await p.screenshot({ path: path.join(o.images, nom.replace(/[^\p{L}]+/gu, "-") + ".png") }).catch(() => {}); }
  } finally { await c.close(); }
  if (!pb && erreurs.length) pb = "erreur dans la page : " + erreurs[0];
  return pb;
}

// 3 visites à la fois ; un geste raté est refait une fois, seul : un incident de réseau ne doit pas alerter
async function gestes(type, o) {
  const log = o.log || (() => {}), noms = o.seulement || Object.keys(GESTES), file = noms.slice(), rates = [], pb = [], b = await type.launch(o.lancement);
  try {
    await Promise.all([1, 2, 3].map(async () => { for (let n; (n = file.shift());) { const x = await un(b, n, o); log((x ? "À revoir : " : "Bon : ") + n + (x ? " (" + x + ")" : "")); if (x) rates.push(n); } }));
    for (const n of rates) { const x = await un(b, n, o); log((x ? "ÉCHEC : " : "Bon au deuxième essai : ") + n); if (x) pb.push("**" + n + "** : " + x); }
  } finally { await b.close(); }
  return pb;
}

// le dossier servi comme GitHub Pages, seulement sur cette machine
function servir(dossier) {
  const T = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", webp: "image/webp", jpg: "image/jpeg", png: "image/png", woff2: "font/woff2" }, racine = path.resolve(dossier);
  return new Promise((ok) => {
    const s = require("http").createServer((q, r) => {
      let f = path.join(racine, decodeURIComponent(q.url.split("?")[0])); if (f !== racine && !f.startsWith(racine + path.sep)) { r.writeHead(403); return r.end(); }
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
      if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { "Content-Type": T[path.extname(f).slice(1)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
    }).listen(0, "127.0.0.1", () => ok(s));
  });
}

async function main() {
  const nom = process.env.NAVIGATEUR || "chromium", type = require("playwright-core")[nom], images = process.env.IMAGES || "";
  if (images) fs.mkdirSync(images, { recursive: true });
  const s = process.env.DOSSIER ? await servir(process.env.DOSSIER) : null, site = s ? "http://localhost:" + s.address().port : process.env.SITE || "https://whazup.fr";
  const pb = await gestes(type, { site, images, lancement: nom === "chromium" ? { channel: "chrome" } : {}, log: console.log }); if (s) s.close();
  console.log(pb.length ? "\nNE PAS METTRE EN LIGNE :\n- " + pb.join("\n- ") : "\nLes " + Object.keys(GESTES).length + " gestes principaux marchent."); if (pb.length) process.exitCode = 1;
}
module.exports = { gestes, servir, GESTES };
if (require.main === module) main().catch((e) => { console.error("Erreur :", e.message); process.exitCode = 1; });
