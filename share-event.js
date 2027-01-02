// ---- partager un événement avec un ami ----
// Sortie d'un robot, dans les 31 jours : adresse de sa mini-page (partage-pages.js), qui donne à WhatsApp, Messenger…
// sa photo, son titre et sa date, puis ouvre la fiche. Les autres gardent l'ancienne adresse, comme les sorties loin de nos villes (pas de mini-page).
function eventShareUrl(ev) {
  try {
    if (!ev.isPlace && !ev.loin && ev.date && /^(oa|dt|tm|sg|pq|onoel|pfidee|nice|pbroc)-[\w.-]+$/.test(ev.id) && (new Date(ev.date) - Date.now()) / 864e5 < 30)
      return "https://whazup.fr/sorties/e/" + ev.id + (ev.city ? "?v=" + encodeURIComponent(ev.city) : "");
    return "https://whazup.fr/?ev=" + encodeURIComponent(ev.id) + (ev.city ? "&v=" + encodeURIComponent(ev.city) : "") + (/^\d{4}-\d{2}-\d{2}$/.test(ev.date || "") ? "&d=" + ev.date : "");
  } catch (e) { return "https://whazup.fr"; }
}

function buildShareText(ev) {
  const dateLabel = typeof formatDate === "function" ? formatDate(ev.date) : ev.date;
  let text = ev.title + "\n" + dateLabel;
  if (ev.time) text += " · " + ev.time;
  else if (window.wzHeureInconnue && window.wzHeureInconnue(ev)) text += " · " + window.WZ_HEURE_INCONNUE;
  if (ev.place) text += "\n" + ev.place;
  text += "\n\nVoir la sortie sur Whazup : " + eventShareUrl(ev);
  return text;
}

function showShareToast(message) {
  let toast = document.getElementById("share-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "share-toast";
    toast.style.cssText =
      "position:fixed; left:50%; bottom:90px; transform:translateX(-50%); background:#14213D; color:#fff; padding:10px 16px; border-radius:10px; font-size:13px; z-index:9999; box-shadow:0 8px 20px rgba(0,0,0,0.25); transition:opacity .3s;";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = "1";
  toast.style.display = "block";
  clearTimeout(window.__shareToastTimer);
  window.__shareToastTimer = setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => { toast.style.display = "none"; }, 300);
  }, 2500);
}

async function shareCurrentEvent() {
  const ev = allEvents().find((e) => e.id === state.currentEventId);
  if (!ev) return;
  const text = buildShareText(ev);
  if (navigator.share) {
    // le lien est dans le texte, pas à part : sur l'iPhone d'Eric, WhatsApp montre alors l'affiche (essai du 26/12/2026 à 21 h 23) ;
    // avec le lien donné à part (champ « url »), le message de 12 h 15 est arrivé sans affiche
    try {
      await navigator.share({ title: ev.title, text });
    } catch (e) {}
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    showShareToast("✓ Lien copié ! Colle-le dans ton message.");
  } catch (e) {
    showShareToast("Impossible de copier automatiquement.");
  }
}

function __ensureShareButton() {
  if (document.getElementById("btn-share")) return;
  const tiles = document.querySelector(".action-tiles");
  if (!tiles) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "action-tile";
  btn.id = "btn-share";
  btn.innerHTML = '<span class="tile-icon">📤</span><span class="tile-label">Partager</span>';
  btn.onclick = shareCurrentEvent;
  tiles.appendChild(btn);
}

document.addEventListener("DOMContentLoaded", __ensureShareButton);
document.addEventListener("click", (e) => {
  if (e.target.closest(".event-card, .surprise-card, #surprise-card, .itin-stop")) {
    setTimeout(__ensureShareButton, 50);
  }
}, true);


// ---- lien direct vers une sortie : https://whazup.fr/?ev=<id>&v=<ville> ouvre directement la fiche ----
(function () {
  "use strict";
  var q, evId, vKey;
  try { q = new URLSearchParams(location.search); evId = (q.get("ev") || "").trim(); vKey = (q.get("v") || "").trim(); } catch (e) { return; }
  if (!evId) return;
  var fermee = q.get("surprise") === "1";   // surprise envoyée par un ami : l'enveloppe d'abord
  // ses deux fichiers sont demandés tout de suite ; d'habitude ils attendent l'accueil. Les vrais <script> (plus-tard.js, home-v2.js) les retrouvent déjà arrivés
  if (fermee) ["min/nouveau/surprise.js", "min/idea.js"].forEach(function (f) { var l = document.createElement("link"); l.rel = "preload"; l.as = "script"; l.href = f; document.head.appendChild(l); });
  var hide = document.createElement("style");
  hide.id = "wz-evlink-hide";
  hide.textContent = "#wz-intro,#splash-screen,#brand-intro-screen,#choice-screen,#wz-ob,#arrival-overlay{display:none!important}";
  document.head.appendChild(hide);
  try { localStorage.setItem("wz_onboarded_v1", "1"); } catch (e) {}
  try {
    var ob = new MutationObserver(function () { var e = document.getElementById("wz-ob"); if (e) e.remove(); });
    ob.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(function () { ob.disconnect(); }, 12000);
  } catch (e) {}
  function unhide() { var h = document.getElementById("wz-evlink-hide"); if (h) h.remove(); }
  var tries = 0;
  function start() {
    tries++;
    var ok = false;
    try { ok = typeof state !== "undefined" && typeof CITIES !== "undefined" && typeof allEvents === "function" && typeof openDetail === "function"; } catch (e) {}
    if (!ok) { if (tries < 100) return setTimeout(start, 100); window.__wzLienAttendu = false; return unhide(); }
    try { if (vKey && CITIES[vKey]) { state.city = vKey; state.userPos = null; } } catch (e) {}
    try { __hasPickedCity = true; } catch (e) {}
    try { hideBrandIntroScreen(); } catch (e) {}
    ["wz-intro", "splash-screen", "wz-ob", "arrival-overlay"].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); });
    var cs = document.getElementById("choice-screen"); if (cs) cs.classList.add("hidden");
    window.__wzLienAttendu = true;   // data-loader.js ne redessine pas l'accueil pour rien pendant l'attente
    // ni lui ni les autres fichiers : l'accueil était calculé une à deux fois sous le voile avant la fiche, plus d'une seconde sur un téléphone lent. fire() le dessine ensuite
    if (typeof renderDiscover === "function" && !renderDiscover.__lien) { var dessine = renderDiscover; window.renderDiscover = function () { if (!window.__wzLienAttendu) return dessine.apply(this, arguments); }; window.renderDiscover.__lien = true; }
    // ville du lien inconnue, ou sortie qui tarde : le voile va se lever (12 s), l'accueil ne doit pas être vide dessous
    setTimeout(function () { if (!done) { window.__wzLienAttendu = false; try { renderDiscover(); } catch (e) {} } }, !vKey || !CITIES[vKey] ? 0 : Math.max(0, 11000 - performance.now()));
    try { if (window.__wzEnsureData) window.__wzEnsureData(); } catch (e) {}
    // petit mot si la sortie tarde (téléphone lent, grande ville) ; il part dès que la fiche s'ouvre
    // surprise envoyée par un ami : l'enveloppe (nouveau/surprise.js, idea.js) arrive après la page. Sur un réseau lent, la fiche s'ouvrait avant elle et dévoilait la surprise
    var t0 = Date.now();
    function enveloppe() { return !fermee || !!(window.__wzSurpriseApi && window.__wzEnveloppe) || Date.now() - t0 > 30000; }   // 30 s au plus, puis la fiche
    var done = false, mot = null, motT = setTimeout(function () { if (!done) poser(fermee ? "Ta surprise arrive…" : "On ouvre la sortie…"); }, 700);
    function poser(texte) {
      mot = document.createElement("div"); mot.id = "wz-evlink-mot"; mot.setAttribute("role", "status"); mot.textContent = texte;
      mot.style.cssText = "position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:99999;padding:13px 20px;border-radius:14px;background:#0B0D24;color:#fff;font:600 15px/1.3 Inter,system-ui,sans-serif;box-shadow:0 10px 30px -8px rgba(11,13,36,.6);width:max-content;max-width:88vw;text-align:center";
      document.body.appendChild(mot);
    }
    // sortie retirée : on le dit, au lieu de laisser la personne sur l'accueil sans explication
    function dire(texte) { finMot(); poser(texte); var m = mot; setTimeout(function () { m.remove(); }, 6000); }
    function finMot() { clearTimeout(motT); if (mot) { mot.remove(); mot = null; } }
    // cherche la sortie (ou son ancien identifiant), seulement quand de nouvelles données sont arrivées : relire toute la liste coûte cher
    var vu = -1, oui = false, court = evId.replace(/^(pq-.+)-\d{4}-\d{2}-\d{2}$/, "$1");
    function recue() {
      return Object.keys(state).some(function (k) { return Array.isArray(state[k]) && state[k].some(function (e) { return e && (e.id === evId || e.id === court || (Array.isArray(e.anciensIds) && e.anciensIds.indexOf(evId) >= 0)); }); });
    }
    function la() {
      try {
        var n = 0; Object.keys(state).forEach(function (k) { if (Array.isArray(state[k])) n += state[k].length; });
        if (n === vu) return oui;
        var premier = vu < 0; vu = n;
        if (premier || recue()) oui = allEvents().some(function (e) { return e.id === evId; }) || !!(window.__wzFindEvent && window.__wzFindEvent(evId));
        return oui;
      } catch (e) { return false; }
    }
    // la personne est déjà partie ailleurs (autre ville, autre écran) : on ne la dérange pas
    function ailleurs() { try { return (vKey && CITIES[vKey] && state.city !== vKey) || document.getElementById("view-discover").classList.contains("hidden"); } catch (e) { return false; } }
    function fire() {
      if (done) return; done = true; finMot();
      setTimeout(function () { window.__wzLienVu = 1; }, 0);   // index.html peut lever le voile : la fiche est dessous, pas l'accueil
      var ouverte = false;
      try { if (la() && !ailleurs()) { openDetail(evId); ouverte = true; } } catch (e) {}
      if (!ouverte && !ailleurs()) dire(navigator.onLine === false ? "Pas de réseau : la sortie n'a pas pu s'ouvrir." : window.__wzComplet && window.__wzComplet[vKey] ? "Cette sortie n'est plus dans notre liste. Voici les autres." : "La sortie n'a pas pu s'ouvrir. Réessaie dans un instant.");
      unhide();
      // l'accueil se dessine derrière la fiche, une fois celle-ci vraiment à l'écran : dessiné pendant que le voile s'en va, il le retenait près d'une seconde sur un téléphone lent
      var derriere = function () { if (!window.__wzLienAttendu) return; window.__wzLienAttendu = false; try { if (typeof renderDiscover === "function") renderDiscover(); } catch (e) {} };
      if (!ouverte) setTimeout(derriere, 0);
      else {
        document.addEventListener("pointerdown", function () { setTimeout(derriere, 0); }, { once: true, capture: true, passive: true });   // retour touché tout de suite : l'accueil est prêt dessous
        var n = 0; (function voir() { if (!document.documentElement.classList.contains("wz-boot") || ++n > 30) setTimeout(derriere, 600); else setTimeout(voir, 100); })();
      }
    }
    (function () {   // on regarde tout de suite, sans attendre les bars et les lieux
      var n = 0;
      (function wait() {
        var fini = !/^(community|bar)/.test(evId) && window.__wzComplet && window.__wzComplet[vKey];   // tout est chargé et la sortie n'y est pas : elle a été retirée
        if (la() && enveloppe() || ailleurs() || (fini && n > 3) || n++ > (/^(community|bar)/.test(evId) ? 48 : 160)) fire(); else setTimeout(wait, 250);   // 40 s au plus : le reste des sorties d'une grande ville peut tarder
      })();
    })();
    setTimeout(fire, 45000);
  }
  // dès que les scripts de la page ont tourné. Avant, on attendait aussi toutes les images de l'accueil, qui passait 2,5 s avant la fiche (téléphone lent, 02/01/2027)
  var nav = window.performance && performance.timing;
  if (document.readyState === "complete" || (nav && nav.domContentLoadedEventEnd > 0)) setTimeout(start, 50);
  else document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 50); });
})();
