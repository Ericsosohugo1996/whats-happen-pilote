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

// ---- notifications simples : alerte quand de nouveaux événements apparaissent dans la ville suivie ----
function getFollowedCity(){
  return localStorage.getItem("wh_followed_city");
}
function setFollowedCity(cityKey){
  if (cityKey) localStorage.setItem("wh_followed_city", cityKey);
  else localStorage.removeItem("wh_followed_city");
  updateNotifBtn();
}
function seenEventsKey(cityKey){ return "wh_seen_events_" + cityKey; }
function loadSeenEvents(cityKey){
  try { return new Set(JSON.parse(localStorage.getItem(seenEventsKey(cityKey)) || "[]")); }
  catch(e){ return new Set(); }
}
function saveSeenEvents(cityKey, idsSet){
  localStorage.setItem(seenEventsKey(cityKey), JSON.stringify([...idsSet]));
}
function followedCityEvents(cityKey){
  return allEvents().filter(ev => ev.city === cityKey && !ev.isPlace);
}
function showLocalNotification(title, body){
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready.then(reg => {
    reg.showNotification(title, {
      body: body,
      icon: "/logo-192.png",
      badge: "/logo-192.png",
    });
  }).catch(err => console.error("Erreur notification :", err));
}
function checkFollowedCityForNewEvents(){
  const cityKey = getFollowedCity();
  if (!cityKey) return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const events = followedCityEvents(cityKey);
  const currentIds = new Set(events.map(ev => ev.id));
  const seen = loadSeenEvents(cityKey);
  const isFirstCheck = seen.size === 0;
  const newOnes = events.filter(ev => !seen.has(ev.id));
  if (!isFirstCheck && newOnes.length > 0){
    const cityName = (CITIES[cityKey] && CITIES[cityKey].name) || cityKey;
    const title = newOnes.length === 1
      ? "1 nouvel événement à " + cityName
      : newOnes.length + " nouveaux événements à " + cityName;
    const body = newOnes.slice(0, 3).map(ev => ev.title).join(" · ");
    showLocalNotification(title, body);
  }
  saveSeenEvents(cityKey, currentIds);
}
// ---- rappel avant un événement marqué "intéressé(e)" ----
function remindedEventsKey(){ return "wh_reminded_events"; }
function loadRemindedEvents(){
  try { return new Set(JSON.parse(localStorage.getItem(remindedEventsKey()) || "[]")); }
  catch(e){ return new Set(); }
}
function markEventReminded(id){
  const set = loadRemindedEvents();
  set.add(id);
  localStorage.setItem(remindedEventsKey(), JSON.stringify([...set]));
}
async function checkInterestedEventsReminder(){
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const user = (typeof auth !== "undefined") ? auth.currentUser : null;
  if (!user) return;
  let interestDocs;
  try {
    const snap = await db.collection("users").doc(user.uid).collection("interests").get();
    interestDocs = snap.docs.map(d => d.id);
  } catch (e) { return; }
  if (!interestDocs.length) return;
  const reminded = loadRemindedEvents();
  const now = Date.now();
  const events = allEvents();
  interestDocs.forEach(id => {
    if (reminded.has(id)) return;
    const ev = events.find(e => e.id === id) || (window.__wzFindEvent ? window.__wzFindEvent(id) : null); // ou ancien identifiant
    if (!ev || ev.isPlace || !ev.date || !ev.time) return;
    const startAt = new Date(ev.date + "T" + ev.time + ":00").getTime();
    if (isNaN(startAt)) return;
    const minutesUntil = (startAt - now) / 60000;
    // Rappel dans la fenêtre "commence dans moins de 2h, pas encore commencé"
    if (minutesUntil > 0 && minutesUntil <= 120){
      const label = minutesUntil <= 60 ? Math.round(minutesUntil) + " min" : Math.round(minutesUntil / 60) + "h";
      showLocalNotification("⏰ " + ev.title, "Ça commence dans " + label + " · " + (ev.place || ""));
      markEventReminded(id);
    }
  });
}

// ---- alerte de proximité : événement en cours/imminent tout près de vous ----
function proximityAlertedKey(){ return "wh_alerted_proximity"; }
function loadProximityAlerted(){
  try { return new Set(JSON.parse(localStorage.getItem(proximityAlertedKey()) || "[]")); }
  catch(e){ return new Set(); }
}
function markProximityAlerted(id){
  const set = loadProximityAlerted();
  set.add(id);
  localStorage.setItem(proximityAlertedKey(), JSON.stringify([...set]));
}
function checkNearbyImminentEvents(){
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  if (!state.userPos || typeof haversineKm !== "function") return;
  const alerted = loadProximityAlerted();
  const today = window.__wzIsoDay(0);
  const now = Date.now();
  const events = allEvents().filter(ev => !ev.isPlace && ev.date === today && ev.lat && ev.lng);
  events.forEach(ev => {
    if (alerted.has(ev.id)) return;
    const distKm = haversineKm(state.userPos.lat, state.userPos.lng, ev.lat, ev.lng);
    if (distKm > 0.3) return; // 300 m
    if (!ev.time) return;
    const startAt = new Date(ev.date + "T" + ev.time + ":00").getTime();
    const minutesUntil = (startAt - now) / 60000;
    // en cours (jusqu'à 2h après le début) ou imminent (dans les 30 min)
    if (minutesUntil >= -120 && minutesUntil <= 30){
      showLocalNotification("📍 Tout près de vous", ev.title + (minutesUntil > 0 ? " · dans " + Math.round(minutesUntil) + " min" : " · en cours"));
      markProximityAlerted(ev.id);
    }
  });
}

function updateNotifBtn(){
  const btn = document.getElementById("btn-notif-follow");
  if (!btn) return;
  const followed = getFollowedCity();
  const isCurrentCityFollowed = followed && followed === state.city;
  btn.textContent = isCurrentCityFollowed ? "🔔 Ville suivie" : "🔕 Suivre cette ville";
  btn.classList.toggle("chip-btn--primary", !!isCurrentCityFollowed);
}
document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("btn-notif-follow");
  if (!btn) return;
  btn.onclick = () => {
    if (!("Notification" in window)){
      alert("Les notifications ne sont pas prises en charge par ce navigateur.");
      return;
    }
    const followed = getFollowedCity();
    if (followed === state.city){
      setFollowedCity(null);
      return;
    }
    Notification.requestPermission().then(perm => {
      if (perm === "granted"){
        setFollowedCity(state.city);
        saveSeenEvents(state.city, new Set(followedCityEvents(state.city).map(ev => ev.id)));
      } else {
        alert("Notifications refusées. Vous pouvez les autoriser dans les réglages du navigateur.");
      }
    });
  };
});
const __renderDiscoverBase = renderDiscover;
renderDiscover = function(){
  __renderDiscoverBase();
  updateNotifBtn();
};
function runNotificationChecks(){
  checkFollowedCityForNewEvents();
  checkInterestedEventsReminder();
  checkNearbyImminentEvents();
}
setTimeout(runNotificationChecks, 5000);
setInterval(runNotificationChecks, 5 * 60 * 1000);

