// ---- Temps fort Nouvel An : un bandeau sur l'accueil qui regroupe les soirées du 31 décembre de la ville ----
// (sur le modèle de noel.js)
// - s'affiche seulement du 18 décembre au 1er janvier, et s'il y a au moins 1 soirée le 31 autour de la ville choisie
// - aucune nouvelle donnée : on regroupe les événements déjà présents dans Whazup :
//     le 31 décembre (ou la nuit du 31 au 1er, avant 6 h) ET (rubrique « Soirée » OU titre qui parle du réveillon,
//     du Nouvel An, de la Saint-Sylvestre…). Rien avant 17 h le 31 (un « cours de DJ » à 10 h, un menu à midi ne comptent pas).
// - le nombre affiché est le vrai nombre de soirées de la ville (même calcul que la liste) ;
//   pendant le chargement des données de la ville, pas de nombre (pour ne pas afficher un chiffre faux)
// - en bas de la liste : lien vers les pages « Nouvel An » ville par ville (sorties/nouvel-an/, faites par nouvel-an-pages.js)
// - disparaît tout seul après le 1er janvier (rien à retirer). Pour l'enlever avant : retirer la ligne nouvel-an.js dans index.html.
(function () {
  "use strict";
  var NY = /reveillon|nouvel an|saint.?sylvestre|new.?year|\bnye\b|31 dec|nuit du 31|bonne annee|countdown|compte a rebours/;
  var CANC = /(^|[^a-z])(annule[es]?|cancel(l)?ed)([^a-z]|$)/;
  var REPAS = /menu|diner|repas|restaurant|brasserie|bistro|table\b|gastronom|cocktail dinatoire|buffet/;
  function fold(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function track(n) { try { if (typeof analytics !== "undefined" && analytics && analytics.logEvent) analytics.logEvent(n, { city: state.city }); } catch (e) {} }

  // du 18 décembre au 1er janvier inclus ; la soirée visée est celle du 31 décembre de l'année en cours (ou de l'an passé le 1er janvier)
  function season() {
    var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    return (m === 12 && day >= 18) || (m === 1 && day === 1);
  }
  function nights() {
    var d = new Date(), y = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
    return { d31: y + "-12-31", d1: (y + 1) + "-01-01" };
  }
  function whereName() {
    try { if (state.userPos && window.__wzLocal && window.__wzLocal.lat === state.userPos.lat && window.__wzLocal.lng === state.userPos.lng) return window.__wzLocal.label; } catch (e) {}
    try { return CITIES[state.city].name; } catch (e) { return ""; }
  }
  function prep(n) { if (/^Le /.test(n)) return "au " + n.slice(3); if (/^Les /.test(n)) return "aux " + n.slice(4); return "à " + n; }
  function loading() { return !!window.__wzDataLoading; }

  // réveillon enregistré sur plusieurs jours (menu des 24 et 31 décembre…) : compté s'il a lieu le 31 et si son titre parle du Nouvel An
  var VUS = /^dt-43581c57-c89a-312d-bc07-21d2dc208a72$/;   // affiche regardée : « Carte à emporter » (Les 7, Tulle)
  var EMPORTER = /a emporter/;   // un menu à emporter n'est pas une soirée
  var PAS_SUR_PLACE = /\bmarches?\b|retransmission|marionnette/, TOT = /concert|\bbains?\b|baignade|atelier|\bcours\b|enfants?|dejeuner|\bmidi\b/;
  var COMPLET = /\bcomplet\b|sold.?out/;
  function plusieursJours(e, n) {
    if (VUS.test(e.id) || e.date >= n.d31 || (e.dateFin || e.dateEnd || "") < n.d31 || !NY.test(fold(e.title)) || PAS_SUR_PLACE.test(fold(e.title)) || EMPORTER.test(fold(e.description)) && !/sur place/.test(fold(e.description))) return false;
    if (e.time && e.time < "16:00" && !REPAS.test(fold(e.title)) || TOT.test(fold(e.title))) return false;
    try { return window.WzRecurrence.isOpenOn(e, n.d31); } catch (x) { return false; }
  }
  function isNY(e) {
    if (!e || e.isPlace || !e.date) return false;
    var n = nights(), h = String(e.time || "");
    var t = fold(e.title);
    if (CANC.test(t) || EMPORTER.test(t) && !/sur place/.test(t)) return false;
    var fete = e.category === "Soirée" || NY.test(t);
    if (!fete) return false;
    if (plusieursJours(e, n)) return true;
    if (e.date === n.d31 && h >= "16:00" && h < "17:00" && NY.test(t) && !TOT.test(t)) return true;   // « Réveillon » annoncé à 16 h 30
    if (e.date === n.d31) return !h || h >= "17:00";   // le soir : une « soirée » annoncée à 10 h (cours, atelier) ne compte pas
    if (e.date === n.d1) return !!h && h < "06:00";
    return false;
  }
  function items() {
    try {
      var list = (typeof baseVisibleEvents === "function" ? baseVisibleEvents() : allEvents()) || [], seen = {};
      return list.filter(function (e) {
        if (!isNY(e)) return false;
        if (!state.userPos && e.city && e.city !== state.city) return false;
        var k = String(e.title).toLowerCase().replace(/[^a-z0-9]+/g, "") + "|" + e.date;
        if (seen[k]) return false; seen[k] = 1; return true;
      }).map(function (e) { return e.date < nights().d31 ? Object.assign({}, e, { date: nights().d31, time: "", jour31: 1 }) : e; }).sort(function (a, b) {   // plusieurs jours : rangé au 31
        var ca = complet(a), cb = complet(b); if (ca !== cb) return ca ? 1 : -1;   // les soirées complètes à la fin
        function real(e) { return e.photo && !e.photoGeneric ? 0 : 1; }
        return (a.date + (a.time || "18:00")).localeCompare(b.date + (b.time || "18:00")) || (real(a) - real(b));
      });
    } catch (e) { return []; }
  }
  function complet(e) { return COMPLET.test(fold(e.title)); }
  function libres(list) { return list.filter(function (e) { return !complet(e); }).length; }   // seul nombre annoncé : ce qui n'est pas complet
  // type : soirées, concerts et spectacles / réveillons et dîners
  function kindOf(e) { return REPAS.test(fold(e.title)) ? "repas" : "fete"; }

  function css() {
    if (document.getElementById("wz-ny-css")) return;
    var st = document.createElement("style"); st.id = "wz-ny-css";
    st.textContent = [
      "html body.wz-v2:not(.wz-nocity) #view-discover > #wz-ny{order:2}",
      "body.wz-nocity #wz-ny{display:none !important}",
      "#wz-ny{display:flex;align-items:center;gap:12px;margin:0 16px 14px;width:calc(100% - 32px);box-sizing:border-box;padding:13px 16px;border:none;border-radius:16px;cursor:pointer;text-align:left;font-family:inherit;color:#fff;background:linear-gradient(120deg,#14122B 0%,#2B2463 55%,#B8862B 140%);box-shadow:0 10px 24px -14px rgba(20,18,43,.85);position:relative;overflow:hidden}",
      "#wz-ny .ny-p{font-size:30px;line-height:1;flex:0 0 auto;filter:drop-shadow(0 2px 6px rgba(242,200,121,.6))}",
      "#wz-ny b{display:block;font-size:15px;font-weight:800;letter-spacing:.01em}",
      "#wz-ny small{display:block;font-size:12.5px;color:#E4DEFF;margin-top:2px}",
      "#wz-ny .ny-note{font-size:10.5px;color:#BDB5E6;margin-top:3px}",
      "#wz-ny .ny-go{margin-left:auto;font-size:20px;color:#F2C879;flex:0 0 auto}",
      "#wz-ny-ov{position:fixed;inset:0;z-index:2147483000;background:#EEF3FA;overflow-y:auto;-webkit-overflow-scrolling:touch;font-family:var(--font-body,inherit);color:#14213D}",
      "#wz-ny-ov .ny-in{max-width:760px;margin:0 auto;padding:14px 16px 40px}",
      "#wz-ny-ov .ny-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}",
      "#wz-ny-ov .ny-back{border:none;background:#fff;border-radius:12px;padding:9px 13px;font-weight:700;font-size:13px;color:#6B7280;cursor:pointer;box-shadow:0 2px 6px -3px rgba(20,33,61,.2)}",
      "#wz-ny-ov .ny-hero{border-radius:20px;padding:20px;color:#fff;background:linear-gradient(120deg,#14122B 0%,#2B2463 60%,#B8862B 150%);margin-bottom:12px}",
      "#wz-ny-ov .ny-hero h2{font-family:var(--font-display,Georgia,serif);font-size:26px;margin:0 0 4px;color:#fff}",
      "#wz-ny-ov .ny-hero p{margin:0;font-size:13.5px;color:#E4DEFF}",
      "#wz-ny-ov .ny-hero .ny-note{margin-top:8px;font-size:11.5px;color:#BDB5E6}",
      "#wz-ny-ov .ny-chips{display:flex;gap:6px;overflow-x:auto;padding:2px 0 12px;scrollbar-width:none}",
      "#wz-ny-ov .ny-chip{flex:0 0 auto;background:#fff;border:1.5px solid #E3E8F0;border-radius:10px;padding:8px 12px;font-size:13px;font-weight:700;color:#14213D;cursor:pointer;font-family:inherit}",
      "#wz-ny-ov .ny-chip.on{background:#2B2463;border-color:#2B2463;color:#fff}",
      "#wz-ny-ov .ny-day{font-family:var(--font-display,Georgia,serif);font-size:18px;margin:14px 2px 8px}",
      "#wz-ny-ov .ny-list .event-card{width:100%;margin-bottom:10px}",
      "#wz-ny-ov .ny-all{display:block;text-align:center;margin:18px 0 0;padding:12px;border-radius:12px;background:#fff;color:#2B2463;font-weight:700;font-size:14px;text-decoration:none;box-shadow:0 2px 6px -3px rgba(20,33,61,.2)}"
    ].join("");
    document.head.appendChild(st);
  }

  var NOTE = "Programmes et tarifs à confirmer auprès des organisateurs";
  var kind = "all";
  function renderList(list) {
    var box = document.getElementById("ny-list"); if (!box) return;
    var n = nights(), shown = list.filter(function (e) { return kind === "all" || kindOf(e) === kind; }), h = "", last = "";
    shown.forEach(function (e) {
      var lab = e.date === n.d1 ? "Nuit du 31 au 1er" : "Jeudi 31 décembre";
      if (e.date === n.d31) { var x = new Date(n.d31 + "T12:00:00"); lab = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"][x.getDay()] + " 31 décembre"; }
      if (complet(e)) lab = "Déjà complet";
      if (lab !== last) { last = lab; h += '<div class="ny-day">' + esc(lab) + "</div>"; }
      try { if (state.userPos || CITIES[state.city]) { var r = referencePoint(); e.distance = haversineKm(r.lat, r.lng, e.lat, e.lng); } } catch (z) {}
      h += e.jour31 ? eventCardHTML(e).replace(/data-id="/, 'data-jour="' + n.d31 + '" data-id="') : eventCardHTML(e);
    });
    box.innerHTML = h || '<p style="color:#6B7280">Aucune soirée de ce type pour l\'instant.</p>';
  }
  function headHTML(list) {
    var where = whereName(), nb = libres(list), nF = list.filter(function (e) { return kindOf(e) === "fete"; }).length, nR = list.length - nF;
    function kchip(k, label, c) { return c ? '<button type="button" class="ny-chip' + (kind === k ? " on" : "") + '" data-kind="' + k + '">' + label + (k === "all" ? "" : " · " + c) + "</button>" : ""; }
    return '<div class="ny-hero"><h2>🥂 Nouvel An ' + esc(prep(where)) + "</h2><p>" + nb + (nb > 1 ? " soirées" : " soirée") + " le 31 décembre" + (list.length > nb ? " · " + (list.length - nb) + " déjà complète" + (list.length - nb > 1 ? "s" : "") : "") + "</p>" +
      '<div class="ny-note">' + esc(NOTE) + "</div></div>" +
      '<div class="ny-chips">' + kchip("all", "Tout", list.length) + kchip("fete", "🎉 Soirées, concerts, spectacles", nF) + kchip("repas", "🍽️ Réveillons et dîners", nR) + "</div>";
  }
  function sig(list) { return list.length + "|" + list.map(function (e) { return e.id + "@" + e.date; }).join(","); }

  function open() {
    css(); track("nouvelan_open");
    var list = items(); kind = "all";
    var ov = document.getElementById("wz-ny-ov");
    if (!ov) { ov = document.createElement("div"); ov.id = "wz-ny-ov"; document.body.appendChild(ov); }
    ov.innerHTML = '<div class="ny-in"><div class="ny-top"><button type="button" class="ny-back" data-ny="close">← Retour</button></div>' +
      '<div id="ny-head">' + headHTML(list) + '</div><div class="ny-list" id="ny-list"></div>' +
      '<a class="ny-all" href="/sorties/nouvel-an/">Le Nouvel An dans les autres villes →</a></div>';
    ov.style.display = "block"; ov.scrollTop = 0;
    document.documentElement.style.overflow = "hidden";
    ov.__list = list; ov.__sig = sig(list);
    renderList(list);
  }
  function refreshOpen() {
    var ov = document.getElementById("wz-ny-ov");
    if (!ov || ov.style.display !== "block" || !ov.__list) return;
    var list = items(), s = sig(list);
    if (s === ov.__sig) return;
    var head = document.getElementById("ny-head"); if (!head) return;
    var top = ov.scrollTop;
    ov.__list = list; ov.__sig = s; head.innerHTML = headHTML(list); renderList(list); ov.scrollTop = top;
  }
  function close() {
    var ov = document.getElementById("wz-ny-ov"); if (ov) { ov.style.display = "none"; ov.innerHTML = ""; }
    document.documentElement.style.overflow = "";
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("#wz-ny, #wz-ny-ov [data-ny], #wz-ny-ov .ny-chip, #wz-ny-ov .event-card");
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    if (t.id === "wz-ny") { if (loading()) return; if (t.__vers) { track("nouvelan_open"); location.href = t.__vers; return; } return open(); }
    if (t.getAttribute("data-ny") === "close") return close();
    if (t.classList.contains("ny-chip")) {
      kind = t.getAttribute("data-kind");
      t.parentNode.querySelectorAll(".ny-chip").forEach(function (c) { c.classList.toggle("on", c === t); });
      var ov = document.getElementById("wz-ny-ov"); renderList(ov.__list || []); return;
    }
    if (t.classList.contains("event-card")) { var id = t.getAttribute("data-id"); track("nouvelan_go"); if (window.__nvFiche && window.__nvFiche.depuisPanneau) return window.__nvFiche.depuisPanneau(document.getElementById("wz-ny-ov"), id); close(); if (typeof openDetail === "function") openDetail(id); }
  }, true);

  // ville sans soirée trouvée : les 2 villes les plus proches qui en ont (liste déjà publiée dans la page /sorties/nouvel-an/, lue seulement dans ce cas)
  var VILLES = null, demande = false;
  function proches() {
    if (!VILLES) {
      if (!demande) {
        demande = true;
        fetch("/sorties/nouvel-an/").then(function (r) { return r.ok ? r.text() : ""; }).then(function (x) { var m = /window\.NY_V=(\[\[.*?\]\])<\/script>/.exec(x); VILLES = m ? JSON.parse(m[1]) : []; paint(); }).catch(function () { VILLES = []; });
      }
      return null;
    }
    var r = referencePoint();
    return VILLES.filter(function (v) { return v[2] >= 3; }).map(function (v) { return v.concat(Math.round(haversineKm(r.lat, r.lng, v[3], v[4]))); })
      .filter(function (v) { return v[5] > 0 && v[5] <= 90; }).sort(function (a, b) { return a[5] - b[5]; }).slice(0, 2);
  }

  function paint() {
    try {
      var host = document.getElementById("view-discover");
      var band = document.getElementById("wz-ny");
      if (!season() || !host || document.body.classList.contains("wz-nocity")) { if (band) band.remove(); return; }
      var where = whereName(), wait = loading(), n = wait ? 0 : libres(items());
      if (!where) { if (band) band.style.display = "none"; return; }
      var voisines = !wait && n < 1 ? proches() : null;
      if (!wait && n < 1 && !(voisines && voisines.length)) { if (band) band.style.display = "none"; return; }
      css();
      if (!band) {
        band = document.createElement("button"); band.type = "button"; band.id = "wz-ny";
        var anchor = document.getElementById("wz-nl") || document.getElementById("sc-surprise") || document.getElementById("wz-chips") || document.getElementById("wz-count");
        if (!anchor || anchor.parentNode !== host) return;
        host.insertBefore(band, anchor.nextSibling);
      }
      band.style.display = "";
      var sub = wait ? "Chargement des soirées du 31 décembre…" : voisines ? voisines.map(function (v) { return v[2] + " soirées " + prep(v[0]) + " (" + v[5] + " km)"; }).join(", ") : n + (n > 1 ? " soirées" : " soirée") + " le 31 décembre";
      band.__vers = voisines ? "/sorties/nouvel-an/#autour=" + referencePoint().lat.toFixed(2) + "," + referencePoint().lng.toFixed(2) + "," + encodeURIComponent(where) : "";
      var html = '<span class="ny-p">🥂</span><span><b>' + esc(voisines ? "Nouvel An près de chez toi" : "Nouvel An " + prep(where)) + "</b><small>" + esc(sub) + '</small><span class="ny-note" style="display:block">' + esc(NOTE) + '</span></span><span class="ny-go">→</span>';
      if (band.__h !== html) { band.innerHTML = html; band.__h = html; }
      // juste après le bandeau Noël quand il est là, sinon à sa place habituelle (même logique que noel.js, pour que l'écran ne saute pas)
      var nl = document.getElementById("wz-nl");
      var sc = document.getElementById("sc-surprise"), ba = document.getElementById("wz-ba"), ce = document.getElementById("wz-ce");
      var prev = nl && nl.parentNode === host && nl.style.display !== "none" ? nl : (ce && ce.parentNode === host ? ce : (ba && ba.parentNode === host ? ba : sc));
      if (prev && prev.parentNode === host && band.previousElementSibling !== prev) host.insertBefore(band, prev.nextSibling);
    } catch (e) {}
  }
  // écran « choisis ta ville » (visiteur qui arrive d'une pub, sans ville) : bouton vers la recherche des soirées du 31, jusqu'au 31 décembre
  function pick() {
    try {
      var loc = document.getElementById("wz-locate-top"), a = document.getElementById("wz-ny-pick");
      if (!loc || a || !season() || new Date().getMonth() !== 11) return;
      var st = document.createElement("style");
      st.textContent = "#wz-ny-pick{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;box-sizing:border-box;margin:10px 0 0;padding:12px 18px;border-radius:16px;text-decoration:none;color:#14122B;background:linear-gradient(120deg,#FFE3A0,#F2C879 55%,#E9A93C);box-shadow:0 10px 22px -12px rgba(184,134,43,.8);font-family:inherit;text-align:left}#wz-ny-pick b{display:block;font-size:16px;font-weight:800;line-height:1.25}#wz-ny-pick small{display:block;font-size:12.5px;font-weight:600;line-height:1.35;color:#3A2A05}#wz-ny-pick .p{font-size:24px;line-height:1}#wz-ny-pick:focus-visible{outline:3px solid #14122B;outline-offset:2px}";
      document.head.appendChild(st);
      a = document.createElement("a"); a.id = "wz-ny-pick"; a.href = "/sorties/nouvel-an/";
      a.innerHTML = '<span class="p" aria-hidden="true">🥂</span><span><b>Ma soirée du 31 décembre</b><small>Trouve où fêter le Nouvel An</small></span>';
      loc.parentNode.insertBefore(a, loc.nextSibling);
    } catch (e) {}
  }
  var tries = 0, iv = setInterval(function () { pick(); if (++tries > 60 || document.getElementById("wz-ny-pick")) clearInterval(iv); }, 250);

  function start() { paint(); setInterval(function () { paint(); refreshOpen(); }, 2000); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 1600); });
  else setTimeout(start, 1600);
})();
