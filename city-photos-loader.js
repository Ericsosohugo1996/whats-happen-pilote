// Utilise les photos de villes copiées sur whazup.fr (city-photos.json) au lieu de Wikimedia.
// déc. 2026 : les photos ne sont plus chargées d'avance (27 photos, 2,1 Mo à chaque ouverture, qui retardaient l'accueil
// sur téléphone) : chacune se charge quand sa ville est affichée.
(function () {
  function go() {
    if (typeof CITY_PHOTOS === "undefined") return;
    fetch("city-photos.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (map) {
        if (map) Object.keys(map).forEach(function (k) { if (CITY_PHOTOS[k]) CITY_PHOTOS[k] = map[k]; });
      });
  }
  go();
})();
