// Whazup — alerte « robot en retard » (lot 2B). Lancé chaque jour par .github/workflows/alerte-robots.yml
// (par le planificateur Cloudflare, et par un horaire GitHub de secours).
// Pour chaque source, regarde la dernière exécution RÉUSSIE. Au-delà du délai prévu (36 h pour un robot
// quotidien), ouvre une issue GitHub « ⚠️ Robot en retard : … » : GitHub vous envoie un e-mail.
// Une seule issue ouverte par source (pas de rappel tous les jours). Quand la source repart, l'issue est
// fermée avec un message « revenu à la normale ».
// Utilise le jeton automatique de GitHub Actions (GITHUB_TOKEN) : aucun secret à créer.
// DRY_RUN=true : affiche seulement ce qui serait fait.
"use strict";

const H = 3600 * 1000;
const QUOTIDIEN = 36 * H;
const SOURCES = [
  { nom: "Événements officiels de Paris", fichier: "paris-events.yml", delai: QUOTIDIEN },
  { nom: "Concerts et soirées (Ticketmaster)", fichier: "ticketmaster-events.yml", delai: QUOTIDIEN },
  { nom: "Concerts et soirées (OpenAgenda)", fichier: "openagenda-events.yml", delai: QUOTIDIEN },
  { nom: "Soirées et concerts (Shotgun)", fichier: "shotgun-events.yml", delai: QUOTIDIEN },
  { nom: "Photos des lieux", fichier: "place-photos.yml", delai: QUOTIDIEN },
  { nom: "Photos DATAtourisme", fichier: "dt-photos.yml", delai: QUOTIDIEN },
  { nom: "Sorties loin de nos villes (DATAtourisme)", fichier: "tourisme-loin.yml", delai: QUOTIDIEN },
  { nom: "Photos des organisateurs", fichier: "og-photos.yml", delai: QUOTIDIEN },
  { nom: "Pages par ville", fichier: "city-pages.yml", delai: QUOTIDIEN },
  { nom: "Photos hébergées", fichier: "photo-cache.yml", delai: QUOTIDIEN },
  { nom: "Découper les données par ville", fichier: "split-data.yml", delai: QUOTIDIEN },
  { nom: "Brocantes de Paris", fichier: "build-paris-brocantes.yml", delai: 4 * 24 * H + 36 * H }, // lundi et jeudi
  { nom: "Lieux OpenStreetMap", fichier: "osm-places.yml", delai: 7 * 24 * H + 36 * H },
  { nom: "Photos des villes", fichier: "city-photos.yml", delai: 7 * 24 * H + 36 * H },
  { nom: "Notification « Ton week-end »", fichier: "weekend-push.yml", delai: 7 * 24 * H + 36 * H, saufTitre: "essai à blanc" },
  { nom: "Bars à ne pas manquer (OpenStreetMap)", fichier: "bars-sympa.yml", delai: 31 * 24 * H + 36 * H },
  { nom: "Lieux à ne pas manquer (Wikidata)", fichier: "wikidata-places.yml", delai: 31 * 24 * H + 36 * H },
  // robot Cloudflare DataTourisme : on regarde le dernier commit du fichier qu'il publie
  { nom: "DataTourisme (Worker Cloudflare)", commitDe: "datatourisme-events.json", delai: QUOTIDIEN },
  // le planificateur lui-même : il lance des robots tous les jours (workflow_dispatch)
  { nom: "Planificateur Cloudflare (whazup-planificateur)", planificateur: true, delai: QUOTIDIEN },
];
const LABEL = "alerte-robot";
const TITRE = (nom) => "⚠️ Robot en retard : " + nom;

function parisTxt(iso) {
  if (!iso) return "jamais (sur la période visible)";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "full", timeStyle: "short" }).format(new Date(iso)) + " (heure de Paris)";
}

async function main(opts) {
  const { token, repo, now, dryRun, log } = opts;
  const api = async (method, path, body) => {
    const res = await fetch("https://api.github.com/repos/" + repo + path, {
      method,
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "whazup-alerte", ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok && res.status !== 404) throw new Error(method + " " + path + " : HTTP " + res.status);
    return res.status === 404 ? null : res.status === 204 ? {} : res.json();
  };

  // 1) dernière réussite de chaque source
  const etats = [];
  for (const s of SOURCES) {
    let last = null, lien = "https://github.com/" + repo + "/actions";
    if (s.fichier) {
      const j = await api("GET", "/actions/workflows/" + s.fichier + "/runs?status=success&per_page=" + (s.saufTitre ? 30 : 1));
      // « Ton week-end » : tout envoi compte, sauf un « essai à blanc » (les anciens envois, sans « envoi réel » dans le titre, comptent)
      const runs = ((j && j.workflow_runs) || []).filter((r) => !s.saufTitre || String(r.display_title || "").indexOf(s.saufTitre) < 0);
      if (runs[0]) last = runs[0].updated_at;
      lien += "/workflows/" + s.fichier;
    } else if (s.commitDe) {
      const j = await api("GET", "/commits?path=" + encodeURIComponent(s.commitDe) + "&per_page=1");
      if (j && j[0]) last = j[0].commit.committer.date;
      lien = "https://github.com/" + repo + "/commits/main/" + s.commitDe;
    } else if (s.planificateur) {
      const j = await api("GET", "/actions/runs?event=workflow_dispatch&per_page=50");
      const runs = ((j && j.workflow_runs) || []).filter((r) => r.actor && r.triggering_actor && !/\[bot\]$/.test(r.triggering_actor.login));
      if (runs[0]) last = runs[0].created_at;
    }
    const age = last ? now - new Date(last).getTime() : Infinity;
    etats.push({ s, last, lien, enRetard: age > s.delai, heures: last ? Math.round(age / H) : null });
  }

  // 2) issues déjà ouvertes par cette alerte
  if (!dryRun) {
    const lab = await api("GET", "/labels/" + LABEL);
    if (!lab) await api("POST", "/labels", { name: LABEL, color: "d93f0b", description: "Ouverte automatiquement quand un robot n'a pas réussi depuis trop longtemps" });
  }
  const ouvertes = (await api("GET", "/issues?state=open&labels=" + LABEL + "&per_page=100")) || [];
  const parTitre = new Map(ouvertes.map((i) => [i.title, i]));

  const actions = [];
  for (const e of etats) {
    const titre = TITRE(e.s.nom), deja = parTitre.get(titre);
    if (e.enRetard && !deja) {
      const corps = "Le robot **" + e.s.nom + "** n'a pas réussi depuis " + (e.heures == null ? "longtemps" : e.heures + " heures") + ".\n\n" +
        "- Dernière réussite : " + parisTxt(e.last) + "\n- Délai d'alerte : " + Math.round(e.s.delai / H) + " heures\n- Voir les exécutions : " + e.lien + "\n\n" +
        "Que faire : ouvrir le lien, regarder la dernière exécution en rouge (s'il y en a une), ou la relancer avec « Run workflow ».\n" +
        "Cette issue se fermera toute seule quand le robot aura de nouveau réussi.\n\n_Issue ouverte automatiquement par alerte-robots.js (lot 2B)._";
      actions.push("OUVRIR  " + titre);
      if (!dryRun) await api("POST", "/issues", { title: titre, body: corps, labels: [LABEL] });
    } else if (!e.enRetard && deja) {
      actions.push("FERMER  " + titre);
      if (!dryRun) {
        await api("POST", "/issues/" + deja.number + "/comments", { body: "Revenu à la normale : dernière réussite " + parisTxt(e.last) + ".\n\n_Fermée automatiquement par alerte-robots.js._" });
        await api("PATCH", "/issues/" + deja.number, { state: "closed", state_reason: "completed" });
      }
    }
  }
  for (const e of etats) log((e.enRetard ? "EN RETARD " : "ok        ") + e.s.nom + " — dernière réussite : " + (e.last || "aucune") + (e.heures != null ? " (" + e.heures + " h)" : ""));
  log(actions.length ? actions.join("\n") : "Aucune issue à ouvrir ni à fermer.");
  return { etats: etats.map((e) => ({ nom: e.s.nom, enRetard: e.enRetard, heures: e.heures })), actions };
}

module.exports = { main, SOURCES, TITRE, LABEL };

if (require.main === module) {
  main({ token: process.env.GITHUB_TOKEN, repo: process.env.GITHUB_REPOSITORY, now: Date.now(), dryRun: String(process.env.DRY_RUN) === "true", log: (s) => console.log(s) })
    .catch((err) => { console.error("Erreur :", err.message); process.exitCode = 1; });
}
