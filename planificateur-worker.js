// ============================================================================
// Worker Cloudflare « whazup-planificateur » (lot 2B)
// ----------------------------------------------------------------------------
// Pourquoi : les horaires automatiques de GitHub (cron) partent avec 8 à 10 heures de retard, parfois
// pas du tout. Ce Worker, lui, se réveille à l'heure (déclencheur Cloudflare) et demande à GitHub de lancer
// chaque robot (workflow_dispatch), l'un après l'autre.
//
// Ce qu'il fait à chaque passage (toutes les 10 minutes, déclencheur « */10 * * * * ») :
//   1. il regarde quels robots GitHub tournent déjà ou attendent ;
//   2. pour chaque robot de la liste ROBOTS (dans l'ordre), si son heure est passée aujourd'hui (heure UTC)
//      et qu'il n'a pas encore tourné depuis cette heure-là, il le lance — mais seulement si aucun robot du
//      même groupe n'est en cours ou en attente (GitHub annule sans prévenir un robot en attente quand un
//      troisième arrive). Un seul lancement par groupe et par passage : les robots qui écrivent les mêmes
//      fichiers (data/) passent donc l'un après l'autre, espacés d'au moins 10 minutes ;
//   3. un robot qui a échoué est relancé au passage suivant, 3 essais par jour au plus.
// Il ne touche à aucun fichier, ne lit aucune donnée et ne touche pas au robot whazup-datatourisme-sync.
//
// Configuration (Cloudflare, voir docs/lot-2b-pas-a-pas.md) :
//   - secret GITHUB_DISPATCH_TOKEN : jeton GitHub « fine-grained », ce dépôt seulement,
//     droits « Actions : lecture et écriture » (+ « Metadata : lecture », ajouté d'office). Rien d'autre.
//   - déclencheur : */10 * * * *
//   - facultatif : variable GITHUB_REPO_FULL (par défaut ericsosohugo1996/whats-happen-pilote)
// Les horaires GitHub actuels restent en place la première semaine (filet) : un robot déjà passé n'est pas relancé.
// ============================================================================

const DEFAULT_REPO = "ericsosohugo1996/whats-happen-pilote";
const MAX_ESSAIS = 3;

// Heures en UTC (Paris = UTC+1 en hiver, UTC+2 en été). L'ordre de la liste est l'ordre de priorité.
// jours : jours de la semaine (0 = dimanche … 6 = samedi) ; jourDuMois : jour du mois ; rien = tous les jours.
const ROBOTS = [
  { fichier: "build-paris-brocantes.yml", nom: "Brocantes de Paris", groupe: "paris-brocantes", apres: "03:20", jours: [1, 4] },
  { fichier: "wikidata-places.yml", nom: "Lieux à ne pas manquer (Wikidata)", groupe: "wikidata", apres: "03:20", jourDuMois: 1 },
  { fichier: "bars-sympa.yml", nom: "Bars à ne pas manquer (OpenStreetMap)", groupe: "bars-sympa", apres: "03:20", jourDuMois: 2 },
  // sources d'événements, puis photos, puis pages : tous dans le groupe « split-data » (ils réécrivent data/)
  { fichier: "paris-events.yml", nom: "Événements officiels de Paris", groupe: "split-data", apres: "03:20" },
  { fichier: "ticketmaster-events.yml", nom: "Concerts et soirées (Ticketmaster)", groupe: "split-data", apres: "03:20" },
  { fichier: "openagenda-events.yml", nom: "Concerts et soirées (OpenAgenda)", groupe: "split-data", apres: "03:20" },
  { fichier: "shotgun-events.yml", nom: "Soirées et concerts (Shotgun)", groupe: "split-data", apres: "03:20" },
  { fichier: "osm-places.yml", nom: "Lieux OpenStreetMap", groupe: "split-data", apres: "03:20", jours: [0] },
  { fichier: "place-photos.yml", nom: "Photos des lieux", groupe: "split-data", apres: "03:20" },
  { fichier: "dt-photos.yml", nom: "Photos DATAtourisme", groupe: "split-data", apres: "03:20" },
  { fichier: "og-photos.yml", nom: "Photos des organisateurs", groupe: "split-data", apres: "03:20" },
  { fichier: "city-photos.yml", nom: "Photos des villes", groupe: "split-data", apres: "03:20", jours: [0] },
  { fichier: "city-pages.yml", nom: "Pages par ville", groupe: "split-data", apres: "06:00" },
  { fichier: "photo-cache.yml", nom: "Photos hébergées", groupe: "split-data", apres: "06:00" },
  // contrôle quotidien : ouvre une issue GitHub si une source n'a pas réussi depuis plus de 36 h
  { fichier: "alerte-robots.yml", nom: "Alerte robots en retard", groupe: "alerte", apres: "09:00", inputs: { dry_run: "false" } },
  // notification du jeudi : envoi RÉEL (dry_run=false). « reel » : seul un envoi réel compte comme « déjà fait »
  // (un essai à blanc lancé à la main ne bloque pas l'envoi du soir).
  { fichier: "weekend-push.yml", nom: "Notification « Ton week-end »", groupe: "weekend-push", apres: "16:20", jours: [4], inputs: { dry_run: "false", only_uid: "" }, reel: "envoi réel" },
];

// groupe de chaque robot GitHub (même valeur que « concurrency: group » dans son .yml), pour savoir si un groupe est occupé
const GROUPE_DES_AUTRES = {
  "split-data.yml": "split-data", "artist-photos.yml": "split-data", "type-photos.yml": "split-data", "venue-photos.yml": "split-data",
  "restaurants-test.yml": "split-data", "wikidata-test.yml": "split-data",
  "bars-photos.yml": "bars-sympa", "test-dt-match.yml": "bars-sympa", "test-dt-restos.yml": "bars-sympa",
  "test-paris-restos.yml": "bars-sympa", "test-photos-libres.yml": "bars-sympa",
};
const EN_COURS = new Set(["queued", "in_progress", "waiting", "requested", "pending"]);

function groupeDe(fichier) {
  const r = ROBOTS.find((x) => x.fichier === fichier);
  return r ? r.groupe : GROUPE_DES_AUTRES[fichier] || null;
}
function fichierDuChemin(path) { const m = /\.github\/workflows\/([^/@]+\.ya?ml)/.exec(String(path || "")); return m ? m[1] : null; }

// le robot doit-il tourner ce jour-là, et à partir de quelle heure (ISO UTC) ?
function creneau(robot, now) {
  const jour = now.toISOString().slice(0, 10);
  if (robot.jours && robot.jours.indexOf(now.getUTCDay()) < 0) return null;
  if (robot.jourDuMois && robot.jourDuMois !== now.getUTCDate()) return null;
  const debut = jour + "T" + robot.apres + ":00Z";
  return now.getTime() >= Date.parse(debut) ? debut : null; // comparaison en nombres (pas en texte)
}

async function gh(env, method, path, body) {
  const repo = env.GITHUB_REPO_FULL || DEFAULT_REPO;
  const res = await fetch("https://api.github.com/repos/" + repo + path, {
    method,
    headers: {
      Authorization: "Bearer " + env.GITHUB_DISPATCH_TOKEN,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "whazup-planificateur",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

// groupes occupés (un robot du groupe tourne ou attend)
async function groupesOccupes(env) {
  const res = await gh(env, "GET", "/actions/runs?per_page=50");
  if (!res.ok) throw new Error("lecture des robots en cours impossible : HTTP " + res.status);
  const occ = new Set();
  for (const r of (await res.json()).workflow_runs || []) {
    if (!EN_COURS.has(r.status)) continue;
    const g = groupeDe(fichierDuChemin(r.path));
    if (g) occ.add(g);
  }
  return occ;
}

// état du robot depuis son créneau : "fait" (réussi ou en cours), "abandon" (trop d'échecs) ou "a-lancer"
async function etat(env, robot, debut) {
  const res = await gh(env, "GET", "/actions/workflows/" + robot.fichier + "/runs?per_page=30&created=" + encodeURIComponent(">=" + debut));
  if (res.status === 404) return { etat: "introuvable" };
  if (!res.ok) throw new Error(robot.fichier + " : lecture impossible, HTTP " + res.status);
  let runs = (await res.json()).workflow_runs || [];
  if (robot.reel) runs = runs.filter((r) => String(r.display_title || r.name || "").indexOf(robot.reel) >= 0);
  if (runs.some((r) => EN_COURS.has(r.status) || r.conclusion === "success")) return { etat: "fait" };
  const echecs = runs.filter((r) => r.status === "completed").length;
  return echecs >= MAX_ESSAIS ? { etat: "abandon", echecs } : { etat: "a-lancer", echecs };
}

async function lancer(env, robot) {
  const body = { ref: "main" };
  if (robot.inputs) body.inputs = robot.inputs;
  const res = await gh(env, "POST", "/actions/workflows/" + robot.fichier + "/dispatches", body);
  if (res.status !== 204) throw new Error(robot.fichier + " : lancement refusé, HTTP " + res.status + " " + (await res.text()).slice(0, 200));
}

// un passage complet ; renvoie le journal (une ligne par décision)
async function passe(env, now) {
  now = now || new Date();
  const journal = [];
  if (!env.GITHUB_DISPATCH_TOKEN) { journal.push("secret GITHUB_DISPATCH_TOKEN absent : rien n'est lancé"); return journal; }
  const occupes = await groupesOccupes(env);
  const lancesCeTour = new Set();
  for (const robot of ROBOTS) {
    const debut = creneau(robot, now);
    if (!debut) continue;
    if (occupes.has(robot.groupe) || lancesCeTour.has(robot.groupe)) continue; // on ne regarde même pas : le groupe est pris
    let e;
    try { e = await etat(env, robot, debut); } catch (err) { journal.push("erreur " + err.message); continue; }
    if (e.etat === "fait") continue;
    if (e.etat === "introuvable") { journal.push(robot.fichier + " : robot introuvable sur main (pas encore fusionné ?)"); continue; }
    if (e.etat === "abandon") { journal.push(robot.fichier + " : " + e.echecs + " échecs aujourd'hui, plus de relance (l'alerte s'en chargera)"); continue; }
    try {
      await lancer(env, robot);
      lancesCeTour.add(robot.groupe);
      journal.push("lancé " + robot.fichier + (e.echecs ? " (essai " + (e.echecs + 1) + ")" : ""));
    } catch (err) { journal.push("erreur " + err.message); }
  }
  return journal;
}

function planTexte() {
  const J = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  return "whazup-planificateur : prêt.\nUn passage toutes les 10 minutes. Heures en UTC (Paris = +1 h en hiver, +2 h en été).\n\n" +
    ROBOTS.map((r) => "à partir de " + r.apres + "  " + (r.jours ? r.jours.map((d) => J[d]).join(" ") : r.jourDuMois ? "le " + r.jourDuMois + " du mois" : "tous les jours").padEnd(18) + "  " + r.nom + " (" + r.fichier + ")").join("\n") + "\n";
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(passe(env, new Date(event.scheduledTime || Date.now())).then((j) => { for (const l of j) console.log(l); }, (err) => console.log("erreur " + err.message)));
  },
  // l'adresse du Worker affiche seulement le programme : elle ne lance rien et ne lit rien sur GitHub
  async fetch() {
    return new Response(planTexte(), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  },
};
