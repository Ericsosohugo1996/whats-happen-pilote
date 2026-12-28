// Whazup — « Mes favoris » : les sorties gardées, rangées par date, avec la prochaine en premier.
// - les favoris d'une autre ville réapparaissent (lus dans leur page de partage sorties/e/<id>.html ; rien de plus n'est enregistré) ;
// - un cœur sur chaque carte pour retirer (ou remettre) ;
// - page vide : un bouton et de vraies idées de sorties, au lieu d'une phrase seule.
// À placer APRÈS nouveau.js. POUR ANNULER : retirer la ligne <script src="nouveau/favoris.js"> dans index.html (l'ancienne page revient).
(function () {
  "use strict";
  var vue = document.getElementById("view-favorites"), liste = document.getElementById("favorites-list"), ancienVide = document.getElementById("favorites-empty"), titre = vue && vue.querySelector(".favorites-title");
  if (!vue || !liste || !titre || typeof renderFavorites !== "function" || typeof eventCardHTML !== "function") return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var sous = document.createElement("p"), vide = document.createElement("div"), note = document.createElement("p"), LOIN = {}, tour = 0, attente = 0, essais = 0;
  sous.id = "nv-fav-n"; vide.id = "nv-fav-vide"; note.id = "nv-fav-note"; vide.hidden = note.hidden = sous.hidden = true;
  titre.parentNode.insertBefore(sous, titre.nextSibling); liste.parentNode.insertBefore(vide, liste.nextSibling); liste.parentNode.insertBefore(note, vide.nextSibling);
  var inviter = document.getElementById("btn-invite-friend"); if (inviter) vue.appendChild(inviter);
  if (ancienVide) ancienVide.classList.add("hidden");

  // une sortie d'une autre ville : titre, date, lieu et image sont dans sa page de partage
  function loin(id) {
    if (LOIN[id]) return LOIN[id];
    return LOIN[id] = fetch("/sorties/e/" + encodeURIComponent(id) + ".html").then(function (r) { if (!r.ok && r.status !== 404) throw 0; return r.ok ? r.text() : ""; }).then(function (h) {
      if (!h) return null;
      var d = new DOMParser().parseFromString(h, "text/html"), m = function (p) { var e = d.querySelector('meta[property="og:' + p + '"]'); return e ? e.getAttribute("content") : ""; };
      var a = d.querySelector('a[href*="&v="]'), v = a ? (/[?&]v=([a-z0-9-]+)/i.exec(a.getAttribute("href")) || [])[1] : "", p = m("description").split(" · "), im = m("image");
      if (!m("title") || !v) return null;
      return { id: id, titre: m("title"), quand: p.slice(0, -1).join(" · ") || p[0], lieu: p.length > 1 ? p[p.length - 1] : "", ville: v, image: /^https:\/\/(wsrv\.nl|whazup\.fr)\//.test(im) ? im.replace("w=1200&h=630", "w=640&h=420") : "" };
    }).catch(function () { delete LOIN[id]; return undefined; });   // undefined : pas de réponse, on ne sait pas ; null : plus de page
  }
  function carteLoin(x) {
    var v = typeof CITIES !== "undefined" && CITIES[x.ville] ? CITIES[x.ville].name : x.ville;
    return '<button type="button" class="event-card nv-aff" data-id="' + esc(x.id) + '" data-ville="' + esc(x.ville) + '"><span class="thumb">' + (x.image ? '<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' + esc(x.image) + '">' : "") + '</span><span class="nv-top"><span class="nv-when">' + esc(x.quand) + '</span></span><span class="info"><span class="cat">' + esc(v) + '</span><span class="title">' + esc(x.titre) + '</span><span class="nv-l"><span>' + esc(x.lieu) + "</span></span></span></button>";
  }

  function groupe(e) {
    var D = window.__wzIsoDay; if (e.isPlace || !e.date) return 5;
    if (e.date >= D(0) && e.distance > 60) return 4;   // sortie d'une autre ville encore en mémoire
    return e.date < D(0) ? 6 : e.date === D(0) ? 0 : e.date === D(1) ? 1 : e.date <= D(7) ? 2 : 3;
  }
  // déjà commencée aujourd'hui : reste dans la liste, mais n'est plus « la prochaine » (sauf si elle est ouverte jusqu'à une heure connue)
  function commencee(e) {
    if (e.date !== window.__wzIsoDay(0) || !e.time || e.time === "00:00") return false;
    var n = new Date(), h = ("0" + n.getHours()).slice(-2) + ":" + ("0" + n.getMinutes()).slice(-2), f = e.horaires && e.horaires.fin;
    return e.time < h && !(f && f > h);
  }
  var NOMS = ["Aujourd’hui", "Demain", "Dans la semaine", "Plus tard", "Dans d’autres villes", "Lieux à découvrir", "Déjà passées"];

  // Pastille du cœur, « Mon compte » et cette page disent le même nombre : les sorties qu'on peut encore montrer (déc. 2026 : pastille à 2, liste vide).
  // HORS : gardées, mais sans page (passées ou retirées), vues ici la dernière fois. Rien n'est retiré du compte ; une sortie retrouvée compte de nouveau.
  var CLE = "wz-fav-hors", HORS = {}, memo = { k: "", n: 0 };
  try { JSON.parse(localStorage.getItem(CLE) || "[]").forEach(function (i) { HORS[i] = 1; }); } catch (e) {}
  function lisible(id) { return typeof id === "string" && /^[\w-]{4,120}$/.test(id); }
  function passee(id) { var j = /(\d{4}-\d{2}-\d{2})$/.exec(id); return !!(j && j[1] < window.__wzIsoDay(0)); }
  window.__nvFavN = function () {
    var l = Array.from(state.favorites), k = [l.join("|"), !!window.__wzDataLoading, state.city, window.__wzIsoDay(0), Object.keys(HORS).join("|")].join("/"); if (k === memo.k) return memo.n;
    var vus = {}, n = 0;
    l.forEach(function (id) { var e = findEventById(id), c = e ? e.id : id; if (vus[c] || !e && (!lisible(id) || passee(id) || HORS[id])) return; vus[c] = 1; n++; });
    memo = { k: k, n: n }; return n;
  };
  function noterHors(ids) {
    HORS = {}; ids.forEach(function (i) { HORS[i] = 1; });
    try { if (ids.length) localStorage.setItem(CLE, JSON.stringify(ids)); else localStorage.removeItem(CLE); } catch (e) {}
    if (window.__nvSync) window.__nvSync();
  }
  var finies = 0, perdues = 0, muettes = 0;   // gardées mais pas montrées : passées, sans page, sans réponse du réseau
  function pourquoi(n) { return perdues ? (n > 1 ? "passées ou retirées, ou prévues" : "passée ou retirée, ou prévue") + " dans plus d’un mois dans une autre ville" : n > 1 ? "elles sont passées" : "elle est passée"; }

  renderFavorites = function () {   // eslint-disable-line no-global-assign
    var moi = ++tour, vus = {}, L = allEvents().filter(function (e) { return setHasEvent(state.favorites, e); }).map(function (e) { return Object.assign({}, e, { distance: distanceToEvent(e) }); });
    L = L.filter(function (e) { return vus[e.id] ? false : (vus[e.id] = 1); });
    var connus = {}; L.forEach(function (e) { eventIdsOf(e).forEach(function (i) { connus[i] = 1; }); });
    finies = perdues = muettes = 0;
    var manquent = Array.from(state.favorites).filter(function (id) {
      if (!lisible(id) || connus[id] || findEventById(id)) return false;
      if (passee(id)) { finies++; return false; }
      return true;
    });
    L.sort(function (a, b) { var x = groupe(a), y = groupe(b); return x - y || (a.date || "").localeCompare(b.date || "") || (a.time || "99").localeCompare(b.time || "99"); });
    afficher(L, [], manquent.length > 0 || !!window.__wzDataLoading);
    clearTimeout(attente);
    if (window.__wzDataLoading) { attente = setTimeout(function () { if (moi === tour && visible()) renderFavorites(); }, 700); return; }
    if (manquent.length) Promise.all(manquent.slice(0, 30).map(loin)).then(function (r) {
      if (moi !== tour || !visible()) return;
      var sans = manquent.filter(function (id, i) { return r[i] === null; }); perdues = sans.length; muettes = r.filter(function (x) { return x === undefined; }).length; noterHors(sans);
      r = r.filter(Boolean); afficher(L, r, false);
      if (essais < 4 && r.some(function (x) { return x.ville === state.city; })) { essais++; attente = setTimeout(function () { if (moi === tour && visible()) renderFavorites(); }, 3000); }
    });
  };
  function visible() { return !vue.classList.contains("hidden"); }

  function afficher(L, R, cherche) {
    var absentes = cherche ? 0 : finies + perdues;
    var h = "", g = -1, autres = function () {
      // même ville, mais pas encore chargée (sorties lointaines d'une grande ville) : c'est « Plus tard », pas une autre ville
      var ici = R.filter(function (x) { return x.ville === state.city; }); R = R.filter(function (x) { return x.ville !== state.city; });
      if (ici.length) { h += (g === 3 ? "" : "<h2>" + NOMS[3] + "</h2>") + ici.map(carteLoin).join(""); g = 3; }
      if (R.length) { h += (g === 4 ? "" : "<h2>" + NOMS[4] + "</h2>") + R.map(carteLoin).join(""); R = []; g = 4; }
    }, n = L.length + R.length;
    L.forEach(function (e) { var k = groupe(e); if (k !== g) { if (k > 3 && g < 4) autres(); if (k === g) { h += eventCardHTML(e); return; } g = k; h += "<h2>" + NOMS[k] + "</h2>"; } h += eventCardHTML(e); });
    autres();
    liste.innerHTML = h;
    var p = L.filter(function (e) { return groupe(e) < 4 && !commencee(e); })[0], q = p && window.__nvQuand ? window.__nvQuand(p).pill : "";
    sous.hidden = !n; sous.textContent = n + (n > 1 ? " sorties gardées" : " sortie gardée") + (q ? " · la prochaine : " + (q.charAt(0).toLowerCase() + q.slice(1)).replace(/ · /, ", ").replace(/ (h|\d)/g, "\u00a0$1") : "");
    if (inviter) inviter.classList.toggle("nv-cache", !n);
    vide.hidden = !!n; note.hidden = !n || !absentes;
    note.textContent = note.hidden ? "" : (absentes > 1 ? absentes + " autres sorties gardées ne s’affichent plus : " : "1 autre sortie gardée ne s’affiche plus : ") + pourquoi(absentes) + ".";
    if (!n) rien(cherche);
    if (window.__nvCartes) window.__nvCartes();
  }
  function rien(cherche) {
    if (cherche) { vide.innerHTML = '<p class="nv-fv">On retrouve tes sorties…</p>'; return; }
    var N = finies + perdues, tete = "Rien de gardé pour l’instant", texte = "Touche le cœur ♥ d’une sortie : elle t’attendra ici.";
    if (muettes) { tete = "Tes sorties gardées n’arrivent pas"; texte = "Le réseau ne répond pas. Elles sont toujours là : reviens dans un instant."; }
    else if (N) { tete = N > 1 ? "Tes " + N + " sorties gardées ne sont plus à l’affiche" : "Ta sortie gardée n’est plus à l’affiche"; texte = pourquoi(N).replace(/^./, function (c) { return c.toUpperCase(); }) + ". Touche le cœur ♥ d’une autre sortie : elle t’attendra ici."; }
    var D = window.__wzIsoDay, R = [], mot = "", ville = typeof CITIES !== "undefined" && state.city && CITIES[state.city];
    if (window.WzSelection && window.__nvMini && ville && !document.body.classList.contains("wz-nocity")) [["today", "aujourd’hui", D(0)], ["tomorrow", "demain", D(1)]].some(function (x) {
      R = WzSelection.choisir(allEvents().filter(function (e) { return e.date === x[2] && !e.isPlace && e.lat; }).map(function (e) { return Object.assign({}, e, { distance: distanceToEvent(e) }); }).filter(function (e) { return e.distance <= 25; }), x[0], 8); mot = x[1]; return R.length >= 2;
    });
    vide.innerHTML = '<div class="nv-fv"><b>' + tete + '</b><p>' + texte + '</p><button type="button" class="btn-primary" data-voir>Voir les sorties</button></div>' +
      (R.length >= 2 ? "<h2>Des idées pour " + mot + '</h2><div class="nv-mqr">' + R.map(function (e) { return window.__nvMini(e, 9); }).join("") + "</div>" : "");
    Array.prototype.forEach.call(vide.querySelectorAll(".nv-min"), function (b) { var im = b.querySelector("img"); im.addEventListener("load", function () { window.__nvForme(im, b); }); if (im.complete) window.__nvForme(im, b); });
  }
  vue.addEventListener("click", function (e) {
    if (e.target.closest("[data-voir]")) return showView("discover");
    var c = e.target.closest(".event-card,[data-ev]"); if (!c || e.target.closest(".nv-heart")) return;
    if (c.dataset.ville) location.href = "/?ev=" + encodeURIComponent(c.dataset.id) + "&v=" + encodeURIComponent(c.dataset.ville);
    else openDetail(c.dataset.ev || c.dataset.id);
  });
  vue.addEventListener("error", function (e) { if (e.target.tagName !== "IMG") return; var m = e.target.closest(".nv-min"); if (m) m.hidden = true; else if (e.target.closest("[data-ville]")) e.target.remove(); }, true);
})();
