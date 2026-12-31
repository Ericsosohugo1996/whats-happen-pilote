// mes-chiffres-worker.js — programme Cloudflare « whazup-chiffres » (à coller dans Cloudflare, il ne tourne pas sur le site)
// Donne à l'administrateur, et à lui seul, les visites (Cloudflare Web Analytics) et le nombre d'inscrits (Firebase Authentication).
// - il vérifie le jeton de connexion Firebase (signature, projet, date) puis l'adresse de l'administrateur ; sinon il refuse ;
// - il ne fait que LIRE et ne renvoie que des NOMBRES : aucune adresse e-mail, aucun identifiant de compte.
// Il additionne aussi les signaux anonymes de retours.js (visiteurs nouveaux ou revenus). Ce sont les seules écritures, dans une base Cloudflare à part :
// et les partages et clics vers les billetteries : une ligne par semaine et par sorte de page, avec un total. Ni adresse IP, ni appareil, ni ligne par visiteur.
// Réglages dans Cloudflare (jamais dans ce fichier) : ADMIN_EMAIL, CF_COMPTE, CF_JETON (secret), FIREBASE_CLE (secret), CF_SITE (facultatif), RETOURS (base D1 ; sans elle, les retours ne sont pas comptés et le reste marche).
const PROJET = "whazup-46bb4", HOTE = "whazup.fr";
const ORIGINES = ["https://whazup.fr", "https://www.whazup.fr"];
const CLES = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const HEURE = 3600000, JOUR = 24 * HEURE;
const dec = new TextDecoder(), enc = new TextEncoder();
const RSA = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const octets = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const jourParis = (t) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));

// ---- 1) qui demande ? ----
async function estAdmin(jeton, env, now) {
  const p = String(jeton || "").split("."); if (p.length !== 3) return false;
  let h, c; try { h = JSON.parse(dec.decode(octets(p[0]))); c = JSON.parse(dec.decode(octets(p[1]))); } catch (e) { return false; }
  const s = now / 1000;
  if (h.alg !== "RS256" || !h.kid || c.aud !== PROJET || c.iss !== "https://securetoken.google.com/" + PROJET || !c.sub) return false;
  if (!(c.exp > s) || !(c.iat <= s + 60) || !(c.auth_time <= s + 60)) return false;
  const voulu = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (!voulu || c.email_verified !== true || String(c.email || "").toLowerCase() !== voulu) return false;
  const r = await fetch(CLES); if (!r.ok) throw new Error("clés Google illisibles");
  const k = ((await r.json()).keys || []).find((x) => x.kid === h.kid); if (!k) return false;
  const cle = await crypto.subtle.importKey("jwk", { kty: k.kty, n: k.n, e: k.e, alg: "RS256", ext: true }, RSA, false, ["verify"]);
  return crypto.subtle.verify(RSA, cle, octets(p[2]), enc.encode(p[0] + "." + p[1]));
}

// ---- 2) les visites ----
// une période : les visites par provenance (src) et par page (pages), en une seule demande
async function rum(env, debut, fin) {
  const filtre = { datetime_geq: new Date(debut).toISOString(), datetime_lt: new Date(fin).toISOString(), requestHost: HOTE, bot: 0 };
  if (env.CF_SITE) filtre.siteTag = env.CF_SITE;
  const query = "query($c: string!, $f: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!) { viewer { accounts(filter: { accountTag: $c }) { src: rumPageloadEventsAdaptiveGroups(filter: $f, limit: 5000) { sum { visits } dimensions { d: refererHost } } pages: rumPageloadEventsAdaptiveGroups(filter: $f, limit: 5000) { sum { visits } dimensions { d: requestPath } } } } }";
  const r = await fetch("https://api.cloudflare.com/client/v4/graphql", { method: "POST", headers: { Authorization: "Bearer " + env.CF_JETON, "Content-Type": "application/json" }, body: JSON.stringify({ query, variables: { c: env.CF_COMPTE, f: filtre } }) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || (j.errors && j.errors.length)) throw new Error("Cloudflare : " + String((j && j.errors && j.errors[0] && j.errors[0].message) || r.status).slice(0, 200));
  const a = j.data && j.data.viewer && j.data.viewer.accounts; if (!a || !a.length) throw new Error("Cloudflare : compte introuvable (CF_COMPTE)");
  const l = (x) => x.map((y) => [String(y.dimensions.d || ""), y.sum.visits || 0]);
  return { src: l(a[0].src), pages: l(a[0].pages) };
}
const grouper = (l, n, nom) => { const m = {}; for (const [k, v] of l) { const c = nom(k); m[c] = (m[c] || 0) + v; } return Object.entries(m).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, n); };
// minuit à Paris du jour « AAAA-MM-JJ » (heure d'été ou d'hiver)
const minuit = (j) => { const t = Date.parse(j + "T00:00:00Z"); return [t - 2 * HEURE, t - HEURE].find((x) => jourParis(x) === j && jourParis(x - 1) !== j); };
async function visites(env, now) {
  // heure entière : la semaine en cours et la précédente comptent exactement 168 heures chacune
  const fin = Math.ceil(now / HEURE) * HEURE, s1 = fin - 7 * JOUR, s2 = fin - 14 * JOUR;
  const total = (l) => l.reduce((a, x) => a + x[1], 0), midi = Date.parse(jourParis(now) + "T12:00:00Z");
  const jours = [0, 1, 2, 3, 4, 5, 6].map((i) => jourParis(midi - i * JOUR)), debuts = jours.map(minuit);
  // Cloudflare n'examine qu'un échantillon des visites : sur une semaine entière il arrondit parfois à 100 près, ou ne rend rien (24/12/2026).
  // On lui demande donc de courtes périodes, une par jour, qu'on additionne.
  // Le début de semaine (la fin du 8e jour) compte dans le total, pas dans la liste des jours.
  const lire = () => Promise.all([
    Promise.all(debuts.map((d, i) => rum(env, d, i ? debuts[i - 1] : fin)).concat(s1 < debuts[6] ? [rum(env, s1, debuts[6])] : [])),
    Promise.all([0, 1, 2, 3, 4, 5, 6].map((i) => rum(env, s2 + i * JOUR, s2 + (i + 1) * JOUR)))]);
  for (let essai = 0; ; essai++) {
    const [cette, avant] = await lire(), src = cette.flatMap((x) => x.src), pages = cette.flatMap((x) => x.pages);
    const n = cette.slice(0, 7).map((x) => total(x.src)), semaine = total(src), semaineAvant = total(avant.flatMap((x) => x.src)), a = [semaine, total(pages)];
    // jamais de faux zéro : provenances et pages comptent les mêmes visites, et un jour vide au milieu d'une semaine animée est suspect (sauf aujourd'hui, avant 9 h)
    const matin = now - debuts[0] < 9 * HEURE, vide = semaine >= 100 && (n.some((x, i) => !x && !(i === 0 && matin)) || !semaineAvant);
    if (Math.min(...a) >= Math.max(...a) / 2 && !vide)
      return { aujourdhui: n[0], hier: n[1], semaine, semaineAvant, jours: jours.map((j, i) => [j, n[i]]),
        sources: grouper(src, 5, (k) => !k ? "Accès direct" : /(^|\.)google\./.test(k) ? "Google" : k), pages: grouper(pages, 5, (k) => k || "/") };
    // deux essais seulement : un programme Cloudflare gratuit a droit à 50 demandes par ouverture
    if (essai === 1) throw new Error("Cloudflare a répondu incomplètement (jours : " + n.join(", ") + " ; pages : " + a[1] + " ; avant : " + semaineAvant + "). Appuie sur « Actualiser » dans quelques minutes.");
    await new Promise((r) => setTimeout(r, 1000));
  }
}

// ---- 3) les inscrits ----
async function acces(env, now) {
  let c; try { c = JSON.parse(env.FIREBASE_CLE); } catch (e) { throw new Error("FIREBASE_CLE illisible : colle le contenu entier du fichier"); }
  const s = Math.floor(now / 1000), j = (o) => b64(enc.encode(JSON.stringify(o)));
  const corps = j({ alg: "RS256", typ: "JWT" }) + "." + j({ iss: c.client_email, scope: "https://www.googleapis.com/auth/identitytoolkit", aud: "https://oauth2.googleapis.com/token", iat: s, exp: s + 600 });
  const der = octets(c.private_key.replace(/-----[^-]+-----|\s/g, ""));
  const cle = await crypto.subtle.importKey("pkcs8", der, RSA, false, ["sign"]);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: corps + "." + b64(await crypto.subtle.sign(RSA, cle, enc.encode(corps))) }) });
  const o = await r.json().catch(() => ({})); if (!o.access_token) throw new Error("Google refuse la clé (" + String(o.error || r.status).slice(0, 80) + ")");
  return o.access_token;
}
async function inscrits(env, now) {
  const jeton = await acces(env, now), moisCe = jourParis(now).slice(0, 7), mois = {};
  let page = "", comptes = 0, anonymes = 0, essais = 0, vrais = 0, semaine = 0, n = 0;
  do {
    const r = await fetch("https://identitytoolkit.googleapis.com/v1/projects/" + PROJET + "/accounts:batchGet?maxResults=1000" + (page ? "&nextPageToken=" + encodeURIComponent(page) : ""), { headers: { Authorization: "Bearer " + jeton } });
    const o = await r.json().catch(() => ({})); if (!r.ok) throw new Error("Firebase : " + String((o.error && o.error.message) || r.status).slice(0, 200));
    for (const u of o.users || []) {
      comptes++;
      if (!u.email && !u.phoneNumber && !(u.providerUserInfo || []).length) { anonymes++; continue; }
      if (/@whazup-test\.|\+test@/i.test(u.email || "")) { essais++; continue; }
      vrais++; const t = +u.createdAt, m = jourParis(t).slice(0, 7); mois[m] = (mois[m] || 0) + 1; if (t > now - 7 * JOUR) semaine++;
    }
    page = (o.users || []).length ? o.nextPageToken || "" : "";
  } while (page && ++n < 30);
  return { vrais, ceMois: mois[moisCe] || 0, semaine, anonymes, essais, comptes, partiel: !!page, mois: Object.entries(mois).sort().reverse().slice(0, 6) };
}

// ---- 4) les visiteurs qui reviennent ----
const ARRIVEES = ["accueil", "ville", "fiche", "nouvel-an"], SIGNAUX = ["nouveau", "7", "30"];
const TABLE = "CREATE TABLE IF NOT EXISTS retours (s TEXT, p TEXT, e TEXT, n INTEGER, PRIMARY KEY (s, p, e))";
async function compter(req, env, now) {
  if (!env.RETOURS) return 503;
  let x; try { const t = await req.text(); x = t.length < 200 && JSON.parse(t); } catch (e) {}
  if (x && x.g) return compterGeste(x, env, now);
  if (!x || !ARRIVEES.includes(x.p) || !SIGNAUX.includes(x.e) || !/^\d{4}-\d\d-\d\d$/.test(x.s)) return 400;
  // s = le lundi de la première visite : cette semaine ou la précédente pour un nouveau, six semaines au plus pour un retour
  const t = Date.parse(x.s + "T00:00:00Z"), age = (now - t) / JOUR;
  if (new Date(t).getUTCDay() !== 1 || age < -1 || age > (x.e === "nouveau" ? 9 : 39)) return 400;
  const ajouter = () => env.RETOURS.prepare("INSERT INTO retours (s, p, e, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (s, p, e) DO UPDATE SET n = n + 1").bind(x.s, x.p, x.e).run();
  try { await ajouter(); }
  catch (e) { try { await env.RETOURS.prepare(TABLE).run(); await ajouter(); } catch (f) { return 503; } }   // tout premier signal : la table n'existe pas encore
  return 204;
}
// les gestes : partages et clics vers une billetterie, un total par semaine et par sorte de page
// « b-… » : les mêmes clics rangés par billetterie, sans la sortie ni l'adresse
// « s-… » : ce qu'on fait dans « Surprends-moi » (ouvertures, enveloppes révélées, « J'y vais », fiches, partages, cœurs, réponses à la question du lendemain, souvenirs gardés)
// « s-wz… » : Les Whazupeurs (invitations vues, touchées, fermées, formulaires ouverts, propositions envoyées, messages préparés), sans la commune
const WHAZUPEURS = ["s-wzvue", "s-wzouvre", "s-wzferme", "s-wzform", "s-wzenvoi", "s-wzinvite"];
const SURPRISE = ["s-ouverte", "s-revelee", "s-jyvais", "s-fiche", "s-partage", "s-coeur", "s-reponse", "s-souvenir"], BILLETTERIES = ["b-shotgun", "b-ticketmaster", "b-fnac", "b-autre"], GESTES = ["partage", "billet"].concat(BILLETTERIES, SURPRISE, WHAZUPEURS), TABLE_G = "CREATE TABLE IF NOT EXISTS gestes (s TEXT, p TEXT, g TEXT, n INTEGER, PRIMARY KEY (s, p, g))";
async function compterGeste(x, env, now) {
  if (!ARRIVEES.includes(x.p) || !GESTES.includes(x.g) || !/^\d{4}-\d\d-\d\d$/.test(x.s)) return 400;
  const t = Date.parse(x.s + "T00:00:00Z"), age = (now - t) / JOUR; if (new Date(t).getUTCDay() !== 1 || age < -1 || age > 9) return 400;
  const ajouter = () => env.RETOURS.prepare("INSERT INTO gestes (s, p, g, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (s, p, g) DO UPDATE SET n = n + 1").bind(x.s, x.p, x.g).run();
  try { await ajouter(); } catch (e) { try { await env.RETOURS.prepare(TABLE_G).run(); await ajouter(); } catch (f) { return 503; } }
  return 204;
}
async function gestes(env, now) {
  if (!env.RETOURS) return null;
  await env.RETOURS.prepare(TABLE_G).run();
  const l = (await env.RETOURS.prepare("SELECT s, p, g, n FROM gestes ORDER BY s DESC LIMIT 800").all()).results || [];
  const j = Date.parse(jourParis(now) + "T00:00:00Z"), lundi = (k) => new Date(j - ((new Date(j).getUTCDay() + 6) % 7 + 7 * k) * JOUR).toISOString().slice(0, 10), S = [0, 1, 2, 3].map(lundi);
  const de = (g) => { const m = l.filter((x) => x.g === g && S.includes(x.s)), t = (f) => m.filter(f).reduce((a, x) => a + x.n, 0);
    return { cette: t((x) => x.s === S[0]), avant: t((x) => x.s === S[1]), pages: ARRIVEES.map((p) => [p, t((x) => x.p === p)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]) }; };
  const billetteries = BILLETTERIES.map((g) => { const x = de(g); return [g, x.cette, x.avant, x.pages.reduce((a, p) => a + p[1], 0)]; });
  const groupe = (G) => { const t = G.map((g) => { const x = de(g); return [g, x.cette, x.avant]; }); return t.some((x) => x[1] || x[2]) ? t : null; }, wz = groupe(WHAZUPEURS);
  return Object.assign({ partage: de("partage"), billet: de("billet"), billetteries: billetteries.some((x) => x[3]) ? billetteries : null, surprise: groupe(SURPRISE) }, wz ? { whazupeurs: wz } : {});
}
// Seulement les semaines dont tous les visiteurs ont eu le temps de revenir (12 dernières). Nombres arrondis à la dizaine, pourcentages à l'unité.
async function retours(env, now) {
  if (!env.RETOURS) return null;
  await env.RETOURS.prepare(TABLE).run();
  const l = (await env.RETOURS.prepare("SELECT s, p, e, n FROM retours ORDER BY s DESC LIMIT 500").all()).results || [];
  const auj = Date.parse(jourParis(now) + "T00:00:00Z"), age = (s) => (auj - Date.parse(s + "T00:00:00Z")) / JOUR;
  const part = (delai, garder) => {
    let n = 0, r = 0;
    for (const x of l) { const a = age(x.s); if (a < 7 + delai || a >= 7 + delai + 84 || !garder(x.p)) continue; if (x.e === "nouveau") n += x.n; else if (delai === 30 || x.e === "7") r += x.n; }
    return { nouveaux: Math.round(n / 10) * 10, part: n >= 50 ? Math.min(100, Math.round(r / n * 100)) : null };
  };
  const sorte = (f) => ({ sous7: part(7, f), sous30: part(30, f) });
  return { debut: l.length ? l[l.length - 1].s : null, tous: sorte(() => true), nouvelAn: sorte((p) => p === "nouvel-an"), autres: sorte((p) => p !== "nouvel-an") };
}

export default {
  async fetch(req, env) {
    const o = req.headers.get("Origin") || "", ok = ORIGINES.includes(o);
    const h = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", Vary: "Origin" };
    if (ok) Object.assign(h, { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Headers": "Authorization", "Access-Control-Allow-Methods": "GET, POST" });
    const rep = (s, x) => new Response(JSON.stringify(x), { status: s, headers: h });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (req.method === "POST") return new Response(null, { status: ok ? await compter(req, env, Date.now()) : 403, headers: h });
    if (req.method !== "GET") return rep(405, { erreur: "refusé" });
    const now = Date.now();
    try { if (!(await estAdmin((req.headers.get("Authorization") || "").replace(/^Bearer /, ""), env, now))) return rep(403, { erreur: "Réservé à l'administrateur." }); }
    catch (e) { return rep(503, { erreur: "Vérification impossible pour le moment." }); }
    // l'un peut échouer sans empêcher l'autre ; le message d'erreur n'est vu que par l'administrateur
    const [v, i, r, g] = await Promise.allSettled([visites(env, now), inscrits(env, now), retours(env, now), gestes(env, now)]);
    const val = (x) => x.status === "fulfilled" ? x.value : { erreur: String((x.reason && x.reason.message) || x.reason) };
    return rep(200, { le: now, visites: val(v), inscrits: val(i), retours: val(r), gestes: val(g) });
  }
};
