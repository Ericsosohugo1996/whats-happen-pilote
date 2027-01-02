// ---- bars toujours ouverts : ajout à la liste des sorties, tri et filtre par style. La liste elle-même est dans bar-places.js. ----
// Pour revenir à un chargement immédiat : remettre <script defer src="bar-places.js"></script> juste après ce fichier dans index.html.
const CURATED_BARS = [];
(function () {
  let parti = false;
  function charger() {
    if (parti || CURATED_BARS.length) return; parti = true;
    const s = document.createElement("script"); s.src = "min/bar-places.js";
    s.onload = function () {
      // nouvelle liste : nouveau/vitesse.js garde allEvents() en mémoire tant que state ne change pas
      state.osmBars = (state.osmBars || []).slice();
      renderDiscover();
    };
    s.onerror = function () { parti = false; };
    document.body.appendChild(s);
  }
  // lien direct vers une fiche : elle peut être l'un de ces bars, on n'attend pas (sauf une sortie trouvée par un robot : même liste que share-event.js)
  if (/[?&]ev=/.test(location.search) && !/[?&]ev=(oa|dt|tm|sg|pq|onoel|pfidee|nice|pbroc)-[^&]*&v=/.test(location.search)) return void document.addEventListener("DOMContentLoaded", charger);
  // sinon, dès que l'accueil est affiché (18 s au plus)
  let essais = 0, affiche = 0;
  (function voir() {
    const vu = !document.documentElement.classList.contains("wz-boot"); if (vu) affiche = affiche || Date.now();
    if ((vu && (window.__wzSortiesLa || Date.now() - affiche > 6000)) || ++essais > 90) return void setTimeout(charger, 900);   // après les sorties de la ville (data-loader.js)
    setTimeout(voir, 200);
  })();
})();

const __allEventsBaseBars = allEvents;
allEvents = function () {
  return [...__allEventsBaseBars(), ...CURATED_BARS];
};

// ---- tri par distance ou par note pour les bars ----
let __barSortMode = "distance";

const __visibleEventsBaseBarSort = visibleEvents;
visibleEvents = function () {
  let events = __visibleEventsBaseBarSort();
  if (state.selectedCategories && state.selectedCategories.has("Bar") && __barSortMode === "rating") {
    events = events.slice().sort(function (a, b) {
      const ra = a.category === "Bar" ? a.rating || 0 : -1;
      const rb = b.category === "Bar" ? b.rating || 0 : -1;
      return rb - ra;
    });
  }
  return events;
};

// ---- filtre par style de bar ----
const BAR_STYLES = [
  { key: "cocktail", label: "🍸 Cocktails" },
  { key: "biere", label: "🍺 Bière/Pub" },
  { key: "rooftop", label: "🌆 Rooftop" },
  { key: "dansant", label: "💃 Dansant" },
  { key: "vin", label: "🍷 Vin" },
  { key: "jeux", label: "🎮 Jeux" },
  { key: "live", label: "🎵 Musique live" },
];
let __selectedBarStyle = null;

const __baseVisibleEventsBarStyle = baseVisibleEvents;
baseVisibleEvents = function () {
  let events = __baseVisibleEventsBarStyle();
  if (__selectedBarStyle) {
    events = events.filter(function (ev) {
      return ev.category !== "Bar" || ev.style === __selectedBarStyle;
    });
  }
  return events;
};

function __ensureBarStyleChips() {
  const filtersPanel = document.getElementById("category-chips");
  if (!filtersPanel || !filtersPanel.parentNode) return;
  const isBarActive = state.selectedCategories && state.selectedCategories.has("Bar");
  let wrap = document.getElementById("bar-style-chips");
  let sortWrap = document.getElementById("bar-sort-buttons");
  if (!isBarActive) {
    if (wrap) wrap.remove();
    if (sortWrap) sortWrap.remove();
    __selectedBarStyle = null;
    __barSortMode = "distance";
    return;
  }
  if (!sortWrap) {
    sortWrap = document.createElement("div");
    sortWrap.id = "bar-sort-buttons";
    sortWrap.style.cssText = "display:flex; gap:6px; margin-top:8px;";
    filtersPanel.parentNode.insertBefore(sortWrap, filtersPanel.nextSibling);
  }
  sortWrap.innerHTML =
    '<button type="button" class="bar-sort-btn" data-sort="distance" style="flex:1; padding:8px 4px; border-radius:10px; border:1px solid ' +
    (__barSortMode === "distance" ? "#14213D" : "rgba(0,0,0,0.15)") +
    "; background:" +
    (__barSortMode === "distance" ? "#14213D" : "#fff") +
    "; color:" +
    (__barSortMode === "distance" ? "#fff" : "inherit") +
    '; font-size:12px; font-weight:600; cursor:pointer;">📍 Plus proche</button>' +
    '<button type="button" class="bar-sort-btn" data-sort="rating" style="flex:1; padding:8px 4px; border-radius:10px; border:1px solid ' +
    (__barSortMode === "rating" ? "#14213D" : "rgba(0,0,0,0.15)") +
    "; background:" +
    (__barSortMode === "rating" ? "#14213D" : "#fff") +
    "; color:" +
    (__barSortMode === "rating" ? "#fff" : "inherit") +
    '; font-size:12px; font-weight:600; cursor:pointer;">⭐ Mieux notés</button>';
  sortWrap.querySelectorAll(".bar-sort-btn").forEach(function (btn) {
    btn.onclick = function () {
      __barSortMode = btn.dataset.sort;
      renderDiscover();
    };
  });

  if (!wrap) {
    wrap = document.createElement("div");
    wrap.id = "bar-style-chips";
    wrap.style.cssText = "display:flex; gap:6px; overflow-x:auto; margin-top:8px; padding-bottom:2px;";
    sortWrap.parentNode.insertBefore(wrap, sortWrap.nextSibling);
  }
  wrap.innerHTML = BAR_STYLES.map(function (s) {
    const active = __selectedBarStyle === s.key;
    return (
      '<button type="button" class="bar-style-chip" data-style="' +
      s.key +
      '" style="flex:0 0 auto; padding:7px 12px; border-radius:999px; border:1px solid ' +
      (active ? "#14213D" : "rgba(0,0,0,0.15)") +
      "; background:" +
      (active ? "#14213D" : "#fff") +
      "; color:" +
      (active ? "#fff" : "inherit") +
      '; font-size:11.5px; white-space:nowrap; cursor:pointer;">' +
      s.label +
      "</button>"
    );
  }).join("");
  wrap.querySelectorAll(".bar-style-chip").forEach(function (btn) {
    btn.onclick = function () {
      const key = btn.dataset.style;
      __selectedBarStyle = __selectedBarStyle === key ? null : key;
      renderDiscover();
    };
  });
}

const __renderDiscoverBaseBarStyle = renderDiscover;
renderDiscover = function () {
  __renderDiscoverBaseBarStyle();
  __ensureBarStyleChips();
}
