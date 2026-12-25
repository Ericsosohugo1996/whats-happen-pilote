
// ---- notifications push (vraies notifications, même appli fermée) ----
// Portée volontairement limitée à un seul cas d'usage : le rappel avant un événement marqué
// "intéressé(e)". Les alertes de proximité restent locales (elles ont besoin de la position en
// temps réel, qu'un serveur ne peut pas connaître sans que le téléphone la lui envoie en continu
// en arrière-plan — ce qu'un site web ne peut pas faire). Les nouveaux événements dans la ville
// suivie restent aussi en local pour l'instant, pour la même raison de faisabilité (ça
// demanderait de dupliquer côté serveur toutes les sources d'événements du site).
//
// Pour activer : coller la clé VAPID (Firebase Console → Paramètres du projet → Cloud Messaging
// → Configuration Web Push → « Générer une paire de clés ») ci-dessous.
(function(){ try { if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) { var sc = document.createElement("script"); sc.src = "native-ios.js"; document.head.appendChild(sc); } } catch (e) {} })();
// chargé après l'affichage de l'accueil (plus-tard.js) : la page est alors déjà prête
function __pushPret(f){ if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", f); else f(); }
const FCM_VAPID_KEY = "BHZqP1TH4g9DUqHd4hIgzAcriAVmPYEQiusRUrdFed9ATQFHnQ_PAqepoQUQLWwOVduM0j4MtL6r06cKlhwSl1o";

// Ville utilisée pour la notification hebdomadaire « Ton week-end » : la ville suivie si
// il y en a une, sinon la ville actuellement affichée.
function __pushCityKey(){
  try {
    var c = localStorage.getItem("wh_followed_city") || (typeof state !== "undefined" && state.city) || "";
    return /^[a-z0-9-]+$/.test(c) ? c : null;
  } catch (e) { return null; }
}
// Met à jour la ville enregistrée quand l'utilisateur suit une autre ville.
function __syncPushCity(){
  try {
    var NAT = window.__wzNative && window.__wzNative.on;
    if (NAT ? window.__wzNative.pushStatus() !== "granted" : (!("Notification" in window) || Notification.permission !== "granted")) return;
    if (typeof auth === "undefined" || !auth.currentUser) return;
    var c = __pushCityKey();
    if (c) db.collection("users").doc(auth.currentUser.uid).set({ pushCity: c }, { merge: true });
  } catch (e) {}
}
__pushPret(function () {
  if (typeof setFollowedCity === "function") {
    var __origSetFollowed = setFollowedCity;
    window.setFollowedCity = function (k) { var r = __origSetFollowed.apply(this, arguments); setTimeout(__syncPushCity, 300); return r; };
  }
});

async function __registerPushToken(){
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  if (!("serviceWorker" in navigator)) return;
  if (typeof firebase === "undefined" || !firebase.messaging) return;
  if (!FCM_VAPID_KEY || FCM_VAPID_KEY.indexOf("COLLE_ICI") === 0) {
    console.warn("Notifications push : clé VAPID non configurée (voir push-notifications.js).");
    return;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    const messaging = firebase.messaging();
    const token = await messaging.getToken({ vapidKey: FCM_VAPID_KEY, serviceWorkerRegistration: reg });
    if (!token) return;
    const user = auth.currentUser;
    if (!user) return;
    await db.collection("users").doc(user.uid).set(
      { fcmToken: token, fcmTokenAt: Date.now(), fcmLang: (typeof currentLang !== "undefined" ? currentLang.value : "fr"), pushCity: __pushCityKey() },
      { merge: true }
    );
  } catch (err) {
    console.error("Erreur enregistrement notification push :", err);
  }
}

// Enregistre/rafraîchit le token au chargement si la permission est déjà accordée (session
// précédente), après un court délai pour laisser la connexion Firebase (même anonyme) s'établir.
__pushPret(() => {
  if (("Notification" in window) && Notification.permission === "granted") {
    setTimeout(__registerPushToken, 1500);
  }
});

// La permission de notification peut être demandée depuis plusieurs endroits du site (bouton
// "Suivre cette ville", etc.) ; quel que soit l'endroit, dès qu'elle est accordée on enregistre
// le token push.
if ("Notification" in window) {
  const __origRequestPermission = Notification.requestPermission.bind(Notification);
  Notification.requestPermission = function () {
    return __origRequestPermission().then(function (perm) {
      if (perm === "granted") __registerPushToken();
      return perm;
    });
  };
}

// Si un push arrive alors que l'onglet est déjà ouvert au premier plan, Firebase ne l'affiche
// pas automatiquement (ça reste au navigateur/OS quand l'onglet est en arrière-plan ou fermé) :
// on l'affiche nous-mêmes dans ce cas, avec la même fonction que les notifications locales.
__pushPret(() => {
  if (typeof firebase === "undefined" || !firebase.messaging || !firebase.messaging.isSupported || !firebase.messaging.isSupported()) return;
  try {
    firebase.messaging().onMessage(function (payload) {
      const n = payload.notification || {};
      if (typeof showLocalNotification === "function") {
        showLocalNotification(n.title || "Whazup", n.body || "");
      }
    });
  } catch (e) {
    console.error("Erreur messagerie push (premier plan) :", e);
  }
});

// ---- Bandeau d'accueil « Ton week-end » : propose d'activer les notifications ----
// Visible seulement si le navigateur sait faire des notifications et que l'utilisateur n'a encore
// ni accepté ni refusé. « Plus tard » le masque 30 jours. Pour tout annuler : supprimer ce bloc.
(function () {
  "use strict";
  var KEY = "wh_wkbanner_until";
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function eligible() {
    var NAT = window.__wzNative && window.__wzNative.on;
    if (NAT) { if (window.__wzNative.pushStatus() !== "prompt") return false; }
    else {
      if (!("Notification" in window) || !("serviceWorker" in navigator)) return false;
      if (Notification.permission !== "default") return false;
    }
    return Number(lsGet(KEY) || 0) < Date.now();
  }
  var css = document.createElement("style");
  css.textContent =
    "#wz-wk{order:2;display:flex;align-items:center;gap:12px;margin:0 16px 12px;width:calc(100% - 32px);box-sizing:border-box;padding:12px 14px;border:1px solid #EADFD2;border-radius:16px;background:#fff;font-family:inherit}" +
    "#wz-wk .wk-i{font-size:22px;line-height:1}#wz-wk .wk-t{flex:1;min-width:0}#wz-wk b{display:block;font-size:15px;color:#14213D}" +
    "#wz-wk small{display:block;font-size:12.5px;color:#6B7280;margin-top:1px}" +
    "#wz-wk .wk-go{border:0;border-radius:999px;background:#E85D3D;color:#fff;font-weight:800;font-size:14px;padding:9px 14px;cursor:pointer;font-family:inherit}" +
    "#wz-wk .wk-no{border:0;background:none;color:#6B7280;font-size:12.5px;padding:6px 4px;cursor:pointer;font-family:inherit}" +
    "body.wz-nocity #wz-wk{display:none !important}";
  document.head.appendChild(css);

  function remove() { var e = document.getElementById("wz-wk"); if (e && e.parentNode) e.parentNode.removeChild(e); }
  function activate() {
    var p;
    try { p = (window.__wzNative && window.__wzNative.on) ? window.__wzNative.pushRequest() : Notification.requestPermission(); } catch (e) { return remove(); }
    Promise.resolve(p).then(function (perm) {
      if (perm === "granted") {
        try {
          if (typeof auth !== "undefined" && auth.currentUser) {
            db.collection("users").doc(auth.currentUser.uid).set({ weekendPush: true, prefs: { reminders: { weekend: true } } }, { merge: true });
          }
        } catch (e) {}
        setTimeout(__syncPushCity, 2500);
      }
    }).then(remove, remove);
  }
  function paint() {
    try {
      if (!eligible()) return remove();
      var host = document.getElementById("view-discover");
      var anchor = document.getElementById("wz-ba") || document.getElementById("sc-surprise");
      if (!host || !anchor || anchor.parentNode !== host) return;
      var b = document.getElementById("wz-wk");
      if (!b) {
        b = document.createElement("div"); b.id = "wz-wk";
        b.innerHTML = '<span class="wk-i">🔔</span><span class="wk-t"><b>Ton week-end, chaque jeudi</b><small>Le meilleur du week-end, à 18h.</small></span>' +
          '<button type="button" class="wk-go">Activer</button><button type="button" class="wk-no">Plus tard</button>';
        b.querySelector(".wk-go").addEventListener("click", activate);
        b.querySelector(".wk-no").addEventListener("click", function () { lsSet(KEY, String(Date.now() + 30 * 86400000)); remove(); });
      }
      if (b.previousElementSibling !== anchor || b.parentNode !== host) host.insertBefore(b, anchor.nextSibling);
    } catch (e) {}
  }
  function start() { paint(); setInterval(paint, 2000); }
  if (document.readyState === "loading") __pushPret(function () { setTimeout(start, 2000); });
  else setTimeout(start, 2000);
})();
