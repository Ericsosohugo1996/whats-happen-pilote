// Ponts « appli iPhone » : connexion Google / Apple natives et notifications natives.
// Ne fait RIEN sur le site web ni sur Android : s'active seulement dans l'appli iPhone (Capacitor).
(function () {
  "use strict";
  var C = window.Capacitor;
  if (!C || typeof C.isNativePlatform !== "function" || !C.isNativePlatform() || C.getPlatform() !== "ios") return;

  var Auth = C.registerPlugin("FirebaseAuthentication");
  var Msg = C.registerPlugin("FirebaseMessaging");
  var N = (window.__wzNative = { on: true });

  function fb() { return window.firebase; }

  // ---- Connexion : identifiants natifs -> connexion Firebase du site ----
  function credentialFor(providerId) {
    if (providerId === "apple.com") {
      return Auth.signInWithApple({ skipNativeAuth: true }).then(function (r) {
        var c = r.credential || {};
        return fb().auth.OAuthProvider ? new (fb().auth.OAuthProvider)("apple.com").credential({ idToken: c.idToken, rawNonce: c.nonce }) : null;
      });
    }
    return Auth.signInWithGoogle({ skipNativeAuth: true }).then(function (r) {
      var c = r.credential || {};
      return fb().auth.GoogleAuthProvider.credential(c.idToken, c.accessToken);
    });
  }
  N.credential = credentialFor;

  function signIn(providerId) {
    var auth = fb().auth();
    return credentialFor(providerId).then(function (cred) {
      var cur = auth.currentUser;
      if (cur && cur.isAnonymous) {
        return cur.linkWithCredential(cred).catch(function (err) {
          if (err && err.code === "auth/credential-already-in-use") return auth.signInWithCredential(err.credential || cred);
          throw err;
        });
      }
      return auth.signInWithCredential(cred);
    });
  }

  function isCancel(e) {
    var m = String((e && (e.message || e.code)) || "").toLowerCase();
    return m.indexOf("cancel") !== -1 || m.indexOf("1001") !== -1 || m.indexOf("12501") !== -1;
  }

  function after() {
    var b = document.getElementById("account-modal");
    if (typeof closeAccountModalAndResume === "function") closeAccountModalAndResume();
    else if (b) b.classList.add("hidden");
  }

  function fail(e) {
    if (isCancel(e)) return;
    var el = document.getElementById("account-error");
    if (el) { el.style.display = "block"; el.style.color = "#c0392b"; el.textContent = "Connexion impossible pour le moment. Réessaie dans un instant."; }
    console.error("Connexion native :", e);
  }

  // Le bouton Google existant passe par la connexion native (Google bloque les fenêtres intégrées).
  document.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest && ev.target.closest("#btn-account-google, #btn-account-apple");
    if (!t) return;
    ev.stopImmediatePropagation();
    ev.preventDefault();
    signIn(t.id === "btn-account-apple" ? "apple.com" : "google.com").then(after, fail);
  }, true);

  // Bouton « Continuer avec Apple », placé juste sous celui de Google.
  function addApple() {
    var g = document.getElementById("btn-account-google");
    if (!g || document.getElementById("btn-account-apple")) return;
    var a = document.createElement("button");
    a.type = "button"; a.id = "btn-account-apple"; a.className = g.className;
    a.style.cssText = "display:flex;align-items:center;justify-content:center;gap:8px;margin-top:8px;background:#000;color:#fff;border-color:#000";
    a.textContent = "\uF8FF  Continuer avec Apple";
    g.parentNode.insertBefore(a, g.nextSibling);
  }
  setInterval(addApple, 1000);

  // ---- Notifications natives (jeton FCM, comme sur le site) ----
  var perm = "prompt";
  function refreshPerm() {
    return Msg.checkPermissions().then(function (r) { perm = r.receive; return perm; }).catch(function () { return perm; });
  }
  function pushCity() { return typeof window.__pushCityKey === "function" ? window.__pushCityKey() : null; }

  function saveToken() {
    return Msg.getToken().then(function (r) {
      var u = fb().auth().currentUser;
      if (!r || !r.token || !u) return;
      return fb().firestore().collection("users").doc(u.uid).set(
        { fcmToken: r.token, fcmTokenAt: Date.now(), fcmLang: (typeof currentLang !== "undefined" ? currentLang.value : "fr"), pushCity: pushCity(), pushPlatform: "ios" },
        { merge: true });
    }).catch(function (e) { console.error("Jeton notifications :", e); });
  }

  N.pushStatus = function () { return perm; };
  N.pushRequest = function () {
    return Msg.requestPermissions().then(function (r) { perm = r.receive; if (perm === "granted") return saveToken().then(function () { return perm; }); return perm; });
  };
  N.pushSave = saveToken;

  // Notification reçue appli ouverte : on l'affiche comme les notifications locales du site.
  try {
    Msg.addListener("notificationReceived", function (e) {
      var n = (e && e.notification) || {};
      if (typeof showLocalNotification === "function") showLocalNotification(n.title || "Whazup", n.body || "");
    });
  } catch (e) {}

  refreshPerm().then(function (p) { if (p === "granted") setTimeout(saveToken, 2500); });
})();
