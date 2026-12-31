// arrival-explorer.js — l'écran « Explorer » (catégories, carte, autre ville) : sorti de arrival-screen.js, chargé après l'accueil (plus-tard.js).
let __exploreSortMode = "distance";
// ---- Bonhomme 1 : explorer par catégorie, triable distance/note ----

// ---- "Tout voir" / "Autour de moi" : permet d'explorer une autre ville que sa position
// réelle, sans désactiver le GPS pour autant (on restaure la position et la ville en quittant) ----

// ---- dérivée des catégories définies une seule fois dans app.js (CATEGORIES/CATEGORY_ICONS/CATEGORY_LABELS) ----
// pour ne plus avoir à maintenir cette liste à deux endroits différents.
const EXPLORE_CATEGORIES = [{ key: "", label: "Tout" }].concat(
  (typeof CATEGORIES !== "undefined" ? CATEGORIES : []).map(function (cat) {
    const icon = (typeof CATEGORY_ICONS !== "undefined" && CATEGORY_ICONS[cat]) || "📍";
    const label = (typeof CATEGORY_LABELS !== "undefined" && CATEGORY_LABELS[cat]) || cat;
    return { key: cat, label: icon + " " + label };
  })
);
let __exploreShowAll = false;
let __exploreCurrentCategory = "";
let __exploreTimeMode = "now";

// ---- recherche par état d'esprit (bars) ----
let __exploreMoodQuery = "";

const __MOOD_SYNONYMS = {
  calme: ["calme", "tranquille", "intimiste", "feutré", "feutree", "cosy", "détente", "detente", "lounge", "discret", "discrète", "discrete", "doux", "douce"],
  festif: ["festif", "festive", "animée", "animee", "dansant", "danser", "concerts", "concert", "musique", "rooftop", "soirée", "soiree", "energique", "énergique", "fête", "fete"],
  rencontre: ["rencontre", "rencontrer", "conviviale", "convivial", "chaleureuse", "chaleureux", "décontractée", "decontractee", "décontracté", "decontracte", "quartier", "populaire", "accueillant", "esprit", "sociable", "afterwork"],
};

// ---- le "style" d'un lieu (cocktail, biere, vin, rooftop, dansant, jeux, live)
// donne un signal fiable même quand la description est courte ----
const __MOOD_STYLE_BONUS = {
  calme: ["vin", "cocktail"],
  festif: ["dansant", "live", "rooftop"],
  rencontre: ["biere", "jeux", "vin"],
};

function __moodScoreForEvent(ev, query) {
  if (!query) return 0;
  const text = [ev.title, ev.description, ev.style, ev.category, ev.scene]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const q = query.toLowerCase().trim();
  if (!q) return 0;

  let score = 0;
  const qWords = q.split(/\s+/).filter(Boolean);

  qWords.forEach(function (w) {
    if (text.indexOf(w) !== -1) score += 3;
  });

  let matchedGroup = null;
  Object.keys(__MOOD_SYNONYMS).forEach(function (moodKey) {
    const synonyms = __MOOD_SYNONYMS[moodKey];
    const queryMatchesMood = synonyms.some(function (s) { return q.indexOf(s) !== -1; });
    if (queryMatchesMood) {
      matchedGroup = moodKey;
      synonyms.forEach(function (s) {
        if (text.indexOf(s) !== -1) score += 2;
      });
    }
  });

  if (matchedGroup && ev.style && __MOOD_STYLE_BONUS[matchedGroup] && __MOOD_STYLE_BONUS[matchedGroup].indexOf(ev.style) !== -1) {
    score += 3;
  }

  return score;
}

function __exploreGetCandidates(category) {
const ref = referencePoint();
const cityKey = state.userPos ? nearestCityKey() : state.city;
const now = new Date();
const todayIso = window.__wzIsoDay(0);
const tomorrowIso = window.__wzIsoDay(1);
const timeMode = (typeof __exploreTimeMode !== "undefined") ? __exploreTimeMode : "now";
return allEvents()
.filter(function (ev) {
if (ev.city !== cityKey || !ev.lat || !ev.lng) return false;
if (category && ev.category !== category) return false;
if (ev.isPlace) return true;
if (!ev.date) return false;
if (ev.date < todayIso) return false;
if (timeMode === "now") {
if (ev.date !== todayIso) return false;
} else if (timeMode === "tonight") {
if (!window.__wzIsTonight(ev, todayIso)) return false;
} else if (timeMode === "tomorrow") {
if (ev.date !== tomorrowIso) return false;
}
return true;
})
.map(function (ev) {
return { ev: ev, dist: haversineKm(ref.lat, ref.lng, ev.lat, ev.lng), datePriority: ev.isPlace ? 1 : (ev.date === todayIso ? 0 : 1) };
});
}
function __exploreShowMap() {
const ref = referencePoint();
const cityKey = state.userPos ? nearestCityKey() : state.city;
let allNearby = allEvents().filter(function (ev) {
return ev.city === cityKey && ev.lat && ev.lng;
});
if (__exploreCurrentCategory) {
allNearby = allNearby.filter(function (ev) { return ev.category === __exploreCurrentCategory; });
}

const resultEl = document.getElementById("explore-result");
const moreBtn = document.getElementById("explore-more-btn");
moreBtn.style.display = "none";
resultEl.style.padding = "0";
resultEl.innerHTML =
'<div id="explore-leaflet-map" style="width:100%; height:300px; border-radius:16px; overflow:hidden;"></div>' +
'<div id="explore-map-cats" style="display:flex; flex-wrap:wrap; gap:14px; justify-content:center; padding:16px 10px 8px;"></div>';

const catsWrap = document.getElementById("explore-map-cats");
EXPLORE_CATEGORIES.filter(function (c) { return c.key; }).forEach(function (c) {
const btn = document.createElement("button");
const color = (typeof CATEGORY_COLORS !== "undefined" && CATEGORY_COLORS[c.key]) || "#6C757D";
const emoji = (typeof CATEGORY_ICONS !== "undefined" && CATEGORY_ICONS[c.key]) || "📍";
const active = __exploreCurrentCategory === c.key;
const labelText = c.label.replace(/^\S+\s*/, "");
btn.style.cssText = "background:none; border:none; display:flex; flex-direction:column; align-items:center; gap:5px; cursor:pointer; width:56px;";
btn.innerHTML =
'<span style="width:46px; height:46px; border-radius:50%; background:' + color + '; display:flex; align-items:center; justify-content:center; font-size:20px;' + (active ? " box-shadow:0 0 0 3px rgba(20,33,61,0.5);" : "") + '">' + emoji + '</span>' +
'<span style="font-size:10px; color:#333; font-weight:600; text-align:center;">' + labelText + '</span>';
btn.addEventListener("click", function () {
__exploreCurrentCategory = active ? "" : c.key;
__exploreShowAll = false;
__exploreShowMap();
});
catsWrap.appendChild(btn);
});

setTimeout(function () {
if (typeof L === "undefined") return void (window.__wzPlusTard && window.__wzPlusTard().then(function () { if (typeof L !== "undefined" && document.getElementById("explore-leaflet-map")) __exploreShowMap(); }));
const map = L.map("explore-leaflet-map").setView([ref.lat, ref.lng], 15);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
attribution: "© OpenStreetMap",
maxZoom: 19,
}).addTo(map);

L.circle([ref.lat, ref.lng], { radius: 1000, color: "#c1440e", fillOpacity: 0.08, weight: 1.5, dashArray: "4 4" }).addTo(map);
L.marker([ref.lat, ref.lng], { icon: (typeof userLocationIcon === "function") ? userLocationIcon() : L.divIcon({ html: '<div class="user-loc-marker"><div class="user-loc-pulse"></div><div class="user-loc-dot"></div></div>', className: "", iconSize: [20, 20], iconAnchor: [10, 10] }) }).addTo(map);

allNearby.forEach(function (ev) {
const dist = haversineKm(ref.lat, ref.lng, ev.lat, ev.lng);
if (dist > 1.2) return;
const emoji = (typeof CATEGORY_ICONS !== "undefined" && CATEGORY_ICONS[ev.category]) || "📍";
const pinColor = (typeof CATEGORY_COLORS !== "undefined" && CATEGORY_COLORS[ev.category]) || "#6C757D";
const icon = L.divIcon({
html:
'<div style="position:relative; width:32px; height:40px;">' +
'<div style="width:30px; height:30px; border-radius:50% 50% 50% 0; background:' + pinColor + '; transform:rotate(-45deg); border:2.5px solid #fff; box-shadow:0 3px 6px rgba(0,0,0,0.4); position:absolute; top:0; left:1px;"></div>' +
'<div style="position:absolute; top:0; left:1px; width:30px; height:30px; display:flex; align-items:center; justify-content:center; font-size:14px;">' + emoji + '</div>' +
"</div>",
className: "",
iconSize: [32, 40],
iconAnchor: [16, 40],
});
L.marker([ev.lat, ev.lng], { icon: icon })
.addTo(map)
.on("click", function () {
const exploreOv = document.getElementById("explore-overlay");
if (exploreOv) exploreOv.remove();
openDetail(ev.id);
});
});
}, 50);
}
function __exploreRender() {
  let list = __exploreGetCandidates(__exploreCurrentCategory);
  const moodEligible = __exploreCurrentCategory === "Bar";
  const moodQuery = (typeof __exploreMoodQuery !== "undefined") ? __exploreMoodQuery.trim() : "";
  if (moodEligible && moodQuery) {
    list.forEach(function (item) {
      item.moodScore = __moodScoreForEvent(item.ev, moodQuery);
    });
    list = list.filter(function (item) { return item.moodScore > 0; });
    list = list.slice().sort(function (a, b) {
      if (b.moodScore !== a.moodScore) return b.moodScore - a.moodScore;
      return a.dist - b.dist;
    });
  } else {
    list = list.slice().sort(function (a, b) {
      if (a.datePriority !== b.datePriority) return a.datePriority - b.datePriority;
      return a.dist - b.dist;
    });
  }
  const shown = __exploreShowAll ? list : list.slice(0, 3);
  const resultEl = document.getElementById("explore-result");
  const moreBtn = document.getElementById("explore-more-btn");
  if (!list.length) {
    resultEl.innerHTML =
      '<p style="padding:16px 0; color:#888; font-size:13px;">' +
      (moodEligible && moodQuery ? "Aucun résultat pour cette ambiance, essayez une autre recherche." : "Rien trouvé dans cette catégorie pour le moment.") +
      "</p>";
    moreBtn.style.display = "none";
    return;
  }
   resultEl.innerHTML = shown
    .map(function (item, i) {
          const walkMin = (typeof walkMinutes === "function") ? walkMinutes(item.dist) : Math.max(2, Math.round((item.dist * 12) / 5 / 5) * 5);
      return (typeof exploreRowHTML === "function")
        ? exploreRowHTML(item.ev, walkMin, i === 0)
        : "";
    })
    .join("");
  resultEl.querySelectorAll(".explore-pick").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const exploreOv = document.getElementById("explore-overlay");
      if (exploreOv) exploreOv.remove();
      openDetail(btn.dataset.id);
    });
  });
  const remaining = list.length - shown.length;
  if (remaining > 0 && !__exploreShowAll) {
    moreBtn.style.display = "block";
    moreBtn.textContent = "Voir plus (" + remaining + " autres)";
  } else {
    moreBtn.style.display = "none";
  }
}

function __exploreOpen() {
__exploreMapMode = false;
__exploreShowAll = false;
__exploreSortMode = "distance";
__exploreCurrentCategory = "";
__exploreTimeMode = "now";
__exploreMoodQuery = "";
const cityKey = state.userPos ? nearestCityKey() : state.city;
const cityName = CITIES[cityKey] ? CITIES[cityKey].name : "";
const explorePhoto = (typeof CITY_PHOTOS !== "undefined") ? CITY_PHOTOS[cityKey] : null;
const exploreHeroBg = explorePhoto
? "linear-gradient(180deg, rgba(9,14,29,0.62) 0%, rgba(13,19,38,0.78) 45%, rgba(24,17,58,0.94) 100%), url('" + explorePhoto + "') center/cover no-repeat"
: "linear-gradient(160deg, #0d1730 0%, #1a2550 55%, #2b1f4a 100%)";
const overlay = document.createElement("div");
overlay.id = "explore-overlay";
overlay.style.cssText =
"position:fixed; inset:0; background:" + exploreHeroBg + "; background-color:#0d1730; z-index:9999; display:flex; flex-direction:column; align-items:center; padding:50px 20px 20px; overflow-y:auto;";

overlay.innerHTML =
'<div style="width:100%; max-width:420px; box-sizing:border-box;">' +
'<div style="position:relative; padding:16px 18px 14px; border-radius:18px; margin-bottom:12px; overflow:hidden; text-align:center; background:linear-gradient(135deg, rgba(242,134,75,0.16), rgba(139,108,242,0.16)); border:1px solid rgba(255,255,255,0.14);">' +
'<div style="position:absolute; top:-30px; right:-20px; width:90px; height:90px; border-radius:50%; background:radial-gradient(circle, rgba(242,134,75,0.4), transparent 70%); filter:blur(24px); pointer-events:none;"></div>' +
'<div style="position:absolute; bottom:-30px; left:-20px; width:80px; height:80px; border-radius:50%; background:radial-gradient(circle, rgba(139,108,242,0.35), transparent 70%); filter:blur(24px); pointer-events:none;"></div>' +
'<div style="position:relative;">' +
'<div style="font-size:10px; font-weight:700; letter-spacing:0.6px; color:rgba(255,255,255,0.6); text-transform:uppercase;">📍 Tu es à</div>' +
'<div style="font-family:var(--font-display); font-size:23px; font-weight:700; color:#fff; margin-top:2px; line-height:1.1;">' + cityName + '</div>' +
'<div id="explore-weather-badge" style="font-family:var(--font-display); font-style:italic; font-size:12.5px; font-weight:500; color:rgba(255,255,255,0.78); margin-top:3px;">…</div>' +
'</div>' +
'</div>' +
'<button id="explore-back" style="display:block; margin:0 0 14px; padding:8px 14px; border-radius:999px; border:1px solid rgba(255,255,255,0.3); background:transparent; color:#fff; font-size:12px; cursor:pointer;">' + t("← Retour aux 3 choix") + '</button>' +
'<div id="explore-featured"></div>' +
  '<div id="explore-time-tabs" style="display:flex; gap:6px; margin-bottom:12px;">' +
'<button class="explore-time-btn" data-time="now" style="flex:1; padding:9px 4px; border-radius:10px; border:none; background:linear-gradient(135deg,#F2C879,#E85D3D); color:#fff; font-size:12px; font-weight:700; cursor:pointer;">Maintenant</button>' +
'<button class="explore-time-btn" data-time="tonight" style="flex:1; padding:9px 4px; border-radius:10px; border:1px solid rgba(255,255,255,0.3); background:transparent; color:#fff; font-size:12px; font-weight:600; cursor:pointer;">Ce soir</button>' +
'<button class="explore-time-btn" data-time="tomorrow" style="flex:1; padding:9px 4px; border-radius:10px; border:1px solid rgba(255,255,255,0.3); background:transparent; color:#fff; font-size:12px; font-weight:600; cursor:pointer;">Demain</button>' +
'</div>' +
'<div id="explore-cats" style="display:flex; gap:6px; overflow-x:auto; margin-bottom:12px; padding-bottom:2px;"></div>' +
'<div id="explore-mood-row" style="display:none; margin:-4px 0 12px;">' +
'<input id="explore-mood-search" placeholder="Calme pour discuter, festif, rencontre..." style="width:100%; box-sizing:border-box; padding:10px 14px; border-radius:999px; border:1px solid rgba(255,255,255,0.3); background:rgba(255,255,255,0.08); color:#fff; font-size:13px; outline:none;" />' +
'<div id="explore-mood-chips" style="display:flex; gap:6px; margin-top:8px; flex-wrap:wrap;"></div>' +
'</div>' +
'<div style="display:flex; gap:8px; margin-bottom:14px;">' +
'<div id="explore-sorts" style="display:flex; gap:6px; flex:1;"></div>' +
'<button id="explore-map-toggle" style="padding:9px 12px; border-radius:10px; border:1px solid rgba(255,255,255,0.3); background:transparent; color:#fff; font-size:12px; font-weight:600; cursor:pointer; white-space:nowrap;">🗺️ Carte</button>' +
"</div>" +
'<div id="explore-result" style="background:#fff; border-radius:16px; padding:0 14px;"></div>' +
'<button id="explore-more-btn" style="display:none; margin-top:10px; width:100%; padding:10px; border-radius:999px; border:1px solid rgba(255,255,255,0.3); background:transparent; color:#fff; font-size:12px; cursor:pointer;"></button>' +
'<button id="explore-close" style="width:100%; margin-top:16px; padding:12px; border-radius:999px; border:1px solid rgba(255,255,255,0.3); background:transparent; color:#fff; font-size:13px; cursor:pointer;">Fermer</button>' +
"</div>";

document.body.appendChild(overlay);

(function () {
  const featuredEl = document.getElementById("explore-featured");
  if (!featuredEl || typeof allEvents !== "function" || typeof featuredCardHTML !== "function") return;
  const todayIsoF = window.__wzIsoDay(0);
  const featuredEv = allEvents().find(function (ev) {
    return ev.featured && ev.city === cityKey && (ev.isPlace || !ev.date || ev.date >= todayIsoF);
  });
  if (!featuredEv) return;
  featuredEl.innerHTML = featuredCardHTML(featuredEv);
  const card = featuredEl.querySelector(".featured-card");
  if (card) {
    card.style.marginBottom = "14px";
    card.addEventListener("click", function () {
      overlay.remove();
      openDetail(featuredEv.id);
    });
  }
})();

(async function () {
const badge = document.getElementById("explore-weather-badge");
if (!badge || typeof weatherCurrentCoords !== "function") return;
const coords = weatherCurrentCoords();
if (!coords) { badge.remove(); return; }
try {
const url = "https://api.open-meteo.com/v1/forecast?latitude=" + coords.lat + "&longitude=" + coords.lng + "&current=temperature_2m,weather_code&timezone=auto";
const res = await fetch(url);
const data = await res.json();
const temp = Math.round(data.current.temperature_2m);
const info = weatherCodeToInfo(data.current.weather_code);
badge.textContent = info.icon + " Il fait " + temp + "°C";
} catch (e) {
badge.remove();
}
})();
overlay.addEventListener("click", function (e) {
if (e.target === overlay) overlay.remove();
if (e.target.id === "explore-close" && !__exploreOnMap) overlay.remove();
});
document.getElementById("explore-back").addEventListener("click", function () {
overlay.remove();
__arrivalShow();
});

overlay.querySelectorAll(".explore-time-btn").forEach(function (btn) {
btn.addEventListener("click", function () {
__exploreTimeMode = btn.dataset.time;
__exploreShowAll = false;
overlay.querySelectorAll(".explore-time-btn").forEach(function (b) {
b.style.background = "transparent";
b.style.color = "#fff";
b.style.border = "1px solid rgba(255,255,255,0.3)";
b.style.fontWeight = "600";
});
btn.style.background = "linear-gradient(135deg,#F2C879,#E85D3D)";
btn.style.color = "#fff";
btn.style.border = "none";
btn.style.fontWeight = "700";
__exploreRender();
});
});

// ---- recherche par ambiance (bars) ----
const moodRow = document.getElementById("explore-mood-row");
const moodInput = document.getElementById("explore-mood-search");
const moodChipsWrap = document.getElementById("explore-mood-chips");
let __moodActiveChip = "";
const MOOD_CHIPS = [
{ key: "calme", label: "🤫 Calme" },
{ key: "festif", label: "🎉 Festif" },
{ key: "rencontre", label: "💬 Rencontre" },
];

function __exploreUpdateMoodVisibility() {
const eligible = __exploreCurrentCategory === "Bar";
moodRow.style.display = eligible ? "block" : "none";
if (!eligible) {
__exploreMoodQuery = "";
__moodActiveChip = "";
moodInput.value = "";
Array.from(moodChipsWrap.children).forEach(function (c) {
c.style.background = "transparent";
c.style.border = "1px solid rgba(255,255,255,0.3)";
c.style.fontWeight = "400";
});
}
}

MOOD_CHIPS.forEach(function (m) {
const chip = document.createElement("button");
chip.type = "button";
chip.textContent = m.label;
chip.dataset.mood = m.key;
chip.style.cssText = "padding:6px 12px; border-radius:999px; border:1px solid rgba(255,255,255,0.3); background:transparent; color:#fff; font-size:12px; cursor:pointer;";
chip.addEventListener("click", function () {
if (__moodActiveChip === m.key) {
__moodActiveChip = "";
__exploreMoodQuery = "";
chip.style.background = "transparent";
chip.style.border = "1px solid rgba(255,255,255,0.3)";
chip.style.fontWeight = "400";
} else {
Array.from(moodChipsWrap.children).forEach(function (c) {
c.style.background = "transparent";
c.style.border = "1px solid rgba(255,255,255,0.3)";
c.style.fontWeight = "400";
});
__moodActiveChip = m.key;
__exploreMoodQuery = m.key;
chip.style.background = "#E85D3D";
chip.style.border = "1px solid #E85D3D";
chip.style.fontWeight = "700";
}
moodInput.value = "";
__exploreShowAll = false;
__exploreRender();
});
moodChipsWrap.appendChild(chip);
});

moodInput.addEventListener("input", function () {
__exploreMoodQuery = moodInput.value;
__moodActiveChip = "";
Array.from(moodChipsWrap.children).forEach(function (c) {
c.style.background = "transparent";
c.style.border = "1px solid rgba(255,255,255,0.3)";
c.style.fontWeight = "400";
});
__exploreShowAll = false;
__exploreRender();
});

const catsWrap = document.getElementById("explore-cats");
EXPLORE_CATEGORIES.forEach(function (c, i) {
const btn = document.createElement("button");
const activeColor = (typeof CATEGORY_COLORS !== "undefined" && CATEGORY_COLORS[c.key]) || "#fff";
btn.textContent = c.label;
btn.style.cssText =
"flex:0 0 auto; padding:8px 12px; border-radius:999px; border:1px solid " +
(i === 0 ? "#fff" : "rgba(255,255,255,0.3)") +
"; background:" +
(i === 0 ? "#fff" : "transparent") +
"; color:" +
(i === 0 ? "#14213D" : "#fff") +
"; font-size:11.5px; font-weight:600; white-space:nowrap; cursor:pointer;";
btn.addEventListener("click", function () {
__exploreCurrentCategory = c.key;
__exploreShowAll = false;
Array.from(catsWrap.children).forEach(function (b) {
b.style.background = "transparent";
b.style.color = "#fff";
b.style.border = "1px solid rgba(255,255,255,0.3)";
});
btn.style.background = c.key ? activeColor : "#fff";
btn.style.color = c.key ? "#fff" : "#14213D";
btn.style.border = "1px solid " + (c.key ? activeColor : "#fff");
__exploreUpdateMoodVisibility();
__exploreRender();
});
catsWrap.appendChild(btn);
});
__exploreUpdateMoodVisibility();
const sortsWrap = document.getElementById("explore-sorts");
const sortOptions = [
{ key: "distance", label: "📍 Plus proche" },
{ key: "rating", label: "⭐ Mieux notés" },
];
sortOptions.forEach(function (s, i) {
const btn = document.createElement("button");
btn.textContent = s.label;
btn.style.cssText =
"flex:1; padding:9px 4px; border-radius:10px; border:" +
(i === 0 ? "none" : "1px solid rgba(255,255,255,0.3)") +
"; background:" +
(i === 0 ? "#fff" : "transparent") +
"; color:" +
(i === 0 ? "#14213D" : "#fff") +
"; font-size:12px; font-weight:600; cursor:pointer;";
btn.addEventListener("click", function () {
__exploreSortMode = s.key;
__exploreShowAll = false;
Array.from(sortsWrap.children).forEach(function (b) {
b.style.background = "transparent";
b.style.color = "#fff";
b.style.border = "1px solid rgba(255,255,255,0.3)";
});
btn.style.background = "#fff";
btn.style.color = "#14213D";
btn.style.border = "none";
__exploreRender();
});
sortsWrap.appendChild(btn);
});
let __exploreOnMap = false;
function __exploreApplyMapToggleUI() {
const toggleBtn = document.getElementById("explore-map-toggle");
if (__exploreOnMap) {
toggleBtn.textContent = "☰ Liste";
toggleBtn.style.background = "#fff";
toggleBtn.style.color = "#14213D";
document.getElementById("explore-cats").style.display = "none";
moodRow.style.display = "none";
document.getElementById("explore-sorts").style.display = "none";
document.getElementById("explore-time-tabs").style.display = "none";
document.getElementById("explore-result").style.background = "transparent";
const closeBtn = document.getElementById("explore-close");
closeBtn.textContent = "☰ Retour à la liste";
closeBtn.onclick = function (e) {
e.stopPropagation();
toggleBtn.click();
};
__exploreShowMap();
} else {
toggleBtn.textContent = "🗺️ Carte";
toggleBtn.style.background = "transparent";
toggleBtn.style.color = "#fff";
document.getElementById("explore-cats").style.display = "flex";
__exploreUpdateMoodVisibility();
document.getElementById("explore-sorts").style.display = "flex";
document.getElementById("explore-time-tabs").style.display = "flex";
document.getElementById("explore-result").style.background = "#fff";
document.getElementById("explore-result").style.padding = "0 14px";
const closeBtn2 = document.getElementById("explore-close");
closeBtn2.textContent = "Fermer";
closeBtn2.onclick = null;
setTimeout(__exploreRender, 100);
}
}
document.getElementById("explore-map-toggle").addEventListener("click", function () {
__exploreOnMap = !__exploreOnMap;
__exploreApplyMapToggleUI();
});
document.getElementById("explore-more-btn").addEventListener("click", function () {
__exploreShowAll = true;
__exploreRender();
});

__exploreOnMap = true;
__exploreApplyMapToggleUI();
}
// ---- Bonhomme 2 : ambiance puis idées multiples (réutilise le Mode Escale) ----

function __exploreSwitchCity(newCityKey) {
  if (__exploreSavedUserPos === undefined) {
    __exploreSavedUserPos = state.userPos;
    __exploreSavedCity = state.city;
  }
  state.userPos = null;
  state.city = newCityKey;
  renderDiscover();
  if (typeof __nearMeRemoveTimeTabs === "function") __nearMeRemoveTimeTabs();
  __ensureArrivalBackButton();
  __ensureExploreCityBadge();
}

function __exploreOpenCityPicker() {
  const existing = document.getElementById("explore-city-picker-overlay");
  if (existing) { existing.remove(); return; }
  const overlay = document.createElement("div");
  overlay.id = "explore-city-picker-overlay";
  overlay.style.cssText =
    "position:fixed; inset:0; background:rgba(20,33,61,0.75); z-index:9500; display:flex; align-items:center; justify-content:center; padding:20px;";
  const curated = (typeof curatedCityKeys === "function") ? Array.from(curatedCityKeys()) : Object.keys(CITIES);
  const sorted = curated.filter(function (k) { return CITIES[k]; }).sort(function (a, b) {
    return CITIES[a].name.localeCompare(CITIES[b].name, "fr");
  });
  overlay.innerHTML =
    '<div style="background:#14213D; border-radius:20px; padding:20px; width:100%; max-width:360px; max-height:70vh; display:flex; flex-direction:column; box-sizing:border-box;">' +
    '<div style="color:#fff; font-weight:700; font-size:15px; margin-bottom:12px;">Explorer une autre ville</div>' +
    '<input id="explore-city-picker-input" type="text" placeholder="Rechercher une ville..." style="width:100%; box-sizing:border-box; padding:10px 14px; border-radius:999px; border:1px solid rgba(255,255,255,0.2); background:rgba(255,255,255,0.06); color:#fff; font-size:13px; margin-bottom:12px;">' +
    '<div id="explore-city-picker-list" style="overflow-y:auto; display:flex; flex-direction:column; gap:6px;"></div>' +
    '<button type="button" id="explore-city-picker-close" style="margin-top:14px; padding:10px; border-radius:999px; border:1px solid rgba(255,255,255,0.2); background:transparent; color:#9BA5C2; font-size:12px; cursor:pointer;">Fermer</button>' +
    "</div>";
  document.body.appendChild(overlay);
  overlay.addEventListener("click", function (e) { if (e.target === overlay) overlay.remove(); });
  document.getElementById("explore-city-picker-close").addEventListener("click", function () { overlay.remove(); });

  function renderList(filterText) {
    const listEl = document.getElementById("explore-city-picker-list");
    const q = (filterText || "").trim().toLowerCase();
    const matches = sorted.filter(function (k) { return !q || CITIES[k].name.toLowerCase().includes(q); }).slice(0, 40);
    listEl.innerHTML = matches.map(function (k) {
      return '<button type="button" class="explore-city-picker-item" data-city="' + k + '" style="text-align:left; padding:10px 14px; border-radius:12px; border:none; background:rgba(255,255,255,0.06); color:#fff; font-size:13px; cursor:pointer;">' + CITIES[k].name + "</button>";
    }).join("") || '<p style="color:#9BA5C2; font-size:12px;">Aucune ville trouvée.</p>';
    listEl.querySelectorAll(".explore-city-picker-item").forEach(function (btn) {
      btn.addEventListener("click", function () {
        overlay.remove();
        __exploreSwitchCity(btn.dataset.city);
      });
    });
  }
  renderList("");
  document.getElementById("explore-city-picker-input").addEventListener("input", function (e) {
    renderList(e.target.value);
  });
}
