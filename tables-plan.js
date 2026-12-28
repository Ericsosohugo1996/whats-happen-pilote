// tables-plan.js — la fenêtre « Comment y aller » des fiches de sorties (route-modes.js), sur la page « Cafés & tables sympas ».
// Chargé par adresses.html au premier toucher sur « Y aller », avec la carte (Leaflet) : la page elle-même reste légère.
// route-modes.js s'appuie d'ordinaire sur app.js, absent ici : les quelques fonctions qu'il utilise sont redonnées ci-dessous.
var state = { city: "", userPos: null, currentEventId: null }, CITIES = {}, __itineraryMap = null, __itineraryMarkers = null;
function allEvents() { return []; }
function haversineKm(a, b, c, d) { var t = Math.PI / 180, x = Math.sin((c - a) * t / 2), y = Math.sin((d - b) * t / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * t) * Math.cos(c * t) * y * y)); }
function referencePoint() { return state.userPos; }
function distanceToEvent(e) { var u = state.userPos; return u ? haversineKm(u.lat, u.lng, e.lat, e.lng) : 0; }
function userLocationIcon() { return L.divIcon({ html: '<div class="user-loc-dot"></div>', className: "", iconSize: [20, 20], iconAnchor: [10, 10] }); }
function ensureItineraryMap() {
  if (typeof L === "undefined") return null;
  if (!__itineraryMap) {
    __itineraryMap = L.map("itinerary-map");
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>', maxZoom: 19 }).addTo(__itineraryMap);
    __itineraryMarkers = L.layerGroup().addTo(__itineraryMap);
  }
  return __itineraryMap;
}
(function () {
  "use strict";
  var CARTE = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min";
  var css = document.createElement("style");
  // mêmes couleurs, tailles et arrondis que la fenêtre des sorties dans l'application (styles.css et nouveau/ecrans.css)
  css.textContent = ".modal{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.52);display:flex;align-items:flex-end;justify-content:center;line-height:normal}.modal.hidden{display:none}" +
    ".modal-content{position:relative;box-sizing:border-box;background:var(--card);color:var(--ink);width:100%;max-width:520px;max-height:88vh;overflow-y:auto;border-radius:28px 28px 0 0;padding:26px 20px calc(30px + env(safe-area-inset-bottom))}@media (min-width:600px){.modal{align-items:center}.modal-content{border-radius:28px}}" +
    ".modal-close{position:absolute;top:14px;right:14px;z-index:2;width:42px;height:42px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-family:var(--txt);font-size:16px;cursor:pointer}" +
    "#itinerary-modal h3{margin:0 52px 12px 0;font:700 19px/normal var(--disp);letter-spacing:-.022em;overflow-wrap:anywhere}#itinerary-map{width:100%;height:260px;margin-top:4px;border-radius:20px;overflow:hidden;background:var(--line)}#itinerary-status{margin-top:10px;font-size:14.5px;font-weight:500;line-height:1.5;color:var(--mut);text-align:center}" +
    "#itinerary-modal #wz-rt-tabs :is(button,a){min-height:48px;border-radius:14px;font-size:14px;font-weight:600;color:var(--ink);background:var(--card);border-color:var(--line)}#itinerary-modal #wz-rt-tabs .on{background:var(--ink);border-color:var(--ink);color:var(--card);font-weight:700}" +
    "#itinerary-modal #wz-rt-loc{min-height:52px;border-radius:15px;font-size:16px;letter-spacing:-.005em;color:#0B0D24;background:linear-gradient(95deg,#FF6B57,#FF8A5B);box-shadow:0 14px 28px -14px rgba(255,107,87,.8)}#itinerary-modal #wz-rt-full{color:var(--ink);font-family:var(--txt)}" +
    ".user-loc-dot{width:14px;height:14px;margin:0;box-sizing:content-box;background:#14213D;border:3px solid #fff;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.35)}";
  document.head.appendChild(css);
  var m = document.createElement("div"); m.id = "itinerary-modal"; m.className = "modal hidden"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", "Comment y aller");
  m.innerHTML = '<div class="modal-content"><button type="button" class="modal-close" aria-label="Fermer">✕</button><h3></h3><div id="itinerary-map"></div><div id="itinerary-status" aria-live="polite"></div></div>';
  document.body.appendChild(m);
  var x = m.querySelector(".modal-close"), avant = null, etape = false;
  // fermée par ✕, un toucher à côté, Échap ou le bouton « retour » du téléphone (qui quittait sinon la page)
  m.addEventListener("click", function (e) { if (e.target === m || e.target === x) m.classList.add("hidden"); });
  new MutationObserver(function () {
    if (!m.classList.contains("hidden")) return;
    document.documentElement.style.overflow = ""; if (etape) { etape = false; history.back(); } if (avant) { avant.focus({ preventScroll: true }); avant = null; }
  }).observe(m, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("popstate", function () { if (etape) { etape = false; m.classList.add("hidden"); } });
  window.wzOuvrirPlan = function (t) {
    CITIES = { v: { name: t.c, lat: 0, lng: 0 } }; state.city = "v"; avant = document.activeElement;
    if (!etape) { history.pushState({ plan: 1 }, ""); etape = true; }
    document.documentElement.style.overflow = "hidden";
    window.__wzOpenRoute({ id: t.id, isPlace: true, title: t.t, place: t.c, city: "v", lat: +t.la, lng: +t.lo, exact: true, note: "Vérifie les horaires avant de te déplacer." });
    x.focus({ preventScroll: true });
  };
  function script(u) { return new Promise(function (ok, non) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = non; document.head.appendChild(s); }); }
  var l = document.createElement("link"); l.rel = "stylesheet"; l.href = CARTE + ".css"; document.head.insertBefore(l, css);
  window.wzPlanPret = Promise.all([script(CARTE + ".js"), script("route-modes.js")]);
})();
