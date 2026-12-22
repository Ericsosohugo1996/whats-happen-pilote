// Prénom affiché en haut du carnet (« Le carnet d’Eric »), pris dans le compte.
// Sans vrai compte, rien : le carnet s’appelle « Mon carnet ».
(function () {
  "use strict";
  function who() {
    try {
      var u = firebase.auth().currentUser;
      if (!u || u.isAnonymous) return "";
      var n = u.displayName ? String(u.displayName).trim().split(/\s+/)[0] : "";
      if (!n) {
        var e = String(u.email || "").split("@")[0];
        n = (e.match(/^[A-Za-zÀ-ÿ]+/) || [""])[0];
        if (n.length > 9 && n.length === e.length) n = "";
      }
      return n ? n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : "";
    } catch (e) { return ""; }
  }
  // Le haut du carnet est dessiné par souvenirs.js ; ici, seulement le prénom.
  window.__wzCarnetNom = who;
})();
