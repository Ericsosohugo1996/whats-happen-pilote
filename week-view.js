// ---- vue 30 jours : remplace les 4 compteurs par une bande de jours cliquables et défilable ----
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
const WEEKDAY_LABELS_SHORT = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const MONTH_LABELS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const WEEKDAY_LABELS_SHORT_BY_LANG = {
  fr: ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  es: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
  de: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"],
  it: ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"],
  ja: ["日", "月", "火", "水", "木", "金", "土"],
  zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
};
const MONTH_LABELS_SHORT_BY_LANG = {
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  en: ["Jan.", "Feb.", "Mar.", "Apr.", "May", "Jun.", "Jul.", "Aug.", "Sep.", "Oct.", "Nov.", "Dec."],
  es: ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic."],
  de: ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."],
  it: ["gen.", "feb.", "mar.", "apr.", "mag.", "giu.", "lug.", "ago.", "set.", "ott.", "nov.", "dic."],
  ja: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
  zh: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
};
function __weekdayLabels() {
  return (typeof currentLang !== "undefined" && WEEKDAY_LABELS_SHORT_BY_LANG[currentLang.value]) || WEEKDAY_LABELS_SHORT;
}
function __monthLabels() {
  return (typeof currentLang !== "undefined" && MONTH_LABELS_SHORT_BY_LANG[currentLang.value]) || MONTH_LABELS_SHORT;
}
const WEEK_VIEW_DAYS = 30;

const __matchesPeriodBase = matchesPeriod;
matchesPeriod = function (ev, period) {
  if (period && /^\d{4}-\d{2}-\d{2}$/.test(period)) {
    if (ev.isPlace) return true;
    return ev.date === period;
  }
  return __matchesPeriodBase(ev, period);
};

function renderWeekStrip(events) {
  const banner = document.getElementById("week-strip-banner");
  if (!banner) return;
   const weekdayLabels = __weekdayLabels();
  const monthLabels = __monthLabels();
  const days = [];
  // compté en un seul passage : avant, toute la liste était relue 30 fois à chaque affichage
  const parJour = {};
  events.forEach(function (ev) { if (!ev.isPlace) parJour[ev.date] = (parJour[ev.date] || 0) + 1; });
  for (let i = 0; i < WEEK_VIEW_DAYS; i++) {
    const iso = window.__wzIsoDay(i);
    const d = new Date(iso + "T12:00:00"); // jour de la semaine et du mois de cette date (heure de Paris)
    const count = parJour[iso] || 0;
    days.push({
      iso: iso,
      label: weekdayLabels[d.getDay()],
      dateLabel: d.getDate() + " " + monthLabels[d.getMonth()],
      count: count,
    });
  }
  const selected =
    state.selectedPeriod && /^\d{4}-\d{2}-\d{2}$/.test(state.selectedPeriod) ? state.selectedPeriod : null;

  // la bande est redessinée à chaque affichage : on garde sa position, et un jour qu'on vient de choisir est ramené au milieu
  // (la position est notée quand on fait glisser : la lire ici obligeait le téléphone à recalculer toute la page)
  if (!banner.__wzSuivi) {
    banner.__wzSuivi = true; banner.__wzPos = 0;
    banner.addEventListener("scroll", function (e) { if (e.target.classList && e.target.classList.contains("week-strip")) banner.__wzPos = e.target.scrollLeft; }, { capture: true, passive: true });
  }
  const pos = banner.__wzPos;

   banner.innerHTML =
    '<div class="week-strip-hint">' + (typeof t === "function" ? t("← glissez pour voir plus loin →") : "← glissez pour voir plus loin →") + '</div>' +
    '<div class="week-strip">' +
    days
      .map(function (d) {
        const active = d.iso === selected;
        return (
          '<button type="button" class="week-day-btn' +
          (active ? " active" : "") +
          '" data-date="' +
          d.iso +
          '"><span class="week-day-label">' +
          d.label +
          '</span><span class="week-day-date">' +
          d.dateLabel +
          '</span><span class="week-day-count">' +
          d.count +
          "</span></button>"
        );
      })
      .join("") +
    "</div>";

  const bande = banner.querySelector(".week-strip"), actif = bande.querySelector(".active");
  if (window.__wzJourChoisi && !selected && state.selectedPeriod) banner.__wzPos = 0;   // « Demain », « Ce soir »… : retour au début
  else if (pos) bande.scrollLeft = pos;
  if (actif && (window.__wzJourChoisi !== selected || !bande.clientWidth)) {
    const centrer = function () { bande.scrollLeft = actif.offsetLeft - bande.offsetLeft - (bande.clientWidth - actif.offsetWidth) / 2; };
    centrer(); if (!bande.clientWidth) requestAnimationFrame(centrer);
  }
  window.__wzJourChoisi = selected;

  banner.querySelectorAll(".week-day-btn").forEach(function (btn) {
    btn.onclick = function () {
      const clickedDate = btn.dataset.date;
      state.selectedPeriod = state.selectedPeriod === clickedDate ? null : clickedDate;
      renderDiscover();
    };
  });
}

const __renderDiscoverBaseWeekStrip = renderDiscover;
renderDiscover = function () {
  __renderDiscoverBaseWeekStrip();
  renderWeekStrip(baseVisibleEvents());
};
