// Whazup — la fiche d'une sortie.
// - « Retour » (bouton ou téléphone) ramène à l'endroit exact où on était dans la liste, plus tout en haut de la page ;
// - la date se lit d'un coup d'œil : « Ce soir · mardi 22 décembre », « à 20 h · dans 3 h » ;
// - le nom du lieu d'abord, l'adresse en dessous ; toucher le lieu montre le trajet (même écran que « J'y vais ») ;
// - en bas, « Aussi ce soir, tout près » : d'autres sorties du même jour. « Retour » revient alors à la fiche d'avant.
// Rien n'est enregistré ni mesuré en plus. À placer APRÈS nouveau.js. POUR ANNULER : retirer la ligne <script src="nouveau/fiche.js"> dans index.html.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var vd = $("#view-detail"), vl = $("#view-discover"), back = $("#btn-back-detail");
  if (!vd || !vl || !back || typeof openDetail !== "function" || typeof showView !== "function") return;
  var vf = $("#view-favorites"), place = null, revenir = false, pile = [], favoris = null, dessous = null;   // favoris : fiche ouverte depuis « Mes favoris » ; dessous : liste plein écran gardée sous la fiche
  var visible = function (v) { return !v.classList.contains("hidden"); };

  // ---------- retrouver sa place ----------
  var baseVue = showView;
  showView = function (nom) {   // eslint-disable-line no-global-assign
    var enArriere = nom === "discover" && revenir, p = enArriere ? place : null; revenir = false;
    var r = baseVue.apply(this, arguments);
    if (nom !== "detail") { place = null; pile = []; favoris = null; }
    if (p) remettre(p);
    if (nom !== "detail" && dessous) quitter(enArriere);
    return r;
  };
  function remettre(p) {
    window.scrollTo(0, p.y);
    // la hauteur de la page a pu bouger : on se recale sur la carte touchée
    var n = 0; (function caler() {
      var c = p.id && document.querySelector('#event-list .event-card[data-id="' + CSS.escape(p.id) + '"]');
      if (c && p.haut != null && visible(vl)) { var d = c.getBoundingClientRect().top - p.haut; if (Math.abs(d) > 2) window.scrollBy(0, d); }
      if (++n < 3) requestAnimationFrame(caler);
    })();
  }
  // fiche ouverte depuis une liste plein écran (Nouvel An, Noël, Halloween, Nouveautés) : la liste reste dessous, avec son filtre et sa position
  function depuisPanneau(ov, id) {
    var page = document.documentElement.style;
    dessous = { ov: ov, y: ov.scrollTop, forme: ov.style.display, page: page.overflow };
    ov.style.display = "none"; page.overflow = "";
    openDetail(id);
    if (!visible(vd)) quitter(true);   // sortie introuvable : on reste dans la liste
  }
  function quitter(revoir) {
    var d = dessous; dessous = null;
    if (!revoir) { d.ov.remove(); return; }
    d.ov.style.display = d.forme; d.ov.scrollTop = d.y; document.documentElement.style.overflow = d.page;
  }
  // appelé juste avant de fermer la fiche ; renvoie true si on est revenu à une fiche précédente
  function retour() {
    var f = pile.pop();
    if (!f && favoris) { var y = favoris.y; showView("favorites"); window.scrollTo(0, y); sync(); return true; }
    if (!f) { revenir = true; setTimeout(function () { revenir = false; }, 0); return false; }
    deSuite = true; try { openDetail(f.id); } finally { deSuite = false; }   // on revient au bandeau du bas : il doit déjà être là
    window.scrollTo(0, f.y); sync(); return true;
  }
  function sync() { if (window.__wzNavSync) window.__wzNavSync(); }
  window.__nvFiche = { retour: retour, depuisPanneau: depuisPanneau, dessous: function () { return dessous && dessous.ov; }, combien: function () { return visible(vd) ? pile.length + (favoris ? 1 : 0) : 0; } };   // pour nav-back.js (bouton retour du téléphone)
  back.addEventListener("click", function (e) { if (retour()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  // ---------- date et lieu ----------
  var heure = function (t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return !m || t === "00:00" ? null : { m: +m[1] * 60 + +m[2], t: +m[1] + " h" + (m[2] === "00" ? "" : " " + m[2]) }; };
  // « réservation avant le 10 décembre », et on est le 26 : on le dit, avec le conseil d'appeler
  function limite(ev) {
    var l = window.WzMarches && WzMarches.limiteResa && window.__wzIsoDay ? WzMarches.limiteResa(ev, window.__wzIsoDay(0)) : "", b = $("#detail-time");
    if (l && b) b.textContent += (b.textContent ? ". " : "") + l + " : appelle l’organisateur avant d’y aller";
  }
  function quand(ev) {
    var D = window.__wzIsoDay, h = heure(ev.time), a = $("#detail-date"), b = $("#detail-time");
    var inc = ev.date && window.WzMarches && WzMarches.joursInconnus ? WzMarches.joursInconnus(ev) : "";
    if (inc && recurrenceLabel(ev)) { b.textContent = inc + (h ? ". Horaire annoncé : " + h.t : ""); return; }   // pas de « prochaine ouverture : aujourd'hui » sans preuve
    if (ev.isPlace || !ev.date || recurrenceLabel(ev)) return;
    var mot = ev.date === D(0) ? (h && h.m >= 1020 ? "Ce soir" : "Aujourd’hui") : ev.date === D(1) ? (h && h.m >= 1020 ? "Demain soir" : "Demain") : "";
    // l'année est écrite quand la sortie est loin, comme sur les cartes (« dimanche 9 janvier 2028 »)
    var jd = new Date(ev.date + "T12:00:00"), jo = { weekday: "long", day: "numeric", month: "long" };
    if (Math.abs(jd - Date.now()) > 150 * 86400000) jo.year = "numeric";
    var j = jd.toLocaleDateString("fr-FR", jo);
    a.textContent = mot ? mot + " · " + j : j.charAt(0).toUpperCase() + j.slice(1);
    if (!h) { b.textContent = window.wzHeureInconnue && window.wzHeureInconnue(ev) ? window.WZ_HEURE_INCONNUE : ""; return; }
    var dans = "";
    if (ev.date === D(0)) { var n = new Date(), r = h.m - n.getHours() * 60 - n.getMinutes(); dans = r > 0 && r <= 360 ? " · dans " + (r < 60 ? r + " min" : Math.floor(r / 60) + " h" + (r % 60 >= 15 ? " " + ("0" + (r % 60 - r % 15)).slice(-2) : "")) : ""; }
    b.textContent = "à " + h.t + dans;
  }
  var ligne = $("#view-detail .info-row-place"), adr = document.createElement("div"), aller = document.createElement("div");
  adr.className = "info-sub"; adr.id = "nv-adr"; aller.className = "info-sub"; aller.id = "nv-aller"; aller.textContent = "Voir le trajet ›";
  if (ligne) {
    var pl = $("#detail-place"); pl.parentNode.insertBefore(adr, pl.nextSibling); pl.parentNode.appendChild(aller);
    ligne.setAttribute("role", "button"); ligne.tabIndex = 0;
    var go = function () { var b = document.getElementById("btn-itinerary"); if (b) b.click(); };
    ligne.addEventListener("click", go); ligne.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  }
  function ou(ev) {
    var t = String(ev.place || "").replace(/\s+/g, " ").trim(), i = t.indexOf(","), nom = i > 0 ? t.slice(0, i).trim() : t, reste = i > 0 ? t.slice(i + 1).trim() : "";
    if (/^\d/.test(nom) || nom.length < 3 || !reste) { nom = t; reste = ""; }
    if (reste.toLowerCase() === nom.toLowerCase()) reste = "";
    reste = reste.replace(/(\b\d{5}),\s*/, "$1 ").replace(/^(\d+(?: ?(?:bis|ter))?),\s*/i, "$1 ");
    $("#detail-place").textContent = nom; adr.textContent = reste; adr.hidden = !reste;
    ligne.setAttribute("aria-label", "Voir le trajet vers " + nom);
  }

  // ---------- seulement les boutons utiles ----------
  // « J'y étais » et « Souvenir » : à partir du début de la sortie ; « Je suis intéressé(e) » et « Proposer » : tant qu'elle n'est pas finie.
  // Un choix déjà fait reste toujours visible (ecrans.css). Les lieux et les bars ne changent pas.
  function moment(ev) {
    if (ev.isPlace || ev.isBar || !/^\d{4}-\d{2}-\d{2}$/.test(ev.date || "")) return "";
    var auj = window.__wzIsoDay(0), debut = ev.dateDebut && ev.dateDebut < ev.date ? ev.dateDebut : ev.date, fin = ev.dateFin || ev.dateEnd || ev.date, h = heure(ev.time);
    if (fin < auj) return "finie";
    if (debut > auj) return "avenir";
    var n = new Date(new Date().toLocaleString("en-US", { timeZone: window.__wzFuseau || "Europe/Paris" }));
    return debut === auj && h && h.m > n.getHours() * 60 + n.getMinutes() ? "avenir" : "";
  }
  function utiles(ev) { var m = moment(ev); vd.classList.toggle("nv-avenir", m === "avenir"); vd.classList.toggle("nv-finie", m === "finie"); }

  // ---------- d'autres sorties le même jour ----------
  var bloc = document.createElement("section"); bloc.id = "nv-aussi"; bloc.hidden = true;
  bloc.innerHTML = '<h2></h2><div class="nv-mqr"></div>';
  vd.insertBefore(bloc, document.getElementById("nv-fb"));
  bloc.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ev]"); if (!b) return;
    pile.push({ id: state.currentEventId, y: window.scrollY }); if (pile.length > 20) pile.shift();
    openDetail(b.dataset.ev); sync();
  });
  bloc.addEventListener("error", function (e) { var b = e.target.closest && e.target.closest(".nv-min"); if (b) { b.hidden = true; if (!bloc.querySelector(".nv-min:not([hidden])")) bloc.hidden = true; } }, true);
  // Ce bandeau est tout en bas : la fiche s'affiche d'abord, il est calculé juste après (27/12/2026). Avant, il prenait la moitié du temps d'ouverture.
  var tour = 0, deSuite = false;
  function aussiApres(ev) {
    var n = ++tour; bloc.hidden = true;
    if (deSuite) { aussi(ev); return; }
    requestAnimationFrame(function () { setTimeout(function () {
      if (n !== tour || !visible(vd)) return;   // une autre fiche a été ouverte, ou celle-ci est déjà fermée
      try { aussi(ev); } catch (e) { console.error("fiche :", e); }
    }, 0); });
  }
  function aussi(ev, apres) {   // apres : rien d'autre aujourd'hui, on regarde demain
    bloc.hidden = true;
    if (!window.WzSelection || !window.__nvMini || !ev.lat || !ev.lng) return;
    var D = window.__wzIsoDay, jour = apres ? D(1) : ev.isPlace || !ev.date || ev.date < D(0) ? D(0) : ev.date, h = heure(ev.time), soir = !apres && !ev.isPlace && h && h.m >= 1020;
    var nomE = WzSelection.titre(ev).toLowerCase(), L = [];
    allEvents().forEach(function (e) {
      if (e.date !== jour || e.isPlace || e.isBar || !e.lat || !e.lng || e.id === ev.id || (soir && !(e.time >= "16:00"))) return;
      if (e.place === ev.place && e.time === ev.time || WzSelection.titre(e).toLowerCase() === nomE) return;
      var km = haversineKm(ev.lat, ev.lng, e.lat, e.lng); if (km <= 15) L.push(Object.assign({}, e, { distance: km }));
    });
    var p = jour === D(0) ? "today" : jour, pres = WzSelection.choisir(L.filter(function (e) { return e.distance <= 4; }), p, 8), tout = pres.length >= 3;
    var R = tout ? pres : WzSelection.choisir(L, p, 8);
    if (R.length < 2) { if (jour === D(0)) aussi(ev, true); return; }
    var mot = jour === D(0) ? (soir ? "ce soir" : "aujourd’hui") : jour === D(1) ? "demain" + (soir ? " soir" : "") : new Date(jour + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    bloc.firstChild.textContent = (apres ? "Et " : "Aussi ") + mot + (tout ? ", tout près" : "");
    var r = bloc.lastChild; r.innerHTML = R.map(function (e) { return window.__nvMini(e, 9); }).join(""); r.scrollLeft = 0;
    Array.prototype.forEach.call(r.querySelectorAll(".nv-min"), function (b) { var im = b.querySelector("img"); im.addEventListener("load", function () { window.__nvForme(im, b); }); if (im.complete) window.__nvForme(im, b); });
    bloc.hidden = false;
  }

  var base = openDetail;
  var w = function (id) {
    if (vf && visible(vf)) { favoris = { y: window.scrollY }; pile = []; }
    if (visible(vl)) {
      var c = document.querySelector('#event-list .event-card[data-id="' + CSS.escape(String(id)) + '"]'), b = c && c.getBoundingClientRect();
      place = { y: window.scrollY, id: b && b.bottom > 0 && b.top < innerHeight ? String(id) : "", haut: b ? b.top : null };
    }
    var r = base.apply(this, arguments);
    try { var ev = findEventById(id); if (ev) { utiles(ev); quand(ev); limite(ev); if (ligne) ou(ev); aussiApres(ev); } } catch (e) { console.error("fiche :", e); }
    return r;
  };
  for (var k in base) w[k] = base[k];
  openDetail = w;   // eslint-disable-line no-global-assign
})();
