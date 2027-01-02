// Whazup — bouton « retour » du téléphone / du navigateur.
// Quand une fiche, une fenêtre ou la recherche s'ouvre, on ajoute une étape à l'historique ;
// le bouton « retour » la ferme au lieu de quitter le site. Ne change rien d'autre.
// Pour tout annuler : retirer la ligne <script src="nav-back.js"> dans index.html.
(function () {
  "use strict";
  if (!window.history || !history.pushState) return;

  var VIEWS = ["detail", "publish", "confirm", "favorites", "photos"];
  var MODALS = ["itinerary-modal", "account-modal", "moderation-modal", "newsletter-modal", "landmark-modal", "photo-lightbox"];
  var OVERLAYS = ["souvenirs-screen", "passport-screen", "friends-screen", "souvenir-dossier", "carnet-choix", "recap-overlay", "souvenirs-map-overlay", "explore-overlay", "explore-city-picker-overlay", "newfinds-overlay", "quest-overlay", "landing-mode-overlay", "layover-overlay"];
  // pages plein écran fermées par leur propre bouton (« ← Retour » ou « ✕ ») : bars, Noël, Nouvel An, Halloween, photo souvenir. Le retour quittait le site.
  var PANNEAUX = ["wz-bars", "wz-nl-ov", "wz-ny-ov", "wz-hw-ov", "souvenir-modal", "souvenir-detail-modal", "souvenir-nom", "wz-so"];   // « wz-so » : « Invite tes amis » et l'invitation reçue (soirees.js)
  var open = [];          // clés des couches ouvertes, dans l'ordre d'ouverture
  var bad = {};           // couches qu'on n'arrive pas à fermer : on ne les suit pas
  var pushed = 0;         // étapes ajoutées à l'historique
  var ignore = 0;         // retours déclenchés par nous (fermeture au clic)
  var watched = new WeakSet();
  // fiche ouverte depuis une liste des pages « sorties/ » (visiteur venu de Google) : le retour ramène à cette liste, pas à l'accueil.
  // Seulement pour la première fiche : dès qu'elle est quittée autrement, le retour redevient celui de l'application.
  // « /sorties/e/… » (lien partagé) laisse la place à la fiche sans rester dans l'historique : la page d'avant peut être une liste, mais aussi la messagerie
  // ou un autre site, et « ← Retour » faisait quitter Whazup. Le navigateur dit si c'est bien une liste ; s'il ne le dit pas, on reste sur le site.
  function listeAvant() {
    if (document.referrer.indexOf(location.origin + "/sorties/e/") !== 0) return true;
    try { var h = window.navigation, avant = h.entries()[h.currentEntry.index - 1]; return !!avant && avant.url.indexOf(location.origin + "/sorties/") === 0; } catch (e) { return false; }
  }
  var depuisListe = (function () {
    try {
      var n = performance.getEntriesByType("navigation")[0];
      return /[?&]ev=/.test(location.search) && document.referrer.indexOf(location.origin + "/sorties/") === 0 && history.length > 1 && !!n && n.type === "navigate" && listeAvant();
    } catch (e) { return false; }
  })(), ficheVue = false;
  function seuleFiche() { var c = current(); return c.length === 1 && c[0] === "view:detail"; }
  document.addEventListener("click", function (e) {
    if (!depuisListe || !e.target.closest || !e.target.closest("#btn-back-detail") || !seuleFiche()) return;
    e.preventDefault(); e.stopImmediatePropagation(); depuisListe = false;
    history.go(-pushed - 1);
  }, true);
  var raf = 0;

  function shown(el) {
    if (!el || !el.isConnected) return false;
    if (el.classList && el.classList.contains("hidden")) return false;
    var cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    return el.getClientRects().length > 0;
  }
  function genericKey(el, i) { return "dlg:" + (el.id || ("n" + i)); }

  function current() {
    var now = [];
    VIEWS.forEach(function (v) { var el = document.getElementById("view-" + v); if (el && !el.classList.contains("hidden")) now.push("view:" + v); });
    for (var f = 1, nf = window.__nvFiche ? window.__nvFiche.combien() : 0; f <= nf; f++) now.push("fiche:" + f);   // fiches ouvertes l'une après l'autre (nouveau/fiche.js)
    MODALS.forEach(function (id) { var el = document.getElementById(id); if (el && shown(el)) now.push(id); });
    OVERLAYS.forEach(function (id) { var el = document.getElementById(id); if (el && el.isConnected) now.push(id); });
    PANNEAUX.forEach(function (id) { var el = document.getElementById(id); if (el) { watch(el); if (shown(el) || (window.__nvFiche && window.__nvFiche.dessous && window.__nvFiche.dessous() === el)) now.push(id); } });   // une liste gardée sous la fiche compte encore
    if (document.getElementById("wz-sheet")) now.push("wz-sheet");
    if (document.getElementById("wz-sur")) now.push("wz-sur");   // « Surprends-moi » (nouveau/surprise.js) : le retour quittait le site
    [].slice.call(document.querySelectorAll('[role="dialog"]')).forEach(function (el, i) {
      if (el.id === "wz-tip") return;   // petite bulle qui part toute seule (carnet-promo.js) : elle ne doit pas prendre un « retour »
      if (el.id === "wz-sheet" || MODALS.indexOf(el.id) >= 0 || PANNEAUX.indexOf(el.id) >= 0) return;
      watch(el);
      if (shown(el)) now.push(genericKey(el, i));
    });
    for (var g = 1, ng = window.__wzIdee ? window.__wzIdee.combien() : 0; g <= ng; g++) now.push("idee:" + g);   // étapes de « Une idée ? » (idea.js)
    for (var w = 1, nw = window.__wzpEtapes ? window.__wzpEtapes.combien() : 0; w <= nw; w++) now.push("wzp:" + w);   // questions du formulaire des Whazupeurs (whazupeurs.js)
    return now.filter(function (k) { return !bad[k]; });
  }

  function watch(el) {
    if (watched.has(el)) return;
    watched.add(el);
    try { new MutationObserver(schedule).observe(el, { attributes: true, attributeFilter: ["class", "style", "hidden", "aria-hidden"] }); } catch (e) {}
  }

  function sync() {
    raf = 0;
    var now = current();
    // ordre d'ouverture : on garde les anciennes dans leur ordre, on ajoute les nouvelles à la fin
    open = open.filter(function (k) { return now.indexOf(k) >= 0; });
    now.forEach(function (k) { if (open.indexOf(k) < 0) open.push(k); });
    if (open.indexOf("view:detail") >= 0) ficheVue = true; else if (ficheVue) depuisListe = false;
    var d = open.length;
    // écran des bars ouvert par son lien direct : l'étape d'avant perd « #bars », sinon « Retour » retombe dessus et l'écran se rouvre aussitôt
    var ici = location.href;
    if (!pushed && d && /^#(bars|inscrire-bar|inscrire-lieu)$/.test(location.hash)) { try { history.replaceState(history.state, "", location.pathname + location.search); } catch (e) {} }
    if (!pushed && d && /[?&](ami|souvenir)=/.test(location.search)) { try { history.replaceState(history.state, "", location.pathname); } catch (e) {} }   // invitation, souvenir partagé : même chose
    while (pushed < d) { pushed++; try { history.pushState({ wz: pushed }, "", ici); } catch (e) { pushed--; break; } }
    if (d === 0) rescue();
    if (pushed > d) { var diff = pushed - d; pushed = d; ignore += 1; try { history.go(-diff); } catch (e) { ignore = 0; } }
  }
  // filet de sécurité : si, après une fermeture, aucun écran n'est visible (page blanche), on réaffiche l'accueil
  function rescue() {
    try {
      var any = ["discover"].concat(VIEWS).some(function (v) { var el = document.getElementById("view-" + v); return el && !el.classList.contains("hidden"); });
      if (!any && typeof showView === "function") { showView("discover"); try { renderDiscover(); } catch (e) {} }
    } catch (e) {}
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(sync); }
  window.__wzNavSync = schedule;

  function closeBtn(root) {
    var list = [].slice.call(root.querySelectorAll("button,a,[role=button]"));
    var pick = null;
    list.forEach(function (b) {
      if (pick) return;
      var t = (b.textContent || "").trim(), a = (b.getAttribute("aria-label") || ""), c = (b.className && b.className.baseVal === undefined ? b.className : "") + " " + (b.id || "");
      if (/^(✕|×|x|✖)$/i.test(t) || /fermer|close|retour|back/i.test(a) || /(^|[\s-_])(close|back|sh-x|retour)([\s-_]|$)/i.test(c) || /^(←\s*)?(retour|fermer)/i.test(t)) pick = b;
    });
    return pick;
  }

  function closeLayer(key) {
    try {
      if (key.indexOf("fiche:") === 0) return !!(window.__nvFiche && window.__nvFiche.retour());
      if (key.indexOf("wzp:") === 0) return !!(window.__wzpEtapes && window.__wzpEtapes.retour());
      if (key.indexOf("idee:") === 0) return !!(window.__wzIdee && window.__wzIdee.retour());
      if (key === "view:detail" && window.__nvFiche) window.__nvFiche.retour();   // la liste retrouve sa place
      if (key.indexOf("view:") === 0) { if (typeof showView === "function") { showView("discover"); return true; } return false; }
      if (key === "wz-sheet") { var x = document.querySelector("#wz-sheet .sh-x"); if (x) { x.click(); return true; } return false; }
      if (key === "wz-sur") { var su = document.getElementById("wz-sur"), sx = su && su.shadowRoot && su.shadowRoot.getElementById("x"); if (sx) { sx.click(); return true; } return false; }
      if (OVERLAYS.indexOf(key) >= 0) { var ov = document.getElementById(key); if (ov) { ov.remove(); return true; } return false; }
      var el = null;
      if (MODALS.indexOf(key) >= 0 || PANNEAUX.indexOf(key) >= 0) el = document.getElementById(key);
      else if (key.indexOf("dlg:") === 0) { var id = key.slice(4); el = document.getElementById(id) || [].slice.call(document.querySelectorAll('[role="dialog"]'))[+id.slice(1)]; }
      if (!el) return false;
      var b = closeBtn(el);
      if (b) { b.click(); return true; }
    } catch (e) {}
    return false;
  }

  window.addEventListener("popstate", function (e) {
    if (ignore > 0) { ignore--; return; }
    var idx = (e.state && e.state.wz) || 0;
    if (idx >= pushed) { pushed = idx; schedule(); return; }  // « avancer » : on resynchronise
    pushed = idx;
    // on ferme la couche du dessus
    var top = open[open.length - 1];
    if (!top) return;
    if (depuisListe && idx === 0 && top === "view:detail") { depuisListe = false; history.back(); return; }
    var so = document.getElementById("wz-so"), avant = so && so.innerHTML;
    var ok = closeLayer(top);
    setTimeout(function () {
      var still = current();
      if (still.indexOf(top) >= 0 && !(top === "wz-so" && document.getElementById("wz-so") && document.getElementById("wz-so").innerHTML !== avant)) { bad[top] = 1; }   // impossible à fermer : on ne la suit plus
      rescue();
      schedule();
    }, 150);
    if (!ok) { bad[top] = 1; schedule(); }
  });

  // à l'ouverture, on part toujours du haut de la page (le navigateur ne doit pas restaurer l'ancienne position)
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) {}
  // mais plus rien dès que la personne a touché l'écran : la page lui échappait et remontait toute seule, jusqu'à 2 s après l'ouverture (vidéo d'Eric, 28/12, 11 h 39)
  ["touchstart", "pointerdown", "wheel", "keydown"].forEach(function (g) { window.addEventListener(g, function () { window.__wzDernierGeste = Date.now(); }, { capture: true, passive: true }); });
  function toTop() { try { if (!window.__wzDernierGeste && !location.hash) window.scrollTo(0, 0); } catch (e) {} }
  toTop();

  function start() {
    toTop(); setTimeout(toTop, 600); setTimeout(toTop, 1600);
    try { history.replaceState({ wz: 0 }, "", location.href); } catch (e) {}
    MODALS.concat(VIEWS.map(function (v) { return "view-" + v; })).forEach(function (id) {
      var el = document.getElementById(id); if (el) watch(el);
    });
    try { new MutationObserver(schedule).observe(document.body, { childList: true }); } catch (e) {}
    sync();
  }
  if (document.readyState === "complete") setTimeout(start, 300);
  else window.addEventListener("load", function () { setTimeout(start, 300); });
})();
