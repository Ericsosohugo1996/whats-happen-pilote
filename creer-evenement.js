// creer-evenement.js — carte « Invite tes amis » sur l'accueil, sous « Surprends-moi » et « Cafés & tables sympas ».
// Un seul appui : connecté, le formulaire de création s'ouvre ; sinon la connexion, puis le formulaire (soirees.js).
// Juste dessous, pour qui a déjà des événements : « 📅 Mes événements (N) › », qui ouvre directement la liste.
// POUR TOUT ANNULER : retirer la ligne <script defer src="creer-evenement.js"> dans index.html.
(function () {
  "use strict";
  if (window.__wzCreerEvt) return;
  window.__wzCreerEvt = true;

  var CSS =
    "html body.wz-v2:not(.wz-nocity) #view-discover > #wz-ce{order:2}" +
    "#wz-ce{display:block;margin:0 16px 12px;width:calc(100% - 32px);box-sizing:border-box;font-family:system-ui,-apple-system,'Segoe UI',sans-serif}" +
    "#wz-ce .ce-card{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;padding:12px 14px;border:1.5px solid #E8604C;border-radius:14px;background:#FCEAE7;color:#1F2433;text-align:left;font-family:inherit;cursor:pointer}" +
    "#wz-ce .ce-i{font-size:22px;line-height:1}#wz-ce .ce-t{flex:1;min-width:0}#wz-ce b{display:block;font-size:15px}" +
    "#wz-ce small{display:block;font-size:12.5px;color:#6B4A43;margin-top:1px;line-height:1.3}" +
    "#wz-ce .ce-go{flex:none;background:#E8604C;color:#fff;font-weight:800;font-size:14px;border-radius:999px;padding:8px 14px}" +
    "#wz-ce .ce-mine{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;margin-top:6px;padding:10px 14px;border:1px solid #EADFD3;border-radius:12px;background:#fff;color:#14213D;font-family:inherit;font-weight:700;font-size:14px;text-align:left;cursor:pointer}" +
    "#wz-ce .ce-mine span:last-child{margin-left:auto;color:#C9482A;font-weight:800}" +
    "#wz-ce .ce-mine[hidden]{display:none}" +
    "body.wz-nocity #wz-ce{display:none !important}";

  function track(n, p) { try { if (typeof analytics !== "undefined" && analytics && analytics.logEvent) analytics.logEvent(n, p || {}); } catch (e) {} }
  function connected() { try { var u = auth.currentUser; return !!(u && !u.isAnonymous); } catch (e) { return false; } }

  function go() {
    track("clic_creer_evenement_accueil", { connecte: connected() ? 1 : 0 });
    if (window.__wzSoireeStartCreate) return window.__wzSoireeStartCreate();
    var m = document.getElementById("account-modal"); if (m) m.classList.remove("hidden");
  }
  function openMine() { if (window.__wzOpenSoirees) window.__wzOpenSoirees(); }

  // « Mes événements (N) » : seulement avec un compte et au moins un événement.
  var counting = false;
  function refreshMine(btn) {
    if (counting || !window.__wzSoireesCount) return;
    counting = true;
    window.__wzSoireesCount().then(function (n) {
      if (n) btn.querySelector(".cm-n").textContent = "Mes événements (" + n + ")";
      btn.hidden = !n;
    }).catch(function () { btn.hidden = true; }).then(function () { counting = false; });
  }

  function paint() {
    try {
      var sc = document.getElementById("sc-surprise"), host = sc && sc.parentNode;
      if (!sc || !host || host.id !== "view-discover") return;
      if (!document.getElementById("wz-ce-css")) { var st = document.createElement("style"); st.id = "wz-ce-css"; st.textContent = CSS; document.head.appendChild(st); }
      var c = document.getElementById("wz-ce");
      if (!c) {
        c = document.createElement("div"); c.id = "wz-ce";
        c.innerHTML = '<button type="button" class="ce-card"><span class="ce-i">🎉</span><span class="ce-t"><b>Invite tes amis</b><small>Une soirée ou une sortie privée, sur invitation.</small></span><span class="ce-go">Créer</span></button>' +
          '<button type="button" class="ce-mine" hidden><span>📅</span><span class="cm-n">Mes événements</span><span>›</span></button>';
        c.querySelector(".ce-card").addEventListener("click", go);
        c.querySelector(".ce-mine").addEventListener("click", openMine);
      }
      // juste après « Cafés & tables sympas » (#wz-ba) s'il existe, sinon après « Surprends-moi »
      var ba = document.getElementById("wz-ba");
      var prev = ba && ba.parentNode === host ? ba : sc;
      // le bloc du jeudi (#wz-wk) veut la même place : on le laisse devant, sinon les deux se déplaçaient sans fin (2 janv. 2027)
      var av = c.previousElementSibling; if (av && av.id === "wz-wk") av = av.previousElementSibling;
      if (c.parentNode !== host || av !== prev) host.insertBefore(c, prev.nextSibling);
      refreshMine(c.querySelector(".ce-mine"));
    } catch (e) {}
  }
  function start() { paint(); setInterval(paint, 2000); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 1700); });
  else setTimeout(start, 1700);
})();
