// nouveau.js — le design de la page d'accueil. Chargé par index.html.
// POUR REVENIR À L'ANCIEN DESIGN : annuler la PR qui l'a mis en ligne (bouton Revert sur GitHub).
// Principe : le moteur du site n'est pas réécrit. Ce script pose le nouveau décor et chaque bouton appuie sur le
// bouton d'origine (masqué) : mêmes données, mêmes règles, mêmes mesures, mêmes nombres.
// Rien n'est enregistré ici : pas de cookie, pas de stockage, pas d'appel réseau.
(function () {
  "use strict";
  if (window.__nv) return; window.__nv = true;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var host = $("#view-discover"); if (!host) return;
  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  var small = matchMedia("(max-width: 700px)");
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function press(sel) { var b = $(sel); if (b) b.click(); return !!b; }
  function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function setHTML(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; return true; } return false; }
  function scrollToEl(el) { if (el) el.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" }); }

  var P = {
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    look: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    star: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    cup: '<path d="M17 8h1a4 4 0 0 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/>',
    user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/>',
    users: '<path d="M16 21a6 6 0 0 0-12 0"/><circle cx="10" cy="8" r="4"/><path d="M22 20a5 5 0 0 0-5-5"/><path d="M16 4a4 4 0 0 1 0 8"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    cal: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/>'
  };
  function ic(n, s) { return '<svg width="' + (s || 20) + '" height="' + (s || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[n] + "</svg>"; }

  // ---------- décor ----------
  function el(tag, id, html, cls) { var e = document.createElement(tag); e.id = id; if (cls) e.className = cls; e.innerHTML = html; return e; }

  var head = el("header", "nv-head",
    '<div class="nv-bar"><button type="button" class="nv-logo" data-nv="top" aria-label="Whazup, haut de la page"><img src="logo.svg" width="30" height="30" alt=""><span>Whazup</span></button>' +
    '<nav aria-label="Navigation principale"><button type="button" data-nv="explore">Explorer</button><button type="button" data-nv="wishes">Mes envies</button><button type="button" data-nv="carnet">Mon carnet</button><button type="button" data-nv="create">Invite tes amis</button></nav>' +
    '<span class="nv-sp"></span>' +
    '<button type="button" class="nv-btn" data-nv="city" aria-label="Changer de ville">' + ic("pin", 16) + '<span class="nv-city">Ville</span></button>' +
    '<button type="button" class="nv-btn nv-ic" data-nv="favs" aria-label="Mes favoris">' + ic("heart", 18) + '<span class="nv-badge" hidden></span></button>' +
    '<button type="button" class="nv-btn nv-ic" data-nv="friends" aria-label="Mes amis">' + ic("users", 18) + "</button>" +
    '<button type="button" class="nv-btn nv-ic" data-nv="account" aria-label="Mon compte">' + ic("user", 18) + "</button>" +
    '<button type="button" class="nv-btn nv-ic nv-theme" data-nv="theme" aria-label="Thème sombre" aria-pressed="false">' + ic("moon", 18) + "</button></div>");
  host.parentNode.insertBefore(head, host);

  var SEG = [["today", "Aujourd'hui"], ["wz-tonight", "Ce soir"], ["tomorrow", "Demain"], ["wz-weekend", "Ce week-end"], ["cal", "Date"], ["", "Toutes les dates"]];
  var hero = el("section", "nv-hero",
    '<div class="nv-pill" aria-live="polite"><b>En direct</b><span class="nv-count">Chargement des sorties…</span></div>' +
    "<h1>Si j’avais su,<br><span>j’y serais allé.</span></h1>" +
    "<p class=\"nv-sub\">Toutes les sorties près de chez toi.</p>" +
    '<label class="nv-field">' + ic("look", 22) + '<span class="nv-sr">Rechercher une sortie</span><input id="nv-q" class="nv-qin" type="search" placeholder="Un lieu, un artiste, un titre…" autocomplete="off" enterkeyhint="search"><kbd></kbd></label><div class="nv-sug" hidden></div>' +
    '<div class="nv-seg" role="group" aria-label="Choisir un moment">' + SEG.map(function (s) { return '<button type="button" data-when="' + s[0] + '" aria-pressed="false"><span>' + s[1] + "</span><em></em></button>"; }).join("") + "</div>" +
    '<div class="nv-row nv-sur"><button type="button" class="nv-big nv-coral" data-nv="surprise" data-mag>' + ic("star") + 'Surprends-moi</button></div>' +   // déc. 2026 : visible dès l'arrivée, avant « À ne pas manquer »
    '<div id="nv-mq"><div class="nv-mqh"><b>À ne pas manquer</b><button type="button" data-nv="explore">Tout voir</button></div><div class="nv-mqr"><i class="nv-aff nv-min nv-sk"></i><i class="nv-aff nv-min nv-sk"></i></div></div>' +
    '<div class="nv-row"><button type="button" class="nv-big" data-nv="create" data-mag>' + ic("send") + "Invite tes amis</button></div>" +
    '<button type="button" class="nv-mine" data-nv="mine" hidden></button>');

  function qa(key, icon, col, t, s, tag) { return "<" + (tag || "button") + (tag === "a" ? ' href="adresses.html"' : ' type="button"') + ' class="nv-qa" data-nv="' + key + '"><span class="nv-qi" style="--c:' + col + '">' + ic(icon, 22) + "</span><b>" + t + "</b><small>" + s + "</small></" + (tag || "button") + ">"; }
  var quick = el("section", "nv-quick",
    '<div class="nv-qg">' + qa("create", "send", "#C2257A", "Invite tes amis", "Une soirée ou une sortie privée, sur invitation.") +   // loin de « Publie ton événement » : l'un est privé, l'autre public (Eric, 30/12/2026)
    '<div class="nv-qa nv-thu" hidden><span class="nv-qi" style="--c:#4B4CE0">' + ic("bell", 22) + "</span><b>Ton week-end, chaque jeudi</b><small></small><span class=\"nv-thu-a\"><button type=\"button\" data-nv=\"thu\">Activer</button><button type=\"button\" data-nv=\"thu-no\">Plus tard</button></span></div>" +
    qa("cafe", "cup", "#C8381F", "Cafés &amp; tables sympas", "Où déjeuner, goûter ou dîner.", "a") +
    qa("suggest", "pen", "#0B7A46", "Publie ton événement", "Visible par tous sur Whazup, après vérification.") + "</div>" +
    '<div class="nv-links"><button type="button" data-nv="near">Autour de moi</button><button type="button" data-nv="news">Nouveautés</button><button type="button" data-nv="wishes">Mes envies</button><button type="button" data-nv="photo">Photo souvenir</button><button type="button" data-nv="trip">Prépare ton séjour</button><button type="button" data-nv="about">À propos de la ville</button></div>');

  var xhead = el("section", "nv-xhead",
    '<div class="nv-h"><div><div class="nv-kick">Explorer</div><h2></h2></div><div class="nv-weather"></div></div>' +
    '<div class="nv-chips" role="group" aria-label="Catégories"></div>' +
    '<div class="nv-meta"><span aria-live="polite"></span><button type="button" class="nv-btn" data-nv="reset">Tout réinitialiser</button></div><p class="nv-autour" hidden></p><div class="nv-rien" hidden></div>');
  var more = el("button", "nv-more", ""); more.type = "button"; more.hidden = true;
  var suiv = el("button", "nv-suiv", ""); suiv.type = "button"; suiv.hidden = true;   // liste du jour courte : vers toutes les sorties à venir
  var marq = el("section", "nv-marq", '<div class="nv-track"></div>'); marq.hidden = true; marq.setAttribute("aria-label", "Sorties en images");
  // hors de l'écran, le défilé d'images s'arrête : il occupait le téléphone pour rien
  if (window.IntersectionObserver) new IntersectionObserver(function (l) { marq.classList.toggle("nv-pause", !l[l.length - 1].isIntersecting); }).observe(marq);
  var season = el("section", "nv-season", '<div class="nv-kick">En ce moment</div><h2>Noël et Nouvel An</h2><div class="nv-two"><button type="button" class="nv-sea nv-nl" data-nv="noel" hidden></button><button type="button" class="nv-sea nv-ny" data-nv="nye" hidden></button></div>'); season.hidden = true;
  var town = el("div", "nv-town", '<div class="nv-kick">Sur place</div><h2></h2>');
  var links = $$("#wz-seo-links a").map(function (a) { return { h: a.getAttribute("href"), t: a.textContent }; });
  var villes = el("section", "nv-villes", '<div class="nv-kick">Partout en France</div><h2>Sorties par ville</h2><div class="nv-cities">' +
    links.map(function (l) { return '<a href="' + esc(l.h) + '">' + esc(l.t) + "</a>"; }).join("") + "</div>");
  var news = el("section", "nv-news", '<div><div class="nv-kick">Alertes</div><h2>Reçois les nouveaux événements par email.</h2><p>On t’écrit quand il y a du nouveau. Tu te désinscris quand tu veux.</p></div><button type="button" class="nv-big nv-coral" data-nv="mail">M’avertir par email</button>');
  var foot = el("footer", "nv-foot",
    '<div><span class="nv-logo"><img src="logo.svg" width="28" height="28" alt="" loading="lazy"><span>Whazup</span></span><p>Les sorties autour de toi.</p></div>' +
    '<div><b>Explorer</b><button type="button" data-nv="near">Autour de moi</button><button type="button" data-nv="city">Changer de ville</button><button type="button" data-nv="back">Retour aux choix</button></div>' +
    '<div><b>Pour tout le monde</b><button type="button" data-nv="suggest">Publie ton événement</button></div><div><b>Entre amis</b><button type="button" data-nv="create">Invite tes amis</button><button type="button" data-nv="friends">Mes amis</button></div>' +
    '<div><b>Whazup</b><a href="mentions-legales.html">Mentions légales</a><a href="confidentialite.html">Confidentialité</a></div>');
  var aurora = el("div", "nv-aurora", "<i></i><i></i><i></i>"); aurora.setAttribute("aria-hidden", "true");
  [aurora, hero, quick, xhead, more, suiv, marq, season, town, villes, news, foot].forEach(function (e) { host.appendChild(e); });
  $("kbd", hero).textContent = /Mac/.test(navigator.platform || "") ? "⌘ K" : "Ctrl K";

  // ---------- état lu dans le moteur ----------
  function S() { try { return state; } catch (e) { return null; } }
  function ready() { return document.body.classList.contains("wz-v2") && !!$("#wz-chips"); }
  function noCity() { return document.body.classList.contains("wz-nocity"); }
  function place() {
    var s = S(); if (!s) return "";
    try { var L = window.__wzLocal; if (s.userPos && L && L.lat === s.userPos.lat && L.lng === s.userPos.lng) return L.label; } catch (e) {}
    try { return CITIES[s.userPos && typeof nearestCityKey === "function" ? nearestCityKey() : s.city].name; } catch (e) { return ""; }
  }
  function at(n) { return /^Le /.test(n) ? "au " + n.slice(3) : /^Les /.test(n) ? "aux " + n.slice(4) : "à " + n; }
  function where() { var s = S(), n = place(), L = window.__wzLocal;
    if (s && s.userPos && L && L.commune && L.label === n && window.__wzDeLa) return "autour " + window.__wzDeLa(n) + (s.radiusKm > 15 && !L.attend ? ", jusqu’à " + Math.round(s.radiusKm) + " km" : "");
    return s && s.userPos ? "autour de toi" + (n ? " (" + n + ")" : "") : n ? at(n) : ""; }
  function query() { try { return __searchQuery || ""; } catch (e) { return ""; } }
  function catLabel(b) { var l = $(".quick-cat-label", b); return ((l || b).textContent || "").replace(/\s+/g, " ").trim(); }
  function cats() { return $$("#home-category-quickbar .quick-cat").filter(function (b) { return b.style.display !== "none"; }); }
  function whenLabel(p) {
    for (var i = 0; i < SEG.length; i++) if (SEG[i][0] === (p || "")) return p ? SEG[i][1] : "Toutes les sorties";
    var l = ""; try { l = window.__wzWhenLabel(p) || ""; } catch (e) {}
    return l ? "Sorties du " + l : "Sorties";
  }

  // même calcul que les boutons du site actuel (home-v2.js) : sorties datées, à venir, sans les lieux permanents
  // change dès que des sorties arrivent (le chargement se fait en plusieurs fois), et chaque minute : le nombre affiché reste juste
  function arrivees() { var s = S(); return ["openAgendaEvents", "dataTourismeEvents", "communityEvents", "localEvents", "brocanteEvents"].map(function (k) { return (s[k] || []).length; }).join(".") + "." + Math.floor(Date.now() / 60000); }
  function countPeriod(p) {
    try { var t = window.__wzIsoDay(0); var B = baseVisibleEvents(); return window.__wzCompte ? window.__wzCompte(B, p) : B.filter(function (e) { return !e.isPlace && e.date && e.date >= t && matchesPeriod(e, p); }).length; } catch (e) { return 0; }
  }
  function chipN(k) { var n = $('#wz-chips [data-key="' + k + '"] .wz-chip-n'); return n ? parseInt(n.textContent, 10) || 0 : 0; }

  var suite = { k: "", h: "" };
  function rienDuTout(on, p, act) {
    var box = $(".nv-rien", xhead), s = S();
    if (on) {
      var k = [p, s.city, !!s.userPos, s.radiusKm, act, arrivees()].join("|");
      if (suite.k !== k) {
        suite.k = k; suite.h = "";
        var B = [], dep = p === "tomorrow" ? 2 : /^\d{4}-/.test(p) || /^range/.test(p) ? 0 : 1, i, n = 0, iso = "";
        try { B = baseVisibleEvents(); } catch (e) {}
        for (i = dep; i < 60 && !n; i++) { iso = window.__wzIsoDay(i); if (iso !== p) n = window.__wzCompte ? window.__wzCompte(B, iso) : 0; }
        if (n) {
          var d = new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }), dem = iso === window.__wzIsoDay(1);
          var quoi = act.length === 1 ? " dans « " + act[0] + " »" : act.length ? " dans ces catégories" : "";
          var quand = { today: "aujourd’hui", "wz-tonight": "ce soir", tomorrow: "demain", "wz-weekend": "ce week-end" }[p] || "à cette date";
          suite.h = "<b>" + (p === "today" || p === "wz-tonight" ? "Plus rien " : "Rien ") + quand + " " + esc(where()) + esc(quoi) + ".</b>" +
            '<button type="button" class="nv-stt" data-suite="' + (dem ? "tomorrow" : iso) + '">Voir ' + n.toLocaleString("fr-FR") + " sortie" + (n > 1 ? "s" : "") + " " + (dem ? "demain" : d) + "</button>";
        }
      }
    }
    on = !!(on && suite.h);
    if (on) setHTML(box, suite.h);
    if (box.hidden === on) box.hidden = !on;
    document.body.classList.toggle("nv-vide", on);
  }
  // 0 à 5 sorties pour le moment choisi, alors que d'autres arrivent : un bouton sous la liste mène à toutes les sorties à venir,
  // dans la même rubrique. Pour annuler : ne plus appeler voirSuite() dans sync().
  var avenir = { k: "", n: 0 };
  function voirSuite(p, act, nb, q) {
    var s = S(), F = window.__wzF || {}, fin = act.length && (F.when || F.kind || F.free), on = !!(p && nb <= 5 && act.length < 2 && !q && !fin && !window.__wzDataLoading);
    if (on) {
      var k = [s.city, !!s.userPos, s.radiusKm, act, arrivees()].join("|");
      if (avenir.k !== k) avenir = { k: k, n: countPeriod(null) };
      on = avenir.n > nb && avenir.n > 1;
      if (on) setText(suiv, "Voir les " + avenir.n.toLocaleString("fr-FR") + (/^Soir/.test(act[0] || "") ? " soirées" : " sorties" + (act.length ? " « " + act[0] + " »" : "")) + " à venir");
    }
    if (suiv.hidden === on) suiv.hidden = !on;
  }
  suiv.addEventListener("click", function () {
    S().selectedPeriod = null; renderDiscover(); setTimeout(function () { sync(); scrollToEl(xhead); }, 60);
  });
  xhead.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-suite]"); if (!b) return;
    S().selectedPeriod = b.getAttribute("data-suite"); renderDiscover();
  });

  // ---------- mise à jour du décor (ne touche au DOM que si quelque chose a changé) ----------
  var cnt = { k: "", n: 0 };
  function sync() {
    var s = S(); if (!s || !ready()) return;
    var p = s.selectedPeriod || "", n = place(), q = query();
    setText($(".nv-city", head), noCity() ? "Choisir ma ville" : n || "Ville");
    var f = window.__nvFavN ? window.__nvFavN() : s.favorites ? s.favorites.size : 0, bd = $(".nv-badge", head);
    bd.hidden = !f; setText(bd, String(f)); if (typeof majCompteurs === "function") majCompteurs();   // le même nombre dans « Mon compte » (favoris.js)
    if (noCity()) return;

    if (window.__wzCountPaint) try { window.__wzCountPaint(); } catch (e) {}
    var wc = $("#wz-count"), vis = wc && wc.style.display !== "none";
    // petit écran : « autour de Lyon » (déjà écrit en haut) s'efface (nouveau.css), sinon le chiffre passait sur deux lignes et toute la page descendait
    setHTML($(".nv-count", hero), vis && wc.innerHTML ? wc.innerHTML.replace(/^✨\s*/, "").replace(/ autour de .*$/, "<i>$&</i>") : "Les sorties " + esc(where().replace(/, jusqu’à \d+ km$/, "")));   // la distance est dite juste au-dessus et dans le titre de la liste

    // cartes préparées déjà à l'écran (« À ne pas manquer ce soir ») : leur moment est enfoncé tout de suite, sans attendre que les sorties arrivent
    var pv = !p && !opened && tete(p) ? window.__wzTete.p : p;
    $$(".nv-seg button", hero).forEach(function (b) {
      var k = b.getAttribute("data-when"), std = SEG.some(function (x) { return x[0] === pv && x[0] !== "cal"; });
      var on = k === "cal" ? !std : k === pv;
      if (b.getAttribute("aria-pressed") !== String(on)) b.setAttribute("aria-pressed", String(on));
      if (k === "cal") { var l = ""; try { l = on ? window.__wzWhenLabel(pv) : ""; } catch (e) {} setText($("span", b), l || "Date"); }
      else if (k) setText($("em", b), chipN(k) && !window.__wzPremieres && !enRoute() ? chipN(k).toLocaleString("fr-FR") : "");
    });
    var qi = $("#nv-q"); if (document.activeElement !== qi && qi.value !== q) qi.value = q;

    // événements créés par la personne connectée
    var mb = $("#wz-ce .ce-mine"), mine = $(".nv-mine", hero), mOn = !!(mb && !mb.hidden);
    mine.hidden = !mOn; if (mOn) setText(mine, "📅 " + $(".cm-n", mb).textContent + " ›");

    // alerte du jeudi : proposée exactement quand le site actuel la propose
    var wk = $("#wz-wk"), thu = $(".nv-thu", quick), granted = false;
    try { granted = "Notification" in window && Notification.permission === "granted"; } catch (e) {}
    thu.hidden = !(wk || granted); $(".nv-thu-a", thu).hidden = !wk;
    setText($("small", thu), wk ? "Le meilleur du week-end, à 18 h." : "Notifications activées ✓");

    // catégories
    var act = [], h = cats().map(function (b, i) { var on = b.classList.contains("active"); if (on) act.push(catLabel(b)); return '<button type="button" data-cat="' + i + '" aria-pressed="' + on + '">' + esc(catLabel(b)) + "</button>"; }).join("");
    setHTML($(".nv-chips", xhead), '<button type="button" data-cat="all" aria-pressed="' + !act.length + '">Tout</button>' + h);

    setText($("h2", xhead), (act.length ? act.join(", ") + " · " : "") + whenLabel(p) + " " + where());
    var w = $("#weather-mini"); setText($(".nv-weather", xhead), w ? w.textContent.replace(/\s+/g, " ").trim() : "");
    var key = p ? p : "cal", nb;   // sans date choisie : le vrai total (la case « Date » ne compte qu'une partie)
    if (p && $('#wz-chips [data-key="' + key + '"]')) nb = chipN(key);
    else { var ck = p + "|" + s.city + "|" + act + "|" + q + "|" + document.querySelectorAll("#event-list .event-card").length + "|" + arrivees(); if (cnt.k !== ck) cnt = { k: ck, n: countPeriod(p) }; nb = cnt.n; }
    setText($(".nv-meta span", xhead), nb && !window.__wzPremieres && !enRoute() ?   // Paris : jamais « 12 sorties » pendant que les 79 arrivent (premier-paquet.js)
       nb.toLocaleString("fr-FR") + " sortie" + (nb > 1 ? "s" : "") + (q ? " pour « " + q + " »" : "") : window.__wzDataLoading || enRoute() ? "Chargement des sorties…" : "");
    $(".nv-meta button", xhead).hidden = !(p || act.length || q);
    // ville avec peu de concerts : on dit clairement que ceux de la grande ville proche sont ajoutés (data-loader.js)
    var au = $(".nv-autour", xhead), vo = []; try { vo = !S().userPos && nb && (!act.length || act.every(function (c) { return /^(Musique|Soirées?)$/.test(c); })) ? window.__wzConcertsAutour(S().city) : []; } catch (e) {}
    au.hidden = !vo.length;
    setText(au, vo.length ? "Avec les concerts et soirées autour de " + vo.map(function (k) { return CITIES[k].name; }).join(" et de ") + "." : "");

    // rien pour ce moment : on le dit, et on propose la prochaine date où il y a quelque chose
    rienDuTout(!nb && p && !q && !window.__wzDataLoading, p, act);
    voirSuite(p, act, nb, q);

    // liste : d'abord une sélection courte, puis tout
    var sig = [p, s.city, !!s.userPos, act, q].join("|");
    if (sig !== sync.sig) { sync.sig = sig; document.body.classList.add("nv-short"); }
    var all = $$("#event-list .event-card").length, lim = small.matches ? 6 : 12;
    more.hidden = !(document.body.classList.contains("nv-short") && all > lim);
    setText(more, "Voir plus de sorties" + (nb > lim ? " (" + (nb - lim).toLocaleString("fr-FR") + ")" : ""));   // celles qui restent, comme le bouton suivant (home-polish.js)

    // temps forts : textes et nombres repris des bandeaux du site
    [["#wz-nl", ".nv-nl"], ["#wz-ny", ".nv-ny"]].forEach(function (x) {
      var o = $(x[0]), c = $(x[1], season), on = !!(o && o.style.display !== "none" && $("b", o)); c.hidden = !on;
      if (on) { var nt = $(".ny-note", o), sm = $("small", o); setHTML(c, "<span><b>" + esc($("b", o).textContent) + "</b><small>" + esc(sm ? sm.textContent : "") + "</small>" + (nt && !(sm && sm.contains(nt)) ? '<small class="nv-nt">' + esc(nt.textContent) + "</small>" : "") + "</span><i>Voir les sorties →</i>"); }
    });
    season.hidden = $$(".nv-sea:not([hidden])", season).length === 0;
    setText($("h2", town), n || "Ta ville");
    strip(p); pictures(); suggest();
  }

  // bandeau d'images : reprend les sorties des rangées du site actuel, qui ne gardent que les vraies photos
  function pictures() {
    var seen = {}, list = [], deja = [], vues = {};
    // sorties déjà montrées plus haut (« À ne pas manquer » et la liste) : gardées seulement s'il n'y a pas assez d'autres images
    $$(".nv-min[data-ev]", mq).forEach(function (b) { vues[b.dataset.ev] = 1; }); $$("#event-list .event-card").slice(0, document.body.classList.contains("nv-short") ? (small.matches ? 6 : 12) : 1e9).forEach(function (c) { vues[c.dataset.id] = 1; });
    $$("#wz-rows .wzr-c").forEach(function (c) {
      var im = $("img.wzr-i", c), src = im && im.getAttribute("src"); if (!src || seen[src] || $(".wz-amb-tag", c) || list.length >= 10) return;
      seen[src] = 1; (vues[c.getAttribute("data-id")] ? deja : list).push('<button type="button" class="nv-mp" data-ev="' + esc(c.getAttribute("data-id")) + '"><img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="' + esc(src) + '"><span>' + esc($(".wzr-t", c).textContent) + "</span></button>");
    });
    if (list.length < 6) list = list.concat(deja.slice(0, 6 - list.length));
    if (list.length < 4) { if (!$("#wz-rows .wzr-c")) return; marq.hidden = true; return; }
    marq.hidden = false;
    var once = list.join("");
    setHTML($(".nv-track", marq), '<div class="nv-set">' + once + "</div>" + (calm.matches ? "" : '<div class="nv-set" aria-hidden="true">' + once.replace(/<button /g, '<button tabindex="-1" ') + "</div>"));
  }
  marq.addEventListener("error", function (e) { var b = e.target.closest && e.target.closest(".nv-mp"); if (b) b.remove(); }, true);

  // ---------- cœurs sur les cartes : mêmes règles que le cœur de la fiche (sans compte : sur l'appareil ; avec compte : synchronisé) ----------
  // la recherche d'une fiche relit toute la base : on ne la fait que pour les favoris (peu nombreux), jamais pour chaque carte
  var fav = { k: "", ids: {} };
  function favIds() {
    var l = Array.from(state.favorites), k = l.join("|") + "/" + !!window.__wzDataLoading + "/" + state.city; if (k === fav.k) return fav.ids;
    var ids = {}; l.forEach(function (f) { ids[f] = 1; try { eventIdsOf(findEventById(f)).forEach(function (i) { ids[i] = 1; }); } catch (e) {} });
    fav = { k: k, ids: ids }; return ids;
  }
  function isFav(id) { try { return !!favIds()[id]; } catch (e) { return false; } }
  function hearts() {
    $$("#event-list .event-card:not(.nv-c), #favorites-list .event-card:not(.nv-c), #event-list-featured .featured-card:not(.nv-c)").forEach(function (c) {
      c.classList.add("nv-c"); if (!c.dataset.id) return;
      var h = document.createElement("span"); h.className = "nv-heart"; h.tabIndex = 0; h.setAttribute("role", "button"); h.setAttribute("aria-label", "Ajouter aux favoris");
      h.setAttribute("aria-pressed", String(isFav(c.dataset.id))); h.innerHTML = ic("heart"); c.appendChild(h);
    });
  }
  function repaintHearts() { $$(".nv-heart").forEach(function (h) { h.setAttribute("aria-pressed", String(isFav(h.parentNode.dataset.id))); }); }
  function toggleFav(id, muet) {   // muet : l'écran « Surprends-moi » dit lui-même que c'est gardé
    // sans compte : gardé sur l'appareil, exactement comme le cœur de la fiche (idea.js) ; la même proposition de compte vient ensuite
    var ids = eventIdsOf(findEventById(id)); if (!ids.length) ids = [id];
    var had = ids.some(function (i) { return state.favorites.has(i); });
    if (had) ids.forEach(function (i) { state.favorites.delete(i); }); else state.favorites.add(id);
    saveFavorites(); repaintHearts(); sync(); if (muet) return; toast(had ? "Retiré de tes favoris" : "Ajouté à tes favoris ♥");
    try { var u = auth.currentUser; if (!had && (!u || u.isAnonymous) && window.__wzFavNudge) window.__wzFavNudge(); } catch (e) {}
  }
  window.__nvFav = toggleFav; window.__nvSync = sync;
  // capture : avant l'ouverture de la fiche par la carte
  function heartEvent(e) {
    var h = e.target.closest && e.target.closest(".nv-heart"); if (!h) return;
    if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); toggleFav(h.parentNode.dataset.id);
  }
  window.addEventListener("click", heartEvent, true); window.addEventListener("keydown", heartEvent, true);

  function toast(t) {
    var b = $("#nv-toast"); if (!b) { b = el("div", "nv-toast", ""); b.setAttribute("role", "status"); document.body.appendChild(b); }
    b.textContent = t; b.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(function () { b.classList.remove("on"); }, 2400);
  }

  // ---------- affiches (déc. 2026) : photo en grand, titre dessus, heure dans une pastille ----------
  // Le contenu d'origine de la carte reste en place (la mention « Photo d'illustration, pas le lieu », le prix, le cœur…) :
  // on ajoute seulement une ligne du haut, une ligne « lieu · distance » et, sans photo, un dessin Whazup.
  var DES = {
    "Musique": ["#7B3FF2", "#E84393", '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'],
    "Soirée": ["#3A1C8C", "#E84393", '<path d="M5 3h14l-7 9Z"/><path d="M12 12v8M8 21h8"/>'],
    "Bar": ["#8C2A1C", "#FF8A5B", '<path d="M5 3h14l-7 9Z"/><path d="M12 12v8M8 21h8"/>'],
    "Théâtre": ["#A31D4B", "#FF6B57", '<path d="M4 4h16v7a8 8 0 0 1-16 0Z"/><path d="M8.5 9h.01M15.5 9h.01M8.5 13.5a5 5 0 0 0 7 0"/>'],
    "Festival": ["#C8381F", "#FFB03A", '<path d="M3 21h18L12 4Z"/><path d="M12 4V2M12 4 9 21M12 4l3 17"/>'],
    "Marché": ["#0B7A5A", "#7CC95A", '<path d="M4 9h16l-1.5-5h-13Z"/><path d="M5 9v11h14V9M9 20v-6h6v6"/>'],
    "Brocante": ["#7A4A1E", "#F0A64B", '<path d="M3 8h18v12H3Z"/><path d="M8 8V5h8v3M3 13h18"/>'],
    "Expo": ["#1B5FA8", "#4CC7C0", '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 5 5 3-3 5 5"/><circle cx="15.5" cy="9" r="1.5"/>'],
    "À voir": ["#25408F", "#6FA8FF", '<path d="M3 21h18M5 21V10M10 21V10M14 21V10M19 21V10M3 10h18L12 3Z"/>'],
    "Sport": ["#0E6B3C", "#38C98B", '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>'],
    "Famille": ["#D9480F", "#FFC24B", '<path d="M12 14c4 0 6-3 6-6a6 6 0 0 0-12 0c0 3 2 6 6 6Z"/><path d="M12 14v7"/>'],
    "": ["#4B4CE0", "#FF6B57", '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z"/>']
  };
  var BON = '<svg class="nv-bon" viewBox="-86 -82 172 184" aria-hidden="true"><path d="M0-78C-50-78-82-42-82-2-82 38-35 70-10 90L0 98 10 90C35 70 82 38 82-2 82-42 50-78 0-78Z" fill="#fff"/><circle cx="-26" cy="-14" r="10" fill="#14213D"/><path d="M14-14Q26-24 38-14" fill="none" stroke="#14213D" stroke-width="7" stroke-linecap="round"/><path d="M-28 16C-16 34 16 34 28 16" fill="none" stroke="#14213D" stroke-width="7" stroke-linecap="round"/></svg>';
  function dessin(cat) {
    var d = DES[{ Spectacles: "Théâtre", Culture: "Soirée", "Musées": "À voir" }[cat] || cat] || DES[""];
    return '<span class="nv-des" style="--a:' + d[0] + ";--b:" + d[1] + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d[2] + "</svg>" + BON + "</span>";
  }
  window.__nvDessin = dessin;   // « Surprends-moi » : le même dessin quand il n'y a pas de vraie photo
  var evs = { n: -1, m: {} }, evsT = 0;
  function evOf(id) {
    // allEvents() refait tout le tri à chaque appel (cher à Paris : 8 000 sorties) : une seule lecture par redessin, pas une par carte
    if (evs.t && evs.m[id]) return evs.m[id];
    var a = null; try { a = allEvents(); } catch (e) {} if (!a) return null;
    if (!evsT) evsT = setTimeout(function () { evsT = 0; evs.t = 0; }, 0);
    if (evs.n !== a.length) { evs = { n: a.length, m: {} }; a.forEach(function (e) { evs.m[e.id] = e; }); }
    evs.t = 1;
    return evs.m[id] || null;
  }
  // heure connue seulement (00:00 et 23:59 = heure inconnue dans les données)
  function hour(t) {
    var m = String(t || "").split(":"), h = parseInt(m[0], 10), mi = String(m[1] || "00").slice(0, 2);
    if (isNaN(h) || (h === 0 && mi === "00") || (h === 23 && mi === "59")) return null;
    return { h: h, t: h + " h" + (mi === "00" ? "" : " " + mi) };
  }
  // pastille : le jour et l'heure, comme sur la fiche ; more = le rythme d'ouverture (« Mar. et ven. soir, jusqu'au 29/12 »)
  function whenOf(ev) {
    if (ev.isPlace || !ev.date) return { pill: "", more: ev.recurring || "Horaires à vérifier" };
    var rl = null; try { rl = recurrenceLabel(ev); } catch (e) {}
    var D = window.__wzIsoDay, h = hour((ev.horaires && ev.horaires.debut) || ev.time), day;
    if (ev.date === D(0)) day = h && h.h >= 17 ? "Ce soir" : "Aujourd’hui";
    else if (ev.date === D(1)) day = "Demain";
    else day = new Date(ev.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
    return { pill: day.charAt(0).toUpperCase() + day.slice(1) + (h ? " · " + h.t : ""), more: rl || (window.wzHeureInconnue && window.wzHeureInconnue(ev) ? window.WZ_HEURE_INCONNUE : "") };
  }
  window.__nvQuand = whenOf;   // aussi pour la carte (carte.js)
  // vraie affiche (souvent du texte sur l'image : format vertical ou carré, ou Shotgun) : montrée en entier, titre en dessous
  function shape(im, box) {
    if (!im.naturalWidth) return;
    var b = im.naturalWidth / im.naturalHeight < 1.18 || box.dataset.src === "shotgun";
    box.classList.toggle("nv-full", b);
    if (b) box.style.setProperty("--im", "url(" + JSON.stringify(String(im.currentSrc || im.src)) + ")");
  }
  function look(c) {   // photo, affiche ou dessin : revu si l'image change ou ne se charge pas
    var th = $(".thumb", c), im = th && $("img", th); if (!th) return;
    var src = im ? im.getAttribute("src") || "" : "", no = !im || src.indexOf("data:image/svg") === 0;
    if (c.__src === src && c.__no === no) return;
    c.__src = src; c.__no = no; c.classList.toggle("nv-dess", no); c.classList.remove("nv-full");
    var d = $(".nv-des", th);
    if (no && !d) th.insertAdjacentHTML("beforeend", dessin(c.dataset.cat)); else if (!no && d) d.remove();
    if (no) return;
    if (im.complete) shape(im, c); else im.addEventListener("load", function () { if ($("img", th) === im) shape(im, c); }, { once: true });
  }
  function posters() {
    $$(".event-card").forEach(function (c) {
      if (!c.classList.contains("nv-aff")) {
        var ev = c.dataset.id && evOf(c.dataset.id), info = $(".info", c); if (!ev || !info) return;
        if (c.dataset.jour) ev = Object.assign({}, ev, { date: c.dataset.jour, time: "" });   // sortie de plusieurs jours rangée à une date précise (Nouvel An)
        var w = whenOf(ev), km = ($(".meta", c) ? $(".meta", c).textContent : "").match(/[0-9,]+ km/), v = $(".venue", c), dist = $(".dist", c);
        c.classList.add("nv-aff"); c.dataset.src = ev.source || "";
        var top = document.createElement("span"); top.className = "nv-top";
        if (w.pill) top.innerHTML = '<span class="nv-when">' + esc(w.pill) + "</span>";
        if (dist) top.appendChild(dist);
        c.appendChild(top);
        var l = document.createElement("div"); l.className = "nv-l";
        l.innerHTML = ic("pin", 15) + "<span>" + esc([v ? v.textContent.trim() : "", km ? km[0] : ""].filter(Boolean).join(" · ")) + "</span>";
        info.insertBefore(l, v || $(".meta", c));
        if (w.more) {
          var m = document.createElement("div"); m.className = "nv-m";
          m.innerHTML = ic("cal", 14) + "<span>" + esc(w.more) + "</span>"; info.insertBefore(m, l.nextSibling);
        }
      }
      look(c);
    });
  }

  window.__nvOu = where;   // « à Lyon », « autour de toi (Lyon) » : écran de recherche (ameliorations.js)
  window.__nvCartes = function () { try { hearts(); posters(); } catch (e) {} };   // aussi pour les favoris (favoris.js)

  // « À ne pas manquer » : les premières sorties de la liste affichée qui ont une vraie photo (jamais un dessin ni une photo d'illustration)
  // au plus 8, chaque genre de sortie à son tour, sans deux fois le même titre ou la même image ; stages, cours et ateliers passent après
  var mq = $("#nv-mq"), bad = {};
  function vary(list) {
    var seen = {}, by = {}, keys = [], out = [];
    list.forEach(function (c, i) {
      var t = $(".title", c).textContent.trim().toLowerCase(), s = $(".thumb img", c).getAttribute("src"); if (seen[t] || seen[s]) return;
      seen[t] = seen[s] = 1;
      var k = /(^|[^a-zà-ÿ])(stages?|cours|ateliers?|permanence|formation|initiation)([^a-zà-ÿ]|$)/.test(t) ? "~" : c.dataset.cat || "";
      if (!by[k]) { by[k] = []; if (k !== "~") keys.push(k); }
      by[k].push([i, c]);
    });
    for (var n = 0, more = true; more && out.length < 8; n++) { more = false; keys.forEach(function (k) { if (by[k][n] && out.length < 8) { out.push(by[k][n]); more = true; } }); }
    (by["~"] || []).forEach(function (x) { if (out.length < 3) out.push(x); });
    return out.sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
  }
  // la sélection (selection.js) lit toutes les sorties de la date choisie, pas seulement les cartes affichées ; refaite toutes les 10 min au plus
  var sel = { k: "", l: null };
  // Une carte déjà montrée garde sa place : quand la suite des sorties arrive (descriptions, prix), les notes changent un peu et deux cartes
  // échangeaient leur place sous le doigt (vidéo d'Eric, 31/12). Celles qui ont disparu (annulée, passée, doublon) s'en vont, les nouvelles vont au bout.
  var montrees = { k: "", ids: [] };
  function memeVue(p) { var s = S(); return [p, s.city, !!s.userPos, Array.from(s.selectedCategories || []), s.selectedArrondissement, query()].join("|"); }
  function retenir(p, l) { montrees = { k: memeVue(p), ids: l.map(function (e) { return e.id; }) }; return l; }
  function rang(e) { var i = montrees.ids.indexOf(e.id); return i < 0 ? 99 : i; }
  function gardees(tous, p, l) {
    if (montrees.k !== memeVue(p) || !montrees.ids.length) return l;
    var par = {}, D = window.__wzIsoDay(0); tous.forEach(function (e) { par[e.id] = e; }); l.forEach(function (e) { par[e.id] = e; });
    var avant = montrees.ids.map(function (id) { return par[id]; }).filter(function (e) { return e && e.date >= D && !WzSelection.passee(e) && WzSelection.note(e, "") !== null; });
    if (/^\d{4}-/.test(p) || p === "tomorrow") return l.slice().sort(function (a, b) { return rang(a) - rang(b); });   // jour précis : choisir() a daté ses cartes de ce jour-là
    return avant.concat(l.filter(function (e) { return avant.indexOf(e) < 0; })).slice(0, 8);
  }
  function best(p) {
    if (!window.WzSelection || window.__wzDataLoading && !sel.l && !window.__wzSortiesLa && !window.__wzPremieres) return null;
    var s = S(), k = [p, s.city, !!s.userPos, Array.from(s.selectedCategories || []), s.selectedArrondissement, query(), allEvents().length, Object.keys(bad).length, Math.floor(Date.now() / 6e5)].join("|");
    if (k !== sel.k) {
      var l = []; try { var tous = baseVisibleEvents().filter(function (e) { return !bad[e.id] && matchesPeriod(e, p || null); }); l = gardees(tous, p, WzSelection.choisir(tous, p, 8)); } catch (e) { return null; }
      sel = { k: k, l: l };
    }
    return sel.l;
  }
  function mini(ev, i) {
    var w = whenOf(ev), km = ev.distance != null ? (Math.round(ev.distance * 10) / 10).toString().replace(".", ",") + " km" : "";
    return '<button type="button" class="nv-aff nv-min" data-ev="' + esc(ev.id) + '" data-src="' + esc(ev.source || "") + '"><span class="thumb"><img alt="" decoding="async" referrerpolicy="no-referrer"' + (i > 1 ? ' loading="lazy"' : "") + ' src="' + esc(ev.photo) + '"></span><span class="nv-top">' + (w.pill ? '<span class="nv-when">' + esc(w.pill) + "</span>" : "") + '</span><span class="info"><span class="cat">' + esc(ev.category) + '</span><span class="title">' + esc(WzSelection.titre(ev)) + '</span><span class="nv-l">' + ic("pin", 15) + "<span>" + esc([String(ev.place || "").split(",")[0], km].filter(Boolean).join(" · ")) + "</span></span>" + (ev.photoCredit ? '<span class="nv-k">📷 ' + esc(ev.photoCredit) + "</span>" : "") + "</span></button>";
  }
  window.__nvMini = mini; window.__nvForme = shape;   // aussi pour le bas de la fiche (fiche.js)
  // les cartes choisies par le robot (premieres-cartes.js pour Paris, premieres-villes.js ailleurs), montrées en attendant le calendrier complet, 20 s au plus. Seulement
  // pour « Ce soir » (ou avant que ce moment soit choisi tout seul, voir openOnTonight) sans filtre, recherche ni position ; celle qui manque dans les sorties reçues (annulée, retirée, doublon) s'en va, les autres ne bougent pas.
  var teteFinie = false;
  function tete(p) {
    var t = window.__wzTete, s = S(); if (!t || teteFinie) return null;
    if (window.__wzCalendrier === t.ville || Date.now() - t.quand > 20000 || s.city !== t.ville || t.jour !== window.__wzIsoDay(0)) { teteFinie = true; return null; }
    if (p !== t.p && (p || opened) || s.userPos || (s.selectedCategories && s.selectedCategories.size) || s.selectedArrondissement || query()) return null;
    if (window.__wzSortiesLa && !t.vu) { t.vu = true; t.l = t.l.filter(function (e) { return evOf(e.id); }); if (t.l.length < 2) { teteFinie = true; return null; } }
    // ailleurs qu'à Paris, toutes les sorties du moment sont déjà là : le choix habituel reprend, en gardant ces cartes devant et en complétant la rangée
    if (t.vu && opened && t.ville !== "paris") { teteFinie = true; return null; }
    return t.l.filter(function (e) { return !bad[e.id]; });
  }
  window.__nvTete = function () { sync(); };
  // carte touchée avant l'arrivée des sorties : elle s'enfonce tout de suite, et sa fiche s'ouvre dès qu'elle est là (6 s au plus)
  function ouvrir(b) {
    var id = b.getAttribute("data-ev"), t = window.__wzTete, fin = Date.now() + 6000; if (evOf(id) || !t || !t.l.some(function (e) { return e.id === id; })) return openDetail(id);
    if (ouvrir.id) { ouvrir.id = id; return; }
    ouvrir.id = id; b.classList.add("nv-att"); b.setAttribute("aria-busy", "true");
    (function voir() {
      if (evOf(ouvrir.id) || Date.now() > fin) { id = ouvrir.id; ouvrir.id = ""; $$(".nv-att").forEach(function (x) { x.classList.remove("nv-att"); x.removeAttribute("aria-busy"); }); if (evOf(id)) openDetail(id); return; }
      setTimeout(voir, 60);
    })();
  }
  var VIDES = '<i class="nv-aff nv-min nv-sk"></i><i class="nv-aff nv-min nv-sk"></i>';
  // le moment (« ce soir », « aujourd'hui »…) ne dépend que des sorties : dès qu'elles sont là, on le choisit, sans attendre les lieux et les bars de la ville
  // (50 Ko de plus : sur un téléphone lent, la première photo attendait près d'une seconde pour rien). Pour annuler : remplacer charge() par window.__wzDataLoading.
  function charge() { return !!window.__wzDataLoading && !(window.__wzSortiesLa && !S().userPos && !enRoute()); }
  function enRoute() { return !!(window.__wzEnRoute && window.__wzEnRoute(S().city)); }   // sorties de la ville pas encore reçues (data-loader.js)
  // jamais une sortie complète, annulée ou reportée, même quand la rangée reprend les cartes de la liste (à Lons, le 31/12 : « Bal Réveillon : Complet »)
  function digne(e) { return !!e && (!window.WzSelection || WzSelection.note(e, "") !== null); }
  function strip(p) {
    var prets = tete(p); if (prets && prets.length >= 2) { var tp = window.__wzTete.p; strip.lieu = S().city + "|" + tp; retenir(tp, prets); if (window.__wzTete.b) suivantes = { k: strip.lieu, ids: montrees.ids }; return poser(tp, prets.map(mini).join(""), window.__wzTete.b && " bientôt"); }   // b : peu de sorties pour ce moment, le robot a pris les plus belles à venir
    // changement de ville : cases vides, pas les deux ou trois sorties saisies à la main, remplacées une seconde plus tard
    // (31/12/2026 : à l'ouverture aussi, et tant que le moment, « ce soir » ou « demain », n'est pas choisi ; à Gap et à Alençon, des dates lointaines passaient avant celles du jour)
    // autour d'une commune proche de Paris, le premier paquet de Paris ne compte pas : on attend le bon rayon
    if (S().userPos && enRoute() || !window.__wzPremieres && (enRoute() || !p && !opened && charge())) { strip.lieu = S().city + "|" + p; return poser(p, VIDES); }
    var choix = best(p), lieu = S().city + "|" + p;
    // « bientôt » déjà à l'écran quand d'autres sorties du moment arrivent (Rennes, Rouen, 01/01/2027, 3 s après l'ouverture) : les deux cartes vues restent, les nouvelles passent derrière
    var vues = strip.lieu === lieu && suivantes.k === lieu && $(".nv-min[data-ev]", mq) ? bientot(p, lieu) : [];
    if (vues.length > 1) { var tete2 = vues.slice(0, 2); return poser(p, tete2.concat((choix || []).concat(vues).filter(function (e, i, t) { return ![].concat(tete2, t.slice(0, i)).some(function (g) { return g.id === e.id; }); })).slice(0, 8).map(mini).join(""), " bientôt"); }
    if (choix && choix.length >= 2) { strip.lieu = lieu; return poser(p, retenir(p, choix).map(mini).join("")); }
    // cartes de la liste : seulement celles de la ville et du moment choisis (jamais celles de Paris sous « Lyon », ni 16 h sous « ce soir »)
    var cb = lieu + "|" + allEvents().length + "|" + query(), bons = strip.cb === cb ? strip.bons : {};
    if (strip.cb !== cb) { try { baseVisibleEvents().forEach(function (e) { if (matchesPeriod(e, p || null) && (/^\d{4}-/.test(p || "") || !window.WzSelection || !WzSelection.passee(e))) bons[e.id] = 1; }); } catch (e) {} strip.cb = cb; strip.bons = bons; }
    // image d'ambiance ou photo de la commune : écartée sans attendre que sa mention soit posée (à Digne et à Tarbes, la rangée venait et repartait)
    var list = $$("#event-list .event-card.nv-aff:not(.event-card--place):not(.nv-dess)").filter(function (c) { return bons[c.dataset.id] && digne(evOf(c.dataset.id)) && !$(".wz-amb-tag", c) && !(window.__wzMentionnee && window.__wzMentionnee(($(".thumb img", c) || c).getAttribute("src"))) && !bad[c.dataset.id] && !/llustration/.test($(".info", c).textContent); });
    list = vary(list);
    // mêmes cartes, même place : dans une petite ville, la sélection et la liste se relaient (Épernay échangeait ses deux cartes)
    // une carte déjà montrée reste, même si la liste refaite ne l'a plus dans ses premières (Bettancourt-la-Longue, 31/12), tant que sa sortie est toujours là
    var cartes = list.map(function (c) { return [c.dataset.id, carteDe, c]; });
    if (montrees.k === memeVue(p)) {
      var gard = montrees.ids.filter(function (id) { return bons[id] && !bad[id] && digne(evOf(id)) && evOf(id).photo; }), vieux = strip.html || {};
      cartes = gard.map(function (id) { return cartes.filter(function (x) { return x[0] === id; })[0] || [id, function (c, i) { return vieux[id] || mini(evOf(id), i); }]; }).concat(cartes.filter(function (x) { return gard.indexOf(x[0]) < 0; })).slice(0, 8);
    }
    if (cartes.length < 2) {
      if (!window.__wzDataLoading && ($("#event-list .event-card") || S().userPos && !Object.keys(bons).length)) {   // commune sans aucune sortie : pas de cases vides pour toujours
        // les sorties viennent d'arriver, la liste n'est pas encore redessinée : on garde les cases vides un instant, au lieu de retirer la rangée pour la remettre
        // (seulement si deux de ces sorties au moins ont une vraie photo ; sinon elle part tout de suite, avant d'être vue)
        if (!$(".nv-min[data-ev]", mq) && !strip.rien && baseVisibleEvents().filter(function (e) { return bons[e.id] && !e.isPlace && digne(e) && !(window.__wzMentionnee && window.__wzMentionnee(e.photo)); }).length > 1) { strip.rien = Date.now(); setTimeout(sync, 750); }
        // liste pas encore refaite (téléphone lent) : on attend encore un peu, 3 s au plus
        var enPlace = $$("#event-list .event-card").filter(function (c) { return bons[c.dataset.id]; }).length < Math.min(8, Object.keys(bons).filter(function (id) { return !(evOf(id) || {}).isPlace; }).length) ? 3000 : 700;
        if (strip.rien && Date.now() - strip.rien <= enPlace) return void (enPlace > 700 && setTimeout(sync, 400));
        var b = bientot(p, lieu); if (b.length > 1) { strip.lieu = lieu; return poser(p, b.map(mini).join(""), " bientôt"); }
        mq.hidden = true;
      }
      else if (strip.lieu !== lieu) { strip.lieu = lieu; poser(p, VIDES); }   // en attendant : cases vides
      return;
    }
    strip.lieu = lieu; retenir(p, cartes.map(function (x) { return { id: x[0] }; })); strip.html = {};
    poser(p, cartes.map(function (x, i) { return (strip.html[x[0]] = x[1](x[2], i)); }).join(""));
  }
  // moins de deux sorties à montrer pour ce moment (Calais, Reims, Albi…) : les plus belles des 30 jours à venir, sous « À ne pas manquer bientôt », avec leur date.
  // Avant, la rangée se repliait sous les yeux. Pas avec un filtre, une recherche ou un jour précis.
  var suivantes = { k: "", ids: [] };
  function bientot(p, lieu) {
    var s = S(); if (p && !/^(today|tomorrow|wz-tonight|wz-weekend)$/.test(p) || !window.WzSelection || query() || s.selectedArrondissement || (s.selectedCategories && s.selectedCategories.size)) return [];
    try {
      var fin = window.__wzIsoDay(30), tous = baseVisibleEvents().filter(function (e) { return !bad[e.id] && !e.isPlace && e.photo && e.date <= fin && digne(e) && !WzSelection.passee(e) && !(window.__wzMentionnee && window.__wzMentionnee(e.photo)); }), par = {};
      tous.forEach(function (e) { par[e.id] = e; });
      // les cartes préparées par le robot restent devant ; une sortie de plusieurs jours garde la date du robot tant que ongoing-events.js ne l'a pas remise au jour
      var D = window.__wzIsoDay(0), T = window.__wzTete, sienne = function (id) { var e = par[id]; return e && e.date >= D ? e : T && T.ville === s.city && T.jour === D && !bad[id] && evOf(id) ? T.l.filter(function (x) { return x.id === id; })[0] : null; };
      var dejaLa = suivantes.k === lieu ? suivantes.ids : montrees.k === memeVue(p) ? montrees.ids : [], gard = dejaLa.length ? dejaLa.map(sienne).filter(Boolean) : tous.filter(function (e) { return matchesPeriod(e, p || null); }).slice(0, 1);
      var l = gard.concat(WzSelection.choisir(tous, null, 8).filter(function (e) { return !gard.some(function (g) { return g.id === e.id; }); })).slice(0, 8);
      suivantes = { k: lieu, ids: l.map(function (e) { return e.id; }) }; return l;
    } catch (e) { return []; }
  }
  function carteDe(c, i) {
    var k = $(".info > div[style]:not(.cat)", c), x = function (s) { var e = $(s, c); return e ? e.innerHTML : ""; }, w = $(".nv-when", c);
      return '<button type="button" class="nv-aff nv-min" data-ev="' + esc(c.dataset.id) + '" data-src="' + esc(c.dataset.src) + '"><span class="thumb"><img alt="" decoding="async" referrerpolicy="no-referrer"' + (i > 1 ? ' loading="lazy"' : "") + ' src="' + esc($(".thumb img", c).getAttribute("src")) + '"></span><span class="nv-top">' + (w ? w.outerHTML : "") + '</span><span class="info"><span class="cat">' + x(".cat") + '</span><span class="title">' + x(".title") + '</span><span class="nv-l">' + x(".nv-l") + "</span>" + (k ? '<span class="nv-k">' + k.innerHTML + "</span>" : "") + "</span></button>";
  }
  function poser(p, html, quand) {
    mq.hidden = false; if (html !== VIDES) strip.rien = 0;
    setText($("b", mq), "À ne pas manquer" + (quand || { today: " aujourd’hui", "wz-tonight": " ce soir", tomorrow: " demain", "wz-weekend": " ce week-end" }[p] || ""));
    if (setHTML($(".nv-mqr", mq), html)) $$(".nv-min", mq).forEach(function (b) {
      var im = $("img", b); if (!im) return; if (im.complete) shape(im, b); else im.addEventListener("load", function () { shape(im, b); }, { once: true });
    });
  }
  mq.addEventListener("error", function (e) { var b = e.target.closest && e.target.closest(".nv-min"); if (b) { bad[b.dataset.ev] = 1; b.hidden = true; } }, true);

  // ---------- actions ----------
  function redraw() { try { renderCategoryChips(); } catch (e) {} renderDiscover(); }
  function setPeriod(k) {
    var s = S(); if (!s) return;
    if (k === "cal") { if (window.__wzOpenCalendar) window.__wzOpenCalendar(); return; }
    if (k && (s.selectedPeriod || "") !== k) press('#wz-chips [data-key="' + k + '"]');   // le vrai bouton du site
    else if (!k && s.selectedPeriod) { s.selectedPeriod = null; renderDiscover(); }
  }
  // bouton touché avant que sa fonction soit là (téléphone lent, première seconde) : il s'enfonce, et l'écran s'ouvre dès qu'elle arrive, 8 s au plus.
  // Avant, le toucher était perdu (01/01/2027 : ville, amis, Surprends-moi). Un autre bouton touché entre-temps l'emporte.
  function quand(b, la, f) {
    var n = quand.n = (quand.n || 0) + 1, fin = Date.now() + 8000, attend = false; quand.b = b;
    (function voir() {
      var ok = la(), suite = n === quand.n && !ok && Date.now() < fin;
      if (suite && !attend && b) { attend = true; b.classList.add("nv-att"); b.setAttribute("aria-busy", "true"); }
      if (suite) return void setTimeout(voir, 60);
      if (attend && (n === quand.n || quand.b !== b)) { b.classList.remove("nv-att"); b.removeAttribute("aria-busy"); }
      if (ok && n === quand.n) f();
    })();
  }
  var A = {
    top: function () { window.scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }); },
    explore: function () { scrollToEl(noCity() ? host : xhead); },
    city: function (b) { if (noCity()) { var i = $("#wz-city-q") || $("#city-search-input"); if (i && i.offsetHeight) i.focus(); else A.top(); } else quand(b, function () { if (!$("#wz-searchbar") && window.__wzBarreVille) try { window.__wzBarreVille(); } catch (e) {} return $("#wz-searchbar"); }, function () { press("#wz-searchbar"); }); },
    wishes: function () { if (window.__questOpen) window.__questOpen(); },
    carnet: function () { if (window.__renderSouvenirsScreen) window.__renderSouvenirsScreen(); },
    create: function () { if (!press("#wz-ce .ce-card") && window.__wzSoireeStartCreate) window.__wzSoireeStartCreate(); },
    mine: function () { press("#wz-ce .ce-mine"); },
    favs: function () { showView("favorites"); },
    friends: function (b) { var h = $("#btn-friends-header"); if (h && !h.dataset.bound && window.__wzPlusTard) window.__wzPlusTard(); quand(b, function () { return h && h.dataset.bound; }, function () { press("#btn-friends-header"); }); },
    account: function () { press("#btn-account"); },
    suggest: function () { showView("publish"); },
    whazupeurs: function () { if (window.__wzWhazupeurs) window.__wzWhazupeurs(); },
    surprise: function (b) { var r = b.getBoundingClientRect(); if (!window.__wzEnveloppe) confetti(r.left + r.width / 2, r.top + r.height / 2); quand(b, function () { return window.__wzEnveloppe && window.__wzSurpriseOpen && $("#sc-surprise"); }, function () { press("#sc-surprise"); }); },
    near: function () { if (typeof __nearMeShow === "function") __nearMeShow(); },
    news: function () { press("#sc-new"); },
    photo: function () { press("#wz-nav .wz-cam"); },
    trip: function () { press("#sejour-btn"); },
    about: function () { var c = $("#city-info"); if (c && !c.classList.contains("wz-open")) press("#wz-ci-toggle"); scrollToEl(town); },
    thu: function () { press("#wz-wk .wk-go"); },
    "thu-no": function () { press("#wz-wk .wk-no"); },
    noel: function () { press("#wz-nl"); },
    nye: function () { press("#wz-ny"); },
    mail: function () { press("#btn-newsletter"); },
    back: function () { press("#btn-discover-back"); },
    reset: function () {
      var s = S(); s.selectedPeriod = null; s.selectedCategories = new Set(); s.selectedArrondissement = null;
      var b = $("#free-search-box"); $("#nv-q").value = ""; avant = undefined; if (b && query()) { b.value = ""; b.dispatchEvent(new Event("input", { bubbles: true })); }
      redraw();
    },
    theme: function (b) { var d = document.documentElement, on = d.getAttribute("data-nv") !== "dark"; if (on) d.setAttribute("data-nv", "dark"); else d.removeAttribute("data-nv"); b.setAttribute("aria-pressed", String(on)); }
  };
  // la barre du haut est la même sur tous les écrans : ces boutons ramènent d'abord à l'accueil
  ["top", "explore", "city"].forEach(function (k) { var f = A[k]; A[k] = function (t) { if (host.classList.contains("hidden")) { showView("discover"); if (k === "top") return; } f(t); }; });
  window.addEventListener("click", function (e) { if (e.isTrusted) quand.n = (quand.n || 0) + 1; }, true);   // un nouveau toucher annule celui qui attendait
  // barre du bas : « Mon carnet » et « Photo souvenir » reçoivent leur fonction de souvenirs.js, chargé après l'accueil
  var bas = $("#nav-carnet-btn"); bas = bas && bas.parentNode;
  if (bas) bas.addEventListener("click", function (e) {
    var b = e.target.closest("#nav-carnet-btn,.wz-cam"); if (!b) return;
    var la = b.id ? function () { return b.dataset.bound; } : function () { return $("#souvenir-fab"); };
    if (la()) return;
    if (window.__wzPlusTard) window.__wzPlusTard();
    quand(b, la, function () { b.click(); });
  }, true);
  // le bouton touché change tout de suite ; la liste (jusqu'à 0,8 s de calcul à Paris sur un téléphone lent) suit, une fois l'écran repeint
  function repond(b, on) { [].forEach.call(b.parentNode.children, function (x) { if (x.hasAttribute("aria-pressed")) x.setAttribute("aria-pressed", String(x === on)); }); }
  function apresEcran(f) { var fait = 0, go = function () { if (!fait) { fait = 1; f(); setTimeout(sync, 60); } }; requestAnimationFrame(function () { setTimeout(go, 0); }); setTimeout(go, 200); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-nv],[data-when],[data-cat],[data-ev],#nv-more"); if (!t || !(host.contains(t) || head.contains(t))) return;
    if (t === more) { document.body.classList.remove("nv-short"); more.hidden = true; return; }
    if (t.hasAttribute("data-when")) {
      if (t.closest("#nv-hero")) { var w = t.getAttribute("data-when"); if (w === "cal") setPeriod(w); else { repond(t, t); return apresEcran(function () { setPeriod(w); }); } }
    }
    else if (t.hasAttribute("data-ev")) ouvrir(t);
    else if (t.hasAttribute("data-cat") && t.closest(".nv-chips")) {
      var c = t.getAttribute("data-cat");
      var b = cats()[+c]; repond(t, c === "all" || t.getAttribute("aria-pressed") === "true" ? t.parentNode.querySelector('[data-cat="all"]') : t);
      t.parentNode.__h = "";   // redessinée ensuite d'après le vrai choix
      return apresEcran(function () { if (c === "all") { S().selectedCategories = new Set(); redraw(); } else if (b) b.click(); });
    } else { var a = A[t.getAttribute("data-nv")]; if (a) a(t); }
    setTimeout(sync, 60);
  });
  // recherche : la vraie case du site fait le travail
  var typing = null;
  var avant;   // la date choisie avant de chercher, remise quand la case est vidée
  // ligne sous la case : des idées quand elle est vide, sinon ce que la recherche a compris et le bouton vers les résultats
  var sug = $(".nv-sug", hero), IDEES = ["Concert ce soir", "Gratuit ce week-end", "Avec les enfants", "Expo", "Humour"], sugOn = false, sugH = "";
  if (window.__wzIsoDay && window.__wzIsoDay(0).slice(5) >= "12-15") IDEES.splice(2, 0, "Nouvel An");
  function suggest() {
    var v = $("#nv-q").value.trim(), R = window.WzRecherche, h = "";
    if (!v) h = sugOn ? IDEES.map(function (t) { return '<button type="button" class="nv-si">' + t + "</button>"; }).join("") : "";
    else if (R && query() === v) {
      var r = R.lire(v), p = S().selectedPeriod, n = countPeriod(p), b = [], tot = function (x) { return x + " sortie" + (x > 1 ? "s" : ""); };
      if (r.ville) b.push('<button type="button" class="nv-sv" data-ville="' + esc(r.ville.cle) + '">Chercher ' + esc(at(r.ville.nom)) + "</button>");
      if (n) b.push('<button type="button" class="nv-sgo">Voir ' + (n > 1 ? "les " : "") + (n > 1 ? tot(n.toLocaleString("fr-FR")).replace(/sortie$/, "sorties") : "la sortie") + " ↓</button>");
      else if (!window.__wzDataLoading && !r.ville) { var j = p === "wz-tonight" ? countPeriod("today") : 0, k = p && !j ? countPeriod(null) : 0; if (j) b.push('<button type="button" class="nv-stt" data-p="today">Voir ' + tot(j) + " aujourd’hui</button>"); if (k) b.push('<button type="button" class="nv-stt">Voir ' + tot(k) + " à d’autres dates</button>"); }
      h = "<span>" + (n || window.__wzDataLoading ? esc(R.dire(r) || "Toutes les sorties") : "Rien trouvé " + esc(where()) + (r.ville ? "." : " : " + esc(R.dire(r)))) + "</span>" + b.join("");
    }
    if (h !== sugH) { sugH = h; sug.innerHTML = h; sug.hidden = !h; }
  }
  sug.addEventListener("mousedown", function (e) { e.preventDefault(); });
  sug.addEventListener("click", function (e) {
    var b = e.target.closest("button"), i = $("#nv-q"); if (!b) return;
    if (b.className === "nv-si") { i.value = b.textContent; i.dispatchEvent(new Event("input", { bubbles: true })); i.blur(); }
    else if (b.className === "nv-sgo") { i.blur(); setTimeout(function () { scrollToEl(xhead); }, 120); }
    else if (b.className === "nv-stt") { S().selectedPeriod = b.getAttribute("data-p"); redraw(); setTimeout(function () { sync(); suggest(); scrollToEl(xhead); }, 60); }
    else if (b.className === "nv-sv") {
      var s = S(), r = window.WzRecherche.lire(i.value); s.city = b.getAttribute("data-ville"); s.userPos = null; s.selectedArrondissement = null; avant = null;
      i.blur(); window.__wzQuerySig = undefined; __searchQuery = ""; s.selectedPeriod = null; redraw(); sync(); i.value = r.ville.sans; i.dispatchEvent(new Event("input", { bubbles: true }));
      if (window.__wzEnsureData) Promise.resolve(window.__wzEnsureData()).then(function () { renderDiscover(); sync(); suggest(); }).catch(function () {});
    }
  });
  $("#nv-q").addEventListener("focus", function () { sugOn = true; suggest(); });
  $("#nv-q").addEventListener("blur", function () { setTimeout(function () { sugOn = false; suggest(); }, 150); });
  $("#nv-q").addEventListener("input", function () {
    var v = this.value; clearTimeout(typing); if (!v.trim()) suggest();
    typing = setTimeout(function () {
      var b = $("#free-search-box"), s = S(); if (!b) return;
      // la date de la phrase (« demain »), sinon toutes les dates, comme dans la maquette
      if (v.trim()) { if (avant === undefined) avant = s.selectedPeriod || null; s.selectedPeriod = window.WzRecherche ? window.WzRecherche.lire(v.trim()).p : null; }
      else if (avant !== undefined) { s.selectedPeriod = avant; avant = undefined; }
      b.value = v; b.dispatchEvent(new Event("input", { bubbles: true })); sync(); suggest();
    }, 220);
  });
  $("#nv-q").addEventListener("keydown", function (e) { if (e.key === "Enter") { this.blur(); setTimeout(function () { scrollToEl(xhead); }, 260); } });
  document.addEventListener("keydown", function (e) { if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k" && !host.classList.contains("hidden") && !noCity()) { e.preventDefault(); A.top(); $("#nv-q").focus({ preventScroll: true }); } });

  // ---------- confettis (créés seulement au clic) ----------
  function confetti(x, y) {
    if (calm.matches) return;
    var c = document.createElement("canvas"), g = c.getContext("2d"), col = ["#FF6B57", "#E84393", "#5B5CF0", "#FFC857", "#4CC79B"], a = [];
    c.className = "nv-fx"; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    for (var i = 0; i < (small.matches ? 60 : 110); i++) { var r = Math.random() * 6.28, v = 4 + Math.random() * 9; a.push({ x: x, y: y, u: Math.cos(r) * v, v: Math.sin(r) * v - 6, r: r, w: (Math.random() - .5) * .4, s: 5 + Math.random() * 7, c: col[i % 5], l: 70 + Math.random() * 40 }); }
    (function loop() {
      g.clearRect(0, 0, c.width, c.height); a = a.filter(function (p) { return p.l > 0; });
      a.forEach(function (p) { p.v += .28; p.u *= .99; p.x += p.u; p.y += p.v; p.r += p.w; p.l--; g.save(); g.globalAlpha = Math.min(1, p.l / 30); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); });
      if (a.length) requestAnimationFrame(loop); else c.remove();
    })();
  }

  // ---------- inclinaison et bouton aimanté : souris seulement, jamais si « réduire les animations » ----------
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var cur = null, ev = null, tick = 0;
    var off = function () { if (cur) { cur.style.removeProperty("transform"); cur = null; } };
    host.addEventListener("mousemove", function (e) {
      if (calm.matches) return off(); ev = e; if (tick) return;
      tick = requestAnimationFrame(function () {
        tick = 0; var c = ev.target.closest && ev.target.closest(".event-card,[data-mag]"); if (c !== cur) off(); if (!c) return; cur = c;
        var r = c.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
        c.style.setProperty("transform", c.hasAttribute("data-mag") ? "translate(" + (x - .5) * 12 + "px," + ((y - .5) * 8 - 2) + "px)" : "perspective(900px) rotateX(" + (.5 - y) * 6 + "deg) rotateY(" + (x - .5) * 8 + "deg) translateY(-5px)", "important");
        c.style.setProperty("--mx", x * 100 + "%"); c.style.setProperty("--my", y * 100 + "%");
      });
    }, { passive: true });
    host.addEventListener("mouseleave", off);
  }

  // ---------- branchement ----------
  // premier affichage d'une ville : « Ce soir » s'il y a assez de sorties, sinon aujourd'hui, demain, le week-end, sinon toutes les dates
  var opened = false;
  function openOnTonight() {
    var s = S(); if (opened || !s || noCity() || !ready()) return;
    if (window.__wzCityPending && window.__wzCityPending()) return;   // visiteur qui revient : fast-open.js remet sa ville et efface le moment choisi ; avant, « Ce soir » sautait une fois sur deux
    if (s.selectedPeriod || query() || (s.selectedCategories && s.selectedCategories.size)) { opened = true; return; }
    // des cartes choisies par le robot sont à l'écran : la page s'ouvre sur leur moment, elles ne changent pas
    var r = window.__wzTete, deja = r && r.ville === s.city && r.l.length > 1 && !s.userPos && r.jour === window.__wzIsoDay(0) && chipN(r.p) >= 3 ? r.p : "";
    var k = deja || (chipN("wz-tonight") >= 6 ? "wz-tonight" : charge() ? "" : ["today", "tomorrow", "wz-weekend"].filter(function (x) { return chipN(x) >= 6; })[0] ||   // soir calme : le moment le mieux rempli
      ["wz-tonight", "wz-weekend"].filter(function (x) { return chipN(x) >= 3; })[0] || "-");
    if (!k) return; opened = true;
    if (k !== "-") { s.selectedPeriod = k; renderDiscover(); }
  }
  document.addEventListener("pointerdown", function (e) { if (e.target.closest && e.target.closest(".nv-seg,.nv-chips,.nv-field")) opened = true; }, true);
  document.body.classList.add("nv-short");
  var t = 0;
  function later() { if (!t) t = setTimeout(function () { t = 0; run(); }, 60); }
  function run() { try { document.body.classList.remove("wz-lc"); openOnTonight(); hearts(); posters(); sync(); } catch (e) { console.error("Nouveau design", e); } }
  var lists = [$("#event-list"), $("#event-list-featured"), $("#home-category-quickbar"), $("#wz-chips")].filter(Boolean);
  // Liste refaite (nouvelles sorties arrivées) : les cartes déjà vues ne rejouent pas leur apparition et sont habillées avant d'être dessinées.
  // Avant, tout l'écran pâlissait puis revenait, parfois pendant que le visiteur défilait.
  var vues = {}, bouge = false;
  function refaite() {
    try {
      var c = $$("#event-list .event-card");
      c.forEach(function (x) { if (vues[x.dataset.id]) x.classList.add("nv-deja"); vues[x.dataset.id] = 1; });
      posters();
      if (bouge) proches(c);
    } catch (e) {}
    later();
  }
  // dès que le visiteur défile, les photos des premières cartes partent sans attendre d'arriver à l'écran
  function proches(c) { c.slice(0, small.matches ? 6 : 12).forEach(function (x) { var i = $(".thumb img", x); if (i && i.loading === "lazy") i.loading = "eager"; }); }
  window.addEventListener("scroll", function () { if (bouge || window.scrollY < 20) return; bouge = true; proches($$("#event-list .event-card")); }, { passive: true });
  // cartes encore cachées derrière « Voir plus de sorties » : data-loader.js ne les voit pas venir, et la première restait sans photo plus d'une seconde
  // après le toucher (vidéo d'Eric, iPhone 17, 2/01/2027). Les cinq premières partent quand le bouton approche de l'écran. Pour annuler : retirer ce bloc
  if (window.IntersectionObserver && !(navigator.connection && navigator.connection.saveData)) new IntersectionObserver(function (l) {
    if (bouge && l[l.length - 1].isIntersecting) $$("#event-list .event-card").filter(function (c) { return !c.offsetParent; }).slice(0, 5).forEach(function (c) { var i = $(".thumb img", c); if (i && i.loading === "lazy") i.loading = "eager"; });
  }, { rootMargin: "900px 0px" }).observe(more);
  var mo = new MutationObserver(refaite); lists.forEach(function (l) { mo.observe(l, { childList: true }); });
  setInterval(function () { if (document.hidden) return; if (!host.classList.contains("hidden")) run(); else try { posters(); } catch (e) {} }, 1000);
  // rangée des dates : le fondu de droite disparaît quand on est au bout ; le choix en cours reste visible
  var seg = $(".nv-seg", hero);
  seg.addEventListener("scroll", function () { seg.classList.toggle("nv-end", seg.scrollLeft + seg.clientWidth > seg.scrollWidth - 8); }, { passive: true });
  new MutationObserver(function () { if (!host.classList.contains("hidden")) { repaintHearts(); later(); } }).observe(host, { attributes: true, attributeFilter: ["class"] });
  run();

  // ---------- fiche : la raison d'y aller sous le titre, et une barre d'action toujours visible (téléphone) ----------
  (function () {
    var vd = $("#view-detail"), title = $("#detail-title"); if (!vd || !title || typeof openDetail !== "function") return;
    var pq = el("p", "nv-pq", ""); pq.hidden = true; title.parentNode.insertBefore(pq, title.nextSibling);
    var bar = el("div", "nv-fb",
      '<button type="button" data-fb="btn-favorite" aria-label="Favori" aria-pressed="false">' + ic("heart", 24) + "</button>" +
      '<button type="button" data-fb="btn-share" aria-label="Partager">' + ic("send", 23) + "</button>" +
      '<button type="button" class="nv-big nv-coral" data-fb="btn-itinerary">J’y vais</button>');
    vd.appendChild(bar);
    bar.addEventListener("click", function (e) { var b = e.target.closest("[data-fb]"), t = b && document.getElementById(b.getAttribute("data-fb")); if (t) t.click(); if (b && b.getAttribute("data-fb") === "btn-itinerary") noterSortie(findEventById(state.currentEventId)); });
    // « J'y vais » : la sortie attend dans le carnet, sur ce téléphone seulement (surprise.js, qui arrive parfois un peu après)
    function noterSortie(ev) { var n = 0; (function f() { var s = window.__wzSurpriseSuivi; if (s) s.noter(ev); else if (++n < 30) setTimeout(f, 400); })(); }
    // la hauteur suit l'image : une affiche en hauteur est grande, une photo en largeur n'a plus de bandes floues
    var hero = $("#detail-hero");
    function fit(im) { if (im && im.naturalWidth > 1 && im.parentNode === hero) hero.style.setProperty("--hh", "calc(" + Math.min(135, Math.max(56, 100 * im.naturalHeight / im.naturalWidth)).toFixed(1) + "vw + 28px)"); }
    if (hero) hero.addEventListener("load", function (e) { if (e.target.tagName === "IMG") fit(e.target); }, true);
    // prix inconnu : dire où le demander (page de la sortie, sinon téléphone de l'organisateur), sans jamais en écrire un
    function prixOu(pr, ev) {
      var t = pr.textContent.trim(), u = null, tel = String(ev && ev.phone || "").split(/[\/,;]/)[0].replace(/[^\d+]/g, "");
      if (!ev || !/^(Prix à vérifier avec l’organisateur|Billetterie en ligne)$/.test(t)) return;
      pr.textContent = "Prix à vérifier avec l’organisateur"; var billets = !!ev.billetterie || t !== pr.textContent;   // Ticketmaster : son lien est la billetterie
      try { u = new URL(ev.billetterie || ev.link); if (!/^https?:$/.test(u.protocol)) u = null; } catch (e) { u = null; }
      if (!u && !/^\+?\d{10,13}$/.test(tel)) return;
      var a = document.createElement("a"); a.className = "nv-prix-ou";
      if (u) { a.href = u.href; a.target = "_blank"; a.rel = "noopener"; a.textContent = billets ? "voir la billetterie" : "voir le site"; }
      else { a.href = "tel:" + tel; a.textContent = "appeler"; }
      pr.textContent += "\u00a0: "; pr.appendChild(a);
    }
    var base = openDetail;
    var w = function (id) {
      if (hero) hero.style.removeProperty("--hh");
      var r = base.apply(this, arguments);
      try {
        window.__wzFicheVue = true; fit($("#detail-hero > img"));
        var ev = findEventById(id), hi = $("#detail-hero > img");
        // sortie sans photo : la même image Whazup que dans la liste
        if (ev && !ev.isPlace && hi && /^data:image\/svg/.test(hi.getAttribute("src") || "")) { hero.classList.add("nv-dess-f"); hero.insertAdjacentHTML("beforeend", dessin(ev.category)); }
        var y = ev && window.__wzPourquoi ? window.__wzPourquoi(ev) : "";
        title.textContent = title.textContent.replace(/ ([!?:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"); pq.textContent = y; pq.hidden = !y;
        bar.firstChild.setAttribute("aria-pressed", String(!!ev && setHasEvent(state.favorites, ev)));
        // fiche ouverte dans les premières secondes : le texte arrive un peu après, on l'ajoute dès qu'il est là
        if (ev && !ev.description) { var n = 0, t = setInterval(function () { var e2 = state.currentEventId === ev.id && !vd.classList.contains("hidden") ? findEventById(ev.id) : null; if (e2 && e2.description) $("#detail-desc").textContent = e2.description; if (!e2 || e2.description || ++n > 30) clearInterval(t); }, 700); }
        var pr = $("#detail-price"); if (pr && /^(Voir sur place|Non précisé)$/.test(pr.textContent.trim())) pr.textContent = ev && ev.isPlace ? "Prix : voir sur place" : "Prix à vérifier avec l’organisateur";   // mots choisis par Eric
        if (pr && !(ev && ev.isPlace)) prixOu(pr, ev);
        // l'organisateur a écrit « complet » dans le titre : on le dit clairement, avant le prix et « J'y vais »
        var cp = $("#nv-complet"), plein = ev && !ev.isPlace && window.WzSelection && WzSelection.complet(ev);
        if (plein && !cp) { cp = document.createElement("p"); cp.id = "nv-complet"; cp.textContent = "Complet, selon l’organisateur. Vérifie avant de te déplacer : une place peut se libérer."; title.parentNode.insertBefore(cp, title.nextSibling); }
        if (cp) cp.hidden = !plein;
        // un marché n'a pas de billet d'entrée : « Prix à vérifier » n'y veut rien dire, on ne l'écrit pas
        if (pr) pr.style.display = ev && ev.category === "Marché" && /^Prix à vérifier/.test(pr.textContent) ? "none" : "";
      } catch (e) {}
      return r;
    };
    for (var k in base) w[k] = base[k];
    openDetail = w;   // eslint-disable-line no-global-assign
  })();
})();
