// lots.js — les scripts de l'accueil, dans l'ordre où ils s'exécutent, regroupés en paquets (déc. 2026).
// alleger.js les met bout à bout dans « min/lot-N.js » ; index.html ne demande que ces paquets : moitié moins de fichiers, environ une seconde gagnée sur un téléphone lent.
// Nouveau script de l'accueil : l'ajouter ici, à sa place (pas dans index.html). app.js reste seul, entre lot-1 et lot-2.
// Un fichier dont un nom est utilisé par un voisin placé avant lui ouvre un nouveau paquet : tests/lots.test.js le vérifie.
module.exports = {
  "lot-1.js": [
    "photo-regles.js", "dessins-whazup.js", "nouveau/vitesse.js", "photo-verifiee.js", "photo-du-lieu.js", "data-loader.js", "recurrence.js",
    "prix-coherent.js", "firebase-apres.js",
  ],
  "lot-2.js": [
    "city-photos-loader.js", "event-links.js", "intro-globe.js", "weather.js", "notifications.js", "time-filter.js", "surprise-me.js",
    "bars-inscription.js", "ongoing-events.js", "shotgun-link.js", "itinerary-me.js", "share-event.js", "week-view.js", "free-search.js",
    "loading-mascot.js",
  ],
  "lot-3.js": [
    "bar-tri.js", "museum-places.js", "museum-places-restaure.js", "arrival-screen.js", "unified-explore.js",
  ],
  "lot-4.js": [
    "bonhomme-banner.js", "change-city-button.js", "plus-tard.js", "perf-boost.js", "home-polish.js", "fast-open.js", "home-rows.js",
    "search-pill.js", "home-clean.js",
  ],
  "lot-5.js": [
    "fiche-texte.js", "warm-theme.js", "install-banner.js", "warm-motion.js", "home-count.js", "welcome-tour.js", "local-areas.js",
    "nav-back.js", "date-picker.js", "multi-day-dates.js", "divers-rescue.js", "jours-marche.js", "market-days.js", "nouveau/vitesse-doublons.js",
    "dedupe.js", "bonnes-adresses-home.js",
  ],
  "lot-6.js": [
    "decouvrir.js", "noel.js", "nouvel-an.js", "nouveau/recherche.js", "nouveau/selection.js", "nouveau/nouveau.js", "nouveau/carte.js",
    "nouveau/fiche.js", "nouveau/favoris.js", "nouveau/ameliorations.js", "deeplink.js",
  ],
};
