// home-count.js — deux améliorations de l'accueil inspirées d'Evaneos :
//  1. un chiffre sous le slogan : « 1 234 sorties cette semaine autour de Paris » (compté sur les vraies données chargées) ;
//  2. le bouton « Je ne sais pas quoi faire » remonte juste sous « Aujourd'hui / Ce soir / Demain / Ce week-end ».
// POUR TOUT ANNULER : retirer la ligne <script src="home-count.js"> dans index.html.
(function () {
  "use strict";
  var CSS = [
    "html body.wz-v2:not(.wz-nocity) #view-discover > #wz-count{order:0;display:block;margin:0 22px 8px;font-size:13px;color:#6F6678;font-family:system-ui,-apple-system,'Segoe UI',sans-serif}",
    "#wz-count b{color:#C9482A;font-weight:800}",
    "body.wz-nocity #wz-count{display:none !important}",
    "html body.wz-v2:not(.wz-nocity) #view-discover > #sc-surprise{order:2;display:flex;margin:4px 16px 12px;width:calc(100% - 32px);box-sizing:border-box}"
  ].join("");
  var st = document.createElement("style"); st.id = "wz-count-css"; st.textContent = CSS; document.head.appendChild(st);

  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  function weekCount() {
    try {
      if (typeof baseVisibleEvents !== "function") return 0;
      var a = new Date(), b = new Date(); b.setDate(b.getDate() + 6);
      var from = iso(a), to = iso(b), n = 0, list = baseVisibleEvents() || [];
      for (var i = 0; i < list.length; i++) {
        var ev = list[i];
        if (!ev || ev.isPlace || !ev.date) continue;
        if (ev.date >= from && ev.date <= to) n++;
      }
      return n;
    } catch (e) { return 0; }
  }

  function cityName() {
    try { if (typeof CITIES !== "undefined" && state && state.city && CITIES[state.city]) return CITIES[state.city].name; } catch (e) {}
    return "";
  }
  function whereName() {
    try { if (state && state.userPos && window.__wzLocal && window.__wzLocal.lat === state.userPos.lat && window.__wzLocal.lng === state.userPos.lng) return window.__wzLocal.label; } catch (e) {}
    return cityName();
  }

  // déc. 2026 : au changement de ville (Paris → Lyon), l'ancien chiffre restait ~2 s sous le nouveau nom.
  // Dès que le lieu change, on affiche « Chargement des sorties autour de Lyon… » à la place du chiffre,
  // puis le nouveau chiffre dès qu’il ne bouge plus (0,6 s), ou quand tout est chargé (8 s maximum).
  // (le chiffre de la semaine ne dépend que des 7 prochains jours, chargés en premier)
  var faits = {};  // dernier chiffre montré, par lieu
  var pend = null; // { c: lieu attendu, t: début, n: dernier compte vu, s: depuis quand il ne bouge plus }
  function paint() {
    var host = document.getElementById("view-discover");
    if (!host || document.body.classList.contains("wz-nocity") || window.__wzPremieres) return;   // Paris : le vrai total, pas celui des premières sorties (premier-paquet.js)
    var slogan = document.getElementById("wz-slogan");
    var box = document.getElementById("wz-count");
    if (!box) {
      if (!slogan) return;
      box = document.createElement("div"); box.id = "wz-count"; box.setAttribute("aria-live", "polite");
      slogan.parentNode.insertBefore(box, slogan.nextSibling);
    }
    var c = whereName();
    var n = weekCount();
    // retour dans une ville déjà vue, dont toutes les sorties sont encore là : son chiffre tout de suite (vidéo d'Eric, 31/12/2026)
    if (box.__w !== undefined && (c !== box.__w || pend && pend.c !== c) && n > 0 && faits[c] === n) pend = null;
    else if (box.__w !== undefined && c !== box.__w && !(pend && pend.c === c)) {
      pend = { c: c, t: Date.now(), n: -1, s: Date.now() };
      if (box.style.display !== "none" && c) {
        var wait = "✨ Chargement des sorties autour de " + c.replace(/[<>&]/g, "") + "…";
        box.innerHTML = wait; box.__h = wait;
      }
    }
    if (pend) {
      var now = Date.now(), age = now - pend.t;
      if (n !== pend.n) { pend.n = n; pend.s = now; }
      var calme = now - pend.s;
      var pret = age >= 700 && ((window.__wzDataLoading !== true && calme >= 200) || (n > 0 && calme >= 600));
      if (age < 8000 && !pret) return;
      pend = null;
    }
    box.__w = c; faits[c] = n;
    if (n < 20 || !c) { box.style.display = "none"; return; }
    box.style.display = "";
    var html = "✨ <b>" + n.toLocaleString("fr-FR") + "</b> sorties cette semaine autour de " + c.replace(/[<>&]/g, "");
    if (box.__h !== html) { box.innerHTML = html; box.__h = html; }
  }

  // nouveau.js l'appelle avant de recopier le chiffre : jamais « 31 sorties autour de Saint-Tropez » sous « Paris ».
  // Ne compte que si le lieu vient de changer.
  window.__wzCountPaint = function () {
    var box = document.getElementById("wz-count");
    if (!pend && box && box.__w !== undefined && whereName() !== box.__w) paint();
  };

  function moveSurprise() {
    var sc = document.getElementById("sc-surprise"), chips = document.getElementById("wz-chips");
    if (!sc || !chips) return;
    if (sc.parentNode !== chips.parentNode || sc.previousElementSibling !== chips) chips.parentNode.insertBefore(sc, chips.nextSibling);
  }

  function tick() { paint(); moveSurprise(); }
  function start() {
    tick();
    setInterval(tick, 2000);
    // surveillance rapide (simple comparaison de noms) : réagit au changement de ville sans attendre 2 s
    setInterval(function () {
      try {
        var box = document.getElementById("wz-count");
        if (pend || (box && box.__w !== undefined && whereName() !== box.__w)) paint();
      } catch (e) {}
    }, 200);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 1200); });
  else setTimeout(start, 1200);
})();
