// ---- écran d'arrivée : 3 bonhommes juste après "Je me localise" ----
// date du jour à Paris et règle « Ce soir » (lot 2A) : mêmes règles partout, même si ce fichier se charge avant app.js
window.__wzIsoDay = window.__wzIsoDay || function (n) {
  n = n || 0;
  if (typeof window.__wzParisIso === "function") return window.__wzParisIso(n);
  try {
    var p = {};
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return new Date(Date.UTC(+p.year, +p.month - 1, +p.day + n)).toISOString().slice(0, 10);
  } catch (e) { var l = new Date(); return new Date(Date.UTC(l.getFullYear(), l.getMonth(), l.getDate() + n)).toISOString().slice(0, 10); }
};
// « Ce soir » = aujourd'hui (Paris), début à 17 h ou après, ou heure de fin après 18 h (« 14:00-23:00 »).
// Sans heure, ou à « 00:00 » (heure inconnue) : pas dans « Ce soir » (toujours visible dans « Aujourd'hui »).
window.__wzIsTonight = window.__wzIsTonight || function (ev, today) {
  if (!ev || ev.isPlace || ev.date !== (today || window.__wzIsoDay(0))) return false;
  var t = String(ev.time || ""), re = /(\d{1,2})\s*[:h]\s*(\d{2})?/g, m, hm = [];
  while ((m = re.exec(t)) && hm.length < 2) { var h = +m[1], mi = +(m[2] || 0); if (h < 24 && mi < 60) hm.push(h * 60 + mi); }
  if (!hm.length || /^\s*00:00\s*$/.test(t)) return false;
  if (hm[0] >= 17 * 60) return true;
  if (hm.length > 1) { var end = hm[1] <= hm[0] ? hm[1] + 1440 : hm[1]; return end > 18 * 60; }
  return false;
};

// ville et position gardées pendant qu'on explore une autre ville (arrival-explorer.js)
let __exploreSavedUserPos = undefined;
let __exploreSavedCity = undefined;

// ---- Bonhomme 3 : vue "ville" avec la ville détectée ----

function __arrivalShowCityView() {
  if (state.userPos) state.city = nearestCityKey();
  if (typeof __hasPickedCity !== "undefined") __hasPickedCity = true;
  if (typeof __hasPickedFilter !== "undefined") __hasPickedFilter = true;
  renderDiscover();
  if (typeof __nearMeRemoveTimeTabs === "function") __nearMeRemoveTimeTabs();
  __ensureArrivalBackButton();
  __ensureExploreCityBadge();
}

function __ensureArrivalBackButton() {
  if (document.getElementById("arrival-back-floating")) return;
  const btn = document.createElement("button");
  btn.id = "arrival-back-floating";
  btn.textContent = "🛬";
  btn.title = "Revenir à l'écran d'arrivée";
  btn.style.cssText =
    "position:fixed; bottom:20px; right:20px; width:52px; height:52px; border-radius:50%; border:none; background:#14213D; color:#fff; font-size:22px; box-shadow:0 4px 12px rgba(0,0,0,0.25); z-index:9000; cursor:pointer;";
  btn.addEventListener("click", function () {
    btn.remove();
    __arrivalShow();
  });
  document.body.appendChild(btn);
}

// ---- badge "📍 Ville · changer" affiché sur l'écran de résultats : permet de choisir une
// autre ville à explorer sans toucher à la géolocalisation (restaurée au retour à l'accueil) ----
function __ensureExploreCityBadge() {
  const existing = document.getElementById("explore-city-badge");
  if (existing) existing.remove();
  if (__exploreSavedUserPos === undefined) return;
  const cityKey = state.city;
  const cityName = CITIES[cityKey] ? CITIES[cityKey].name : "";
  const btn = document.createElement("button");
  btn.id = "explore-city-badge";
  btn.type = "button";
  btn.textContent = "📍 " + cityName + " · changer";
  btn.style.cssText =
    "position:fixed; top:14px; left:50%; transform:translateX(-50%); padding:8px 16px; border-radius:999px; border:1px solid rgba(255,255,255,0.3); background:rgba(20,33,61,0.85); color:#fff; font-size:12px; font-weight:600; z-index:9000; cursor:pointer; backdrop-filter:blur(6px);";
  btn.addEventListener("click", __exploreOpenCityPicker);
  document.body.appendChild(btn);
}

// ---- "Nouveautés" : événements récemment publiés ou marqués comme exclusifs ----
const NEW_FIND_WINDOW_DAYS = 21;

function __isNewFind(ev) {
  return !!ev.insolite || (ev.createdAt && (Date.now() - ev.createdAt) < NEW_FIND_WINDOW_DAYS * 86400000);
}

function __newFindBadgeHTML(ev) {
  if (ev.insolite) {
    return '<span style="display:inline-flex; align-items:center; gap:4px; font-size:10px; font-weight:800; color:#fff; background:linear-gradient(135deg,#A57CF7,#8B6CF2); padding:3px 9px; border-radius:999px;">✨ Exclusif</span>';
  }
  return '<span style="display:inline-flex; align-items:center; gap:4px; font-size:10px; font-weight:800; color:#fff; background:linear-gradient(135deg,#F2C879,#E85D3D); padding:3px 9px; border-radius:999px;">🆕 Nouveau</span>';
}

function __newFindsShow() {
  const cityKey = state.userPos ? nearestCityKey() : state.city;
  const cityName = CITIES[cityKey] ? CITIES[cityKey].name : "";
  const finds = allEvents()
    .filter(function (ev) { return ev.city === cityKey && __isNewFind(ev); })
    .sort(function (a, b) {
      const aScore = (a.insolite ? 2 : 0) + (a.createdAt ? 1 : 0);
      const bScore = (b.insolite ? 2 : 0) + (b.createdAt ? 1 : 0);
      if (aScore !== bScore) return bScore - aScore;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

  const overlay = document.createElement("div");
  overlay.id = "newfinds-overlay";
  overlay.style.cssText =
    "position:fixed; inset:0; background:linear-gradient(165deg, #0E1526 0%, #141C36 55%, #1B1440 100%); z-index:9998; display:flex; flex-direction:column; align-items:center; padding:50px 20px 20px; overflow-y:auto;";

  const listHTML = finds.length
    ? finds.map(function (ev, i) {
        const walkMin = (typeof walkMinutes === "function") ? walkMinutes(distanceToEvent(ev)) : 10;
        return exploreRowHTML(ev, walkMin, i === 0, __newFindBadgeHTML(ev));
      }).join("")
    : '<p style="padding:16px 0; color:#888; font-size:13px;">Rien de nouveau à ' + cityName + ' pour le moment.</p>';

  overlay.innerHTML =
    '<div style="width:100%; max-width:420px; box-sizing:border-box;">' +
    '<div style="text-align:center; margin-bottom:16px;">' +
    '<div style="color:#C7CEE3; font-size:10px; font-weight:700; letter-spacing:0.6px; text-transform:uppercase;">✨ Nouveautés à</div>' +
    '<div style="font-family:\'Fraunces\', Georgia, serif; font-size:23px; font-weight:700; color:#fff; margin-top:2px;">' + cityName + '</div>' +
    '</div>' +
    '<button id="newfinds-back" style="display:block; margin:0 auto 14px; padding:8px 14px; border-radius:999px; border:1px solid rgba(255,255,255,0.3); background:transparent; color:#fff; font-size:12px; cursor:pointer;">← Retour aux choix</button>' +
    '<div id="newfinds-result" style="background:#fff; border-radius:16px; padding:0 14px;">' + listHTML + '</div>' +
    '<button id="newfinds-close" style="width:100%; margin-top:16px; padding:12px; border-radius:999px; border:1px solid rgba(255,255,255,0.3); background:transparent; color:#fff; font-size:13px; cursor:pointer;">Fermer</button>' +
    '</div>';

  document.body.appendChild(overlay);

  overlay.querySelectorAll(".explore-pick").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (window.__nvFiche && window.__nvFiche.depuisPanneau) return window.__nvFiche.depuisPanneau(overlay, btn.dataset.id);   // « Retour » ramène à cette liste
      overlay.remove();
      openDetail(btn.dataset.id);
    });
  });
  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) overlay.remove();
    if (e.target.id === "newfinds-close") overlay.remove();
  });
  document.getElementById("newfinds-back").addEventListener("click", function () {
    overlay.remove();
    __arrivalShow();
  });
}
// ---- retour à l'accueil ----
// L'ancien écran d'arrivée (« les 3 bonhommes ») n'est plus montré : home-v2.js le retirait aussitôt construit. Il coûtait quand même, à chaque
// ouverture, le tri de toutes les sorties, sept drapeaux et une photo de ville. Reste ce qui sert : retrouver sa ville et sa position (30/12/2026).
function __arrivalShow() {
const existing = document.getElementById("arrival-screen-overlay");
if (existing) existing.remove();
const floating = document.getElementById("arrival-back-floating");
if (floating) floating.remove();
const exploreBadge = document.getElementById("explore-city-badge");
if (exploreBadge) exploreBadge.remove();
if (__exploreSavedUserPos !== undefined) {
state.userPos = __exploreSavedUserPos;
state.city = __exploreSavedCity;
__exploreSavedUserPos = undefined;
__exploreSavedCity = undefined;
}
}

function __arrivalShareCity() {
  const cityKey = state.userPos ? nearestCityKey() : state.city;
  const cityName = CITIES[cityKey] ? CITIES[cityKey].name : "";
  const text = "Découvre les événements, musées et bonnes adresses de " + cityName + " sur Whazup : https://whazup.fr";
  if (navigator.share) {
    navigator.share({ title: "Whazup", text: text }).catch(function () {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(function () {
      if (typeof showShareToast === "function") showShareToast("✓ Lien copié ! Colle-le dans ton message.");
    }).catch(function () {});
  }
}
function __arrivalShowSearching() {
  const overlay = document.createElement("div");
  overlay.id = "arrival-searching-overlay";
  overlay.style.cssText =
    "position:fixed; inset:0; background:#14213D; z-index:9998; display:flex; flex-direction:column; align-items:center; justify-content:center;";
  overlay.innerHTML =
    '<div id="arrival-searching-wrap" style="display:flex; flex-direction:column; align-items:center; gap:12px; animation:arrivalBounce 1s ease-in-out infinite;">' +
   '<svg width="72" height="72" viewBox="0 0 200 220"><path d="M100 20 C 62 20 34 50 34 88 C 34 116 60 142 82 162 L100 178 L118 162 C 140 142 166 116 166 88 C 166 50 138 20 100 20 Z" fill="#fff"></path><circle cx="78" cy="92" r="9" fill="#14213D"></circle><circle cx="122" cy="92" r="9" fill="#14213D"></circle><path d="M74 116 Q100 138 126 116" fill="none" stroke="#14213D" stroke-width="6" stroke-linecap="round"></path></svg>' +
    '<span style="color:#fff; font-size:13px; font-weight:600;">📍 Recherche de ta position...</span>' +
    "</div>" +
    '<button type="button" id="arrival-searching-cancel" style="margin-top:22px; background:transparent; border:1px solid rgba(255,255,255,.5); color:#fff; font-size:13px; font-weight:600; padding:9px 18px; border-radius:999px;">Annuler</button>';
  document.body.appendChild(overlay);
  if (!document.getElementById("arrival-searching-style")) {
    const styleTag = document.createElement("style");
    styleTag.id = "arrival-searching-style";
    styleTag.textContent =
      "@keyframes arrivalBounce{0%,100%{transform:translateY(0);}50%{transform:translateY(-8px);}}";
    document.head.appendChild(styleTag);
  }
  function __arrivalDismissSearching(){
    const ov = document.getElementById("arrival-searching-overlay");
    if (ov) ov.remove();
    if (window.__arrivalShow) __arrivalShow();
    else if (typeof renderDiscover === "function") renderDiscover();
  }
  const cancelBtn = document.getElementById("arrival-searching-cancel");
  if (cancelBtn) cancelBtn.onclick = __arrivalDismissSearching;
  // Filet de sécurité : si personne ne retire cet écran dans les 10 secondes
  // (navigateur qui ne déclenche jamais le minuteur de géolocalisation tant que
  // la permission reste en attente, par exemple), on le referme nous-mêmes pour
  // ne jamais laisser l'utilisateur bloqué sans solution.
  setTimeout(function(){
    if (document.getElementById("arrival-searching-overlay")) __arrivalDismissSearching();
  }, 10000);
}

// ---- bouton retour sur "Tout voir" -> revient aux 3 choix ----
document.addEventListener("click", function (e) {
  if (e.target && e.target.id === "btn-discover-back") {
    __arrivalShow();
  }
});
