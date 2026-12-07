// connexion-creation.js — la fenêtre de connexion adapte ses textes quand on vient de « Crée ton événement »
// ou de « Mes événements » (soirees.js l'ouvre avec le contexte « creation »).
// Depuis les favoris, les souvenirs ou le bouton 👤 : fenêtre strictement inchangée.
// Rien n'est supprimé de la page : des textes sont remplacés le temps de l'affichage, puis remis à l'identique.
// POUR TOUT ANNULER : retirer la ligne <script defer src="connexion-creation.js"> dans index.html.
(function () {
  "use strict";
  if (window.__wzConnexionCreation) return;
  window.__wzConnexionCreation = true;

  var TITLE = "Connecte-toi pour créer ton événement";
  var SUB = "Un compte gratuit te permet d'inviter tes amis et de suivre leurs réponses.";
  var CLS = "wz-ctx-create";

  var CSS =
    // « Continuer avec Google » (et Apple dans l'appli iPhone) en premier, puis « ou », puis l'e-mail
    "#account-modal." + CLS + " #account-logged-out:not(.hidden){display:flex;flex-direction:column}" +
    "#account-modal." + CLS + " #btn-account-google{order:-3}" +
    "#account-modal." + CLS + " #btn-account-apple{order:-2}" +
    "#account-modal." + CLS + " #wz-acc-or{order:-1}" +
    // texte générique, bloc « Vous gérez un bar… », liens annexes : masqués dans ce contexte seulement
    "#account-modal." + CLS + " #wz-acc-generic," +
    "#account-modal." + CLS + " #propose-place-block," +
    "#account-modal." + CLS + " #prefs-link," +
    "#account-modal." + CLS + " #wz-dc-open{display:none !important}" +
    "#wz-acc-free{display:none;text-align:center;font-size:12px;color:#6B7280;margin:4px 0 0}" +
    "#account-modal." + CLS + " #wz-acc-free{display:block}";

  var saved = null;

  function prepare(modal) {
    if (!document.getElementById("wz-acc-cc-css")) {
      var st = document.createElement("style"); st.id = "wz-acc-cc-css"; st.textContent = CSS; document.head.appendChild(st);
    }
    var out = modal.querySelector("#account-logged-out");
    if (!out) return;
    // repères posés une seule fois sur des éléments existants (pas de nouveau texte pour les autres contextes)
    if (!document.getElementById("wz-acc-generic")) {
      var ps = out.querySelectorAll(":scope > p");
      for (var i = 0; i < ps.length; i++) {
        // texte d'origine (« …voir les événements en détail… ») ou réécrit par idea.js (« …retrouver tes favoris… »)
        if (!ps[i].id && /^\s*Connecte-toi pour/.test(ps[i].textContent)) { ps[i].id = "wz-acc-generic"; break; }
      }
    }
    if (!document.getElementById("wz-acc-or")) {
      var g = out.querySelector("#btn-account-google"), sep = g && g.previousElementSibling;
      if (sep && sep.tagName === "DIV" && !sep.id && /\bou\b/.test(sep.textContent)) sep.id = "wz-acc-or";
    }
    if (!document.getElementById("wz-acc-free")) {
      var su = out.querySelector("#btn-account-signup");
      if (su) { var f = document.createElement("p"); f.id = "wz-acc-free"; f.textContent = "Gratuit, 30 secondes."; su.parentNode.insertBefore(f, su.nextSibling); }
    }
  }

  function apply(modal) {
    prepare(modal);
    var t = modal.querySelector(".account-hero-title"), s = modal.querySelector(".account-hero-sub"), b = modal.querySelector(".account-hero-badge");
    if (!saved) saved = { t: t ? t.textContent : null, s: s ? s.textContent : null, b: b ? b.textContent : null };
    if (t) t.textContent = TITLE;
    if (s) s.textContent = SUB;
    if (b) b.textContent = "🎉";
    modal.classList.add(CLS);
  }

  function restore(modal) {
    modal.classList.remove(CLS);
    if (!saved) return;
    var t = modal.querySelector(".account-hero-title"), s = modal.querySelector(".account-hero-sub"), b = modal.querySelector(".account-hero-badge");
    if (t && saved.t !== null) t.textContent = saved.t;
    if (s && saved.s !== null) s.textContent = saved.s;
    if (b && saved.b !== null) b.textContent = saved.b;
    saved = null;
  }

  document.addEventListener("wz-account-open", function (e) {
    var modal = document.getElementById("account-modal"); if (!modal) return;
    try {
      if (e.detail && e.detail.ctx === "creation") apply(modal); else restore(modal);
    } catch (er) { console.warn("Fenêtre de connexion :", er); }
  });

  // Fenêtre refermée (croix, fond, connexion réussie) : retour aux textes d'origine.
  function watch() {
    var modal = document.getElementById("account-modal");
    if (!modal) return setTimeout(watch, 500);
    try {
      new MutationObserver(function () {
        if (modal.classList.contains("hidden") && modal.classList.contains(CLS)) restore(modal);
      }).observe(modal, { attributes: true, attributeFilter: ["class"] });
    } catch (e) {}
  }
  watch();
})();
