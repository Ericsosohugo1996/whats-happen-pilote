// Whazup — envoi de l'email « Ton week-end à <ville> » par Brevo. Lancé par .github/workflows/weekend-email.yml.
// Par défaut (MODE=apercu) : ne fait que compter, n'écrit rien chez Brevo et n'envoie rien.
//   MODE=apercu : combien d'inscrits, combien de villes, quels emails partiraient
//   MODE=essai  : un seul email, pour VILLE, vers l'adresse du secret BREVO_EMAIL_ESSAI
//   MODE=reel   : une campagne Brevo par ville, le jeudi ou le vendredi seulement
// Réglages : BREVO_API_KEY et BREVO_EMAIL_ESSAI, deux secrets GitHub. Les inscrits sont lus dans la liste Brevo nommée « Email du jeudi ».
// Le dépôt est public, donc son journal aussi : ne jamais y écrire une adresse email.
const { fabriquer, villes } = require("./weekend-email.js");
const { weekendDates } = require("./weekend-push.js");

const API = process.env.BREVO_API || "https://api.brevo.com/v3", CLE = process.env.BREVO_API_KEY || "", MODE = process.env.MODE || "apercu";
const EXPEDITEUR = "bonjour@whazup.fr", INSCRITS = "Email du jeudi", REPONSES = "whazup.contact@gmail.com", PLAFOND = 280;   // offre gratuite : 300 emails par jour, on garde une marge pour les confirmations d'inscription
const PREFIXE = "Week-end ";   // nom des listes par ville chez Brevo : « Week-end lyon »

async function brevo(methode, chemin, corps) {
  const r = await fetch(API + chemin, { method: methode, headers: { "api-key": CLE, accept: "application/json", "content-type": "application/json" }, body: corps ? JSON.stringify(corps) : undefined, signal: AbortSignal.timeout(30000) });
  const t = await r.text(); let j = {}; try { j = t ? JSON.parse(t) : {}; } catch (e) {}
  if (!r.ok) throw new Error("Brevo " + methode + " " + chemin.split("?")[0] + " : " + r.status + " " + (j.code || ""));   // pas le message : il peut contenir une adresse
  return j;
}
async function toutes(chemin, champ, pas) {
  const out = [];
  for (let o = 0; ; o += pas) {
    const l = (await brevo("GET", chemin + (chemin.includes("?") ? "&" : "?") + "limit=" + pas + "&offset=" + o))[champ] || [];
    out.push(...l); if (l.length < pas) return out;
  }
}
const membres = (id) => toutes("/contacts/lists/" + id + "/contacts", "contacts", 500);
const paquets = (l) => Array.from({ length: Math.ceil(l.length / 100) }, (_, i) => l.slice(i * 100, i * 100 + 100));
const campagne = (nom, m) => ({ name: nom, subject: m.objet, previewText: m.apercu, sender: { name: "Whazup", email: EXPEDITEUR }, replyTo: REPONSES, htmlContent: m.html });

async function essai(ville, maintenant) {
  const vers = process.env.BREVO_EMAIL_ESSAI || ""; if (!vers) throw new Error("il manque BREVO_EMAIL_ESSAI");
  const m = await fabriquer(ville, maintenant); if (!m) throw new Error("pas assez de sorties pour " + ville);
  const c = await brevo("POST", "/emailCampaigns", campagne("[essai] " + ville + " " + maintenant.toISOString().slice(0, 16), m));
  await brevo("POST", "/emailCampaigns/" + c.id + "/sendTest", { emailTo: [vers] });
  console.log("essai envoyé pour", ville, "à l'adresse d'essai");
}

async function tous(maintenant, reel) {
  const listes = new Map((await toutes("/contacts/lists", "lists", 50)).map((l) => [l.name, l])), LISTE = (listes.get(INSCRITS) || {}).id;
  if (!LISTE) throw new Error("liste « " + INSCRITS + " » introuvable chez Brevo");
  const V = villes(), samedi = weekendDates(maintenant)[0], parVille = {}; let sansVille = 0;
  for (const c of await membres(LISTE)) {
    if (c.emailBlacklisted || (c.listUnsubscribed || []).includes(LISTE)) continue;
    const v = String((c.attributes || {}).VILLE_CLE || "").trim();   // champ rempli par un formulaire public : seulement une ville connue
    if (!Object.hasOwn(V, v)) { sansVille++; continue; }
    (parVille[v] = parVille[v] || []).push(c.id);
  }
  // tout est préparé et compté AVANT la première écriture chez Brevo
  const envois = []; let sansEmail = 0;
  for (const v of Object.keys(parVille).sort()) { const m = await fabriquer(v, maintenant); if (m) envois.push({ v, m, ids: parVille[v] }); else sansEmail += parVille[v].length; }
  const total = envois.reduce((n, e) => n + e.ids.length, 0);
  console.log("inscrits prêts à recevoir :", total, "· villes :", envois.length, "· sans ville connue :", sansVille, "· ville sans assez de sorties :", sansEmail);
  if (total > PLAFOND) throw new Error("plus de " + PLAFOND + " emails : rien n'est envoyé, il faut changer d'offre ou étaler l'envoi");
  if (!reel) { console.log("aperçu seulement : rien n'a été envoyé"); return; }
  if (!total) return;

  // pas de double envoi : une campagne par ville et par week-end, reconnue à son nom
  const deja = new Map(), dossier = listes.get(INSCRITS).folderId;
  for (const c of await toutes("/emailCampaigns?excludeHtmlContent=true", "campaigns", 50)) if (!deja.has(c.name)) deja.set(c.name, c);
  let faits = 0, rates = 0;
  for (const { v, m, ids } of envois) try {
    const nom = "Ton week-end " + v + " " + samedi, avant = deja.get(nom);
    if (avant && avant.status !== "draft") { console.log(v, ": déjà envoyé"); continue; }
    let l = (listes.get(PREFIXE + v) || {}).id;
    if (!l) l = (await brevo("POST", "/contacts/lists", { name: PREFIXE + v, folderId: dossier })).id;
    const la = new Set((await membres(l)).map((c) => c.id)), voulus = new Set(ids);
    for (const p of paquets([...la].filter((i) => !voulus.has(i)))) await brevo("POST", "/contacts/lists/" + l + "/contacts/remove", { ids: p });   // a changé de ville ou s'est désinscrit
    for (const p of paquets(ids.filter((i) => !la.has(i)))) await brevo("POST", "/contacts/lists/" + l + "/contacts/add", { ids: p });
    const corps = Object.assign(campagne(nom, m), { recipients: { listIds: [l] } });
    const id = avant ? avant.id : (await brevo("POST", "/emailCampaigns", corps)).id;
    if (avant) await brevo("PUT", "/emailCampaigns/" + id, corps);   // brouillon resté d'un envoi interrompu
    await brevo("POST", "/emailCampaigns/" + id + "/sendNow");
    faits++;
  } catch (e) { rates++; console.error(v, ":", e.message); }
  console.log("campagnes lancées :", faits, "· en échec :", rates);
  if (rates) throw new Error(rates + " ville(s) en échec : relancer, les villes déjà envoyées seront sautées");
}

async function main() {
  const maintenant = process.env.JOUR ? new Date(process.env.JOUR + "T12:00:00") : new Date();
  if (!["apercu", "essai", "reel"].includes(MODE)) throw new Error("MODE inconnu");
  if (!CLE) { console.log("Brevo n'est pas branché (BREVO_API_KEY absente) : rien n'a été envoyé."); if (MODE !== "apercu") process.exitCode = 1; return; }
  if (MODE === "essai") return essai(process.env.VILLE || "lyon", maintenant);
  if (MODE === "reel" && ![4, 5].includes(maintenant.getDay())) throw new Error("l'envoi réel se fait le jeudi ou le vendredi");
  if (MODE === "reel" && process.env.AUTO && maintenant.getDay() === 4 && maintenant.getHours() < 16) { console.log("jeudi avant 16 h : rien n'est envoyé, un départ suivant s'en charge"); return; }
  return tous(maintenant, MODE === "reel");
}
main().catch((e) => { console.error("ARRÊT :", e.message); process.exitCode = 1; });
