// creer-evenement.js — carte « Crée ton événement » sur l'accueil, sous « Surprends-moi » et « Cafés & tables sympas ».
// Un seul appui : connecté, le formulaire de création s'ouvre ; sinon la connexion, puis le formulaire (soirees.js).
// POUR TOUT ANNULER : retirer la ligne <script defer src="creer-evenement.js"> dans index.html.
(function () {
  "use strict";
  if (window.__wzCreerEvt) return;
  window.__wzCreerEvt = true;

  var CSS =
    "html body.wz-v2:not(.wz-nocity) #view-discover > #wz-ce{order:2}" +
    "#wz-ce{display:flex;align-items:center;gap:12px;margin:0 16px 12px;width:calc(100% - 32px);box-sizing:border-box;padding:12px 14px;border:1.5px solid #E8604C;border-radius:14px;background:#FCEAE7;color:#1F2433;text-align:left;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;cursor:pointer}" +
    "#wz-ce .ce-i{font-size:22px;line-height:1}#wz-ce .ce-t{flex:1;min-width:0}#wz-ce b{display:block;font-size:15px}" +
    "#wz-ce small{display:block;font-size:12.5px;color:#6B4A43;margin-top:1px;line-height:1.3}" +
    "#wz-ce .ce-go{flex:none;background:#E8604C;color:#fff;font-weight:800;font-size:14px;border-radius:999px;padding:8px 14px}" +
    "body.wz-nocity #wz-ce{display:none !important}";

  function track(n, p) { try { if (typeof analytics !== "undefined" && analytics && analytics.logEvent) analytics.logEvent(n, p || {}); } catch (e) {} }
  function connected() { try { var u = auth.currentUser; return !!(u && !u.isAnonymous); } catch (e) { return false; } }

  function go() {
    track("clic_creer_evenement_accueil", { connecte: connected() ? 1 : 0 });
    if (window.__wzSoireeStartCreate) return window.__wzSoireeStartCreate();
    var m = document.getElementById("account-modal"); if (m) m.classList.remove("hidden");
  }

  function paint() {
    try {
      var sc = document.getElementById("sc-surprise"), host = sc && sc.parentNode;
      if (!sc || !host || host.id !== "view-discover") return;
      if (!document.getElementById("wz-ce-css")) { var st = document.createElement("style"); st.id = "wz-ce-css"; st.textContent = CSS; document.head.appendChild(st); }
      var c = document.getElementById("wz-ce");
      if (!c) {
        c = document.createElement("button"); c.type = "button"; c.id = "wz-ce";
        c.innerHTML = '<span class="ce-i">🎉</span><span class="ce-t"><b>Crée ton événement</b><small>Soirée, sortie, rendez-vous : invite tes amis en 1 minute.</small></span><span class="ce-go">Créer</span>';
        c.addEventListener("click", go);
      }
      // juste après « Cafés & tables sympas » (#wz-ba) s'il existe, sinon après « Surprends-moi »
      var ba = document.getElementById("wz-ba");
      var prev = ba && ba.parentNode === host ? ba : sc;
      if (c.parentNode !== host || c.previousElementSibling !== prev) host.insertBefore(c, prev.nextSibling);
    } catch (e) {}
  }
  function start() { paint(); setInterval(paint, 2000); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 1700); });
  else setTimeout(start, 1700);
})();
