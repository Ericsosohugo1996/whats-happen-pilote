// show-password.js — bouton « Afficher / Masquer » à côté de chaque champ mot de passe
// (création de compte, connexion, suppression de compte). Idée d'un testeur, 12 déc. 2026.
// Ne change que l'affichage (type="password" ↔ type="text") : rien sur l'enregistrement,
// Firebase ou l'autocomplete. POUR ANNULER : retirer la ligne <script src="show-password.js"> dans index.html.
(function () {
  "use strict";
  if (window.__wzShowPassword) return; window.__wzShowPassword = true;

  var css = document.createElement("style");
  css.id = "wz-pw-css";
  css.textContent =
    ".wz-pw{position:relative;display:block}" +
    ".wz-pw>input{width:100%;box-sizing:border-box;padding-right:96px!important}" +
    ".wz-pw-btn{position:absolute;right:6px;top:50%;transform:translateY(-50%);display:flex;align-items:center;gap:4px;" +
    "border:0;background:none;color:#5B6B7A;font:600 12.5px/1 inherit;font-family:inherit;text-transform:none;letter-spacing:0;" +
    "padding:8px 8px;border-radius:999px;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
    ".wz-pw-btn:hover{background:rgba(20,33,61,.06)}" +
    ".wz-pw-btn:focus-visible{outline:2px solid #14213D;outline-offset:1px}" +
    ".wz-pw-btn svg{width:18px;height:18px;flex:none}" +
    // La flèche ↑ (warm-theme.js) passait par-dessus le bouton dans la fenêtre « compte » : masquée tant qu'elle est ouverte.
    "body:has(#account-modal:not(.hidden)) #wz-top{display:none!important}";
  document.head.appendChild(css);

  var EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-7 0-11-7-11-7a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

  function paint(btn, shown) {
    btn.innerHTML = (shown ? EYE_OFF : EYE) + "<span>" + (shown ? "Masquer" : "Afficher") + "</span>";
    btn.setAttribute("aria-label", shown ? "Masquer le mot de passe" : "Afficher le mot de passe");
    btn.setAttribute("aria-pressed", shown ? "true" : "false");
  }

  function envelopper(input) {
    if (!input || input.dataset.wzPw || !input.parentNode) return null;
    input.dataset.wzPw = "1";
    var wrap = document.createElement("span");
    wrap.className = "wz-pw";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    return { input: input, wrap: wrap };
  }

  function enhance(x) {
    var input = x.input, wrap = x.wrap;
    // La marge du champ passe sur l'enveloppe, pour que le bouton reste centré sur le champ.
    if (parseFloat(x.haut)) { wrap.style.marginTop = x.haut; input.style.marginTop = "0"; }
    if (parseFloat(x.bas)) { wrap.style.marginBottom = x.bas; input.style.marginBottom = "0"; }
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "wz-pw-btn";
    if (input.id) btn.setAttribute("aria-controls", input.id);
    paint(btn, false);
    wrap.appendChild(btn);
    // Au doigt ou à la souris, le curseur reste dans le champ (le clavier du téléphone ne se ferme pas) ;
    // au clavier, le bouton reste atteignable avec Tab et s'active avec Entrée ou Espace.
    btn.addEventListener("mousedown", function (e) { e.preventDefault(); });
    btn.addEventListener("click", function () {
      var shown = input.type === "password";
      input.type = shown ? "text" : "password";
      paint(btn, shown);
    });
    // Le champ de suppression de compte est caché/affiché par son propre code (style.display) :
    // le bouton suit, pour ne jamais apparaître seul.
    function follow() { wrap.style.display = input.style.display === "none" ? "none" : ""; }
    follow();
    try { new MutationObserver(follow).observe(input, { attributes: true, attributeFilter: ["style"] }); } catch (e) {}
  }

  function scan() {
    var list = document.querySelectorAll('input[type="password"]:not([data-wz-pw])');
    // les marges de tous les champs sont lues en une fois, avant d'écrire : la page n'est recalculée qu'une fois
    var l = Array.from(list).map(envelopper).filter(Boolean);
    l.forEach(function (x) { try { var cs = getComputedStyle(x.input); x.haut = cs.marginTop; x.bas = cs.marginBottom; } catch (e) {} });
    l.forEach(enhance);
  }

  function start() {
    scan();
    // Champs ajoutés plus tard (ex. panneau « Supprimer mon compte »).
    var queued = false;
    try {
      new MutationObserver(function () {
        if (queued) return; queued = true;
        setTimeout(function () { queued = false; scan(); }, 200);
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
