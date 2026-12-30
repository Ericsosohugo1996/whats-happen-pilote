// « Autour de chez moi » : tous les départements d'Île-de-France + recherche de n'importe quelle commune.
(function () {
  var DEPS = [
    ["75", "Paris", 48.857, 2.347, 8],
    ["92", "Hauts-de-Seine", 48.85, 2.23, 12],
    ["93", "Seine-Saint-Denis", 48.91, 2.48, 12],
    ["94", "Val-de-Marne", 48.77, 2.47, 12],
    ["91", "Essonne", 48.60, 2.30, 25],
    ["78", "Yvelines", 48.80, 1.95, 25],
    ["95", "Val-d'Oise", 49.05, 2.15, 25],
    ["77", "Seine-et-Marne", 48.70, 2.90, 30]
  ];
  var css = ".wz-local-box{margin:14px 0;padding:14px;border-radius:16px;background:#fff7ef;border:1px solid #f0d9c4}" +
    ".wz-local-box h3{margin:0 0 4px;font-size:16px}.wz-local-box p{margin:0 0 10px;font-size:13px;color:#6b5a4c}" +
    ".wz-local-box .wz-l-row{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}" +
    ".wz-local-box .wz-l-chip{border:1px solid #e3c9b0;background:#fff;border-radius:999px;padding:7px 12px;font-size:13px;cursor:pointer}" +
    ".wz-local-box .wz-l-chip.on{background:#c1440e;color:#fff;border-color:#c1440e}" +
    ".wz-local-box input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:12px;border:1px solid #e3c9b0;font-size:15px}" +
    ".wz-local-box .wz-l-res{display:flex;flex-direction:column;gap:4px;margin-top:6px}" +
    ".wz-local-box .wz-l-res button{text-align:left;padding:10px 12px;border-radius:10px;border:1px solid #eadccd;background:#fff;font-size:14px;cursor:pointer}" +
    ".wz-local-box .wz-l-msg{margin-top:8px;font-size:13px;color:#8a4b1f}";
  css += "body:not(.wz-nocity) #wz-local{display:none}html body.wz-v2.wz-nocity #view-discover > #event-list,html body.wz-v2.wz-nocity #view-discover > #event-list-featured{display:none!important}";
  css += ".wz-local-box summary{cursor:pointer;font-size:14px;font-weight:600;list-style:none;color:#3a2a1e}.wz-local-box summary::-webkit-details-marker{display:none}.wz-local-box details[open] summary{margin-bottom:10px}";
  css += ".wz-com-res{display:flex;flex-direction:column;gap:6px;margin-top:10px}.wz-com-h{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#8a4b1f}.wz-com-b{text-align:left;padding:11px 12px;border-radius:12px;border:1px solid #eadccd;background:#fff;font-size:15px;cursor:pointer}";
  // sur ordinateur, la liste des villes est une rangée : les communes passent dessous, sur toute la largeur
  css += "#city-search-results > .wz-com-res{flex-basis:100%}";
  css += ".wz-com-off{margin:4px 0 0;font-size:14px;color:#8a4b1f}" +
    "#wz-com-msg{margin:8px 16px 10px;padding:10px 12px;border-radius:12px;background:#fff7ef;border:1px solid #f0d9c4;font-size:14px;color:#3a2a1e;line-height:1.35}" +
    // accueil v2 (colonne ordonnée) : juste sous « N sorties cette semaine autour de … », même largeur que la recherche
    "html body.wz-v2:not(.wz-nocity) #view-discover > #wz-com-msg{order:0;display:block;max-width:780px;box-sizing:border-box}" +
    "@media (min-width:820px){html body.wz-v2:not(.wz-nocity) #view-discover > #wz-com-msg{width:calc(100% - 32px);margin-left:auto;margin-right:auto}}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  function go(lat, lng, label, km, commune) {
    try {
      state.userPos = { lat: lat, lng: lng };
      window.__wzLocal = { lat: lat, lng: lng, label: label, commune: !!commune };
      if (typeof __nearMeShow === "function") __nearMeShow();
      [100, 700, 1800, 3500, 6500, 9500].forEach(function (ms, i) {
        setTimeout(function () {
          try {
            var k = km;
            if (i >= 2) {
              k = state.radiusKm;
              if (!window.__wzDataLoading) {
                // on ne compte que les vraies sorties (pas « Divers », lieux, bars)
                var n = baseVisibleEvents().filter(function (e) { return e && e.category !== "Divers" && e.category !== "À voir" && e.category !== "Bar"; }).length;
                if (n < 6 && k < 30) k = 30;
                else if (n < 6 && k < 50) k = 50;
              }
            }
            if (state.radiusKm !== k || i === 0) {
              var wider = k > state.radiusKm && i >= 2;
              state.radiusKm = k;
              var r = document.getElementById("radius-range"); if (r) r.value = k;
              var v = document.getElementById("radius-value"); if (v && typeof formatRadius === "function") v.textContent = formatRadius(k);
              document.querySelectorAll("#radius-presets .chip-btn").forEach(function (b) { b.classList.toggle("active", Number(b.dataset.radius) === k); });
              renderDiscover();
              if (wider && typeof showShareToast === "function") showShareToast("Peu de sorties tout près : j'ai élargi à " + k + " km autour de " + label + ".");
            }
            label2(label);
          } catch (e) {}
        }, ms);
      });
    } catch (e) {}
  }
  function label2(label) {
    var el = document.getElementById("locate-value");
    if (el) el.textContent = "📍 " + label;
  }
  // liste des communes : communes-recherche.json = [nom officiel complet, département, lat, lng, population]
  // (créée par outils/creer-communes-recherche.js : noms avec leur article, outre-mer compris)
  var COM = null, COMF = null, COMS = null, comLoading = false, comEchec = false, comAttente = [];
  function fold(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[-‐‑–'’]/g, " ").replace(/\s+/g, " ").trim().replace(/\b(st|ste) (?=.)/g, function (m, x) { return x === "st" ? "saint " : "sainte "; }); }
  // l'article ne compte pas : « Ciotat » et « La Ciotat » trouvent « La Ciotat »
  function sansArticle(f) { return f.replace(/^(le|la|les|l) /, ""); }
  // la liste des communes (≈1,4 Mo, ≈0,5 Mo compressée) ne se télécharge qu'à la première recherche, pas à l'ouverture du site
  // déc. 2026 : si la liste est déjà en cours de téléchargement (lancé au clic dans la case), on garde la demande
  // en attente au lieu de l'oublier — sinon une saisie rapide ou un nom collé n'affichait rien avant la touche suivante
  function comFin() { var l = comAttente; comAttente = []; l.forEach(function (f) { try { f(); } catch (e) {} }); }
  function loadCom(cb) {
    if (COM) { if (cb) cb(); return; }
    if (cb) comAttente.push(cb);
    if (comLoading) return; comLoading = true;
    try {
      fetch("communes-recherche.json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
        COM = j; COMF = j.map(function (c) { return fold(c[0]); }); COMS = COMF.map(sansArticle);
        comLoading = false; comEchec = false; comFin();
      }).catch(function () { comLoading = false; comEchec = true; comFin(); });
    } catch (e) { comLoading = false; comEchec = true; comFin(); }
  }
  document.addEventListener("focusin", function (e) { var t = e.target; if (t && (t.id === "city-search-input" || t.id === "sh-q")) loadCom(); }, true);
  // téléphone : le clavier cache la moitié basse de l'écran, donc les communes proposées sous le champ. On remonte le champ sous le bandeau, une fois par saisie.
  function remonter(t) {
    if (!t || t.id !== "city-search-input" || !window.matchMedia || !matchMedia("(pointer: coarse)").matches) return;
    var y = t.getBoundingClientRect().top; if (y > 150 || y < 60) window.scrollBy(0, y - 76);
  }
  document.addEventListener("focusin", function (e) { var t = e.target; setTimeout(function () { if (document.activeElement === t) remonter(t); }, 350); }, true);   // une fois le clavier ouvert
  document.addEventListener("input", function (e) { if (String(e.target.value || "").length === 1) remonter(e.target); }, true);
  function makeBox(idp) {
    var box = document.createElement("div"); box.id = "wz-local" + idp; box.className = "wz-local-box";
    box.innerHTML = "<details><summary>🏘️ Île-de-France : choisis ton département</summary><div class='wz-l-row'></div></details>";
    var row = box.querySelector(".wz-l-row");
    DEPS.forEach(function (d) {
      var b = document.createElement("button"); b.type = "button"; b.className = "wz-l-chip";
      b.textContent = d[0] + " · " + d[1];
      b.onclick = function () {
        if (d[0] === "75" && typeof CITIES !== "undefined" && CITIES.paris) {
          try { state.userPos = null; window.__wzLocal = null; state.city = "paris"; state.radiusKm = 20; if (typeof __hasPickedCity !== "undefined") __hasPickedCity = true; renderDiscover(); } catch (e) {}
        } else go(d[2], d[3], d[1] + " (" + d[0] + ")", d[4]);
        closeSheet();
      };
      row.appendChild(b);
    });
    return box;
  }
  function closeSheet() { var x = document.querySelector("#wz-sheet .sh-x"); if (x) x.click(); }

  // ---- les communes apparaissent dans les cases de recherche existantes ----
  function communeHits(q) {
    var qn = fold(q); if (qn.length < 2 || !COM) return [];
    var qs = sansArticle(qn), avecArticle = qs !== qn && qs.length >= 2;
    // une commune déjà dans la liste des villes (à moins de 5 km, nom identique ou complété, ex. « Saint-Denis (La Réunion) »)
    // n'est pas proposée deux fois
    var villes = [];
    try { Object.keys(CITIES).forEach(function (k) { villes.push([fold(CITIES[k].name), CITIES[k].lat, CITIES[k].lng]); }); } catch (e) {}
    function dejaVille(i) {
      for (var j = 0; j < villes.length; j++) {
        var v = villes[j];
        if ((v[0] === COMF[i] || v[0].indexOf(COMF[i] + " (") === 0) && haversineKm(v[1], v[2], COM[i][2], COM[i][3]) < 5) return true;
      }
      return false;
    }
    // « Ciotat » trouve « La Ciotat » ; « Le Mans » cherche le nom complet (sinon « Mansac », « Mansigné »… passeraient devant)
    // nom exact d'abord (tous les homonymes : « Saint-Denis » (93), (11), (30)…), puis début de nom, puis le reste
    var exact = [], pre = [], mid = [];
    for (var i = 0; i < COM.length; i++) {
      var n = COMF[i], s = COMS[i], debut, dedans;
      if (avecArticle) { debut = n.indexOf(qn) === 0 || s === qs; dedans = debut || n.indexOf(qn) >= 0; }
      else { debut = n.indexOf(qn) === 0 || s.indexOf(qn) === 0; dedans = debut || n.indexOf(qn) >= 0; }
      if (!dedans || dejaVille(i)) continue;
      (n === qn || s === qn || (avecArticle && s === qs) ? exact : debut ? pre : mid).push(COM[i]);
    }
    var cmp = function (a, b) { return (b[4] || 0) - (a[4] || 0) || a[0].length - b[0].length || a[0].localeCompare(b[0], "fr"); };
    return exact.sort(cmp).concat(pre.sort(cmp), mid.sort(cmp)).slice(0, 8);
  }
  window.__wzCommunes = { charger: loadCom, chercher: communeHits, echec: function () { return comEchec; } };   // formulaire « Publie ton événement » (publier-evenement.js)
  var MSG_HORS_LIGNE = "La recherche des communes demande une connexion la première fois.";
  function paintCommunes(host, q, after) {
    var old = host.querySelector(".wz-com-res"); if (old) old.remove();
    if (!COM && comEchec) {
      var m = document.createElement("div"); m.className = "wz-com-res";
      m.innerHTML = "<p class='wz-com-off'></p>"; m.firstChild.textContent = MSG_HORS_LIGNE;
      host.appendChild(m); return;
    }
    var hits = communeHits(q); if (!hits.length) return;
    var box = document.createElement("div"); box.className = "wz-com-res";
    var h = document.createElement("div"); h.className = "wz-com-h"; h.textContent = "Communes";
    box.appendChild(h);
    hits.forEach(function (c) {
      var b = document.createElement("button"); b.type = "button"; b.className = "wz-com-b";
      b.textContent = "📍 " + c[0] + " (" + c[1] + ")";
      b.onclick = function () { go(c[2], c[3], c[0], 15, true); if (after) after(); };
      b.setAttribute("data-commune", c[0] + "|" + c[1]);
      box.appendChild(b);
    });
    host.appendChild(box);
  }
  function paintFor(t) {
    if (t.id === "city-search-input") {
      var res = document.getElementById("city-search-results"); if (!res) return;
      if (!t.value.trim()) { var o = res.querySelector(".wz-com-res"); if (o) o.remove(); return; }
      res.classList.remove("hidden");
      var empty = res.querySelector(".city-search-empty"); if (empty && (communeHits(t.value).length || (!COM && comEchec))) empty.remove();
      paintCommunes(res, t.value, null);
    } else if (t.id === "sh-q") {
      var rows = document.getElementById("sh-rows"); if (!rows) return;
      // « Aucune ville de ce nom pour l'instant » ne reste pas au-dessus d'une commune proposée
      var err = rows.querySelector(".err"); if (err && (communeHits(t.value).length || (!COM && comEchec))) err.remove();
      paintCommunes(rows, t.value, closeSheet);
    }
  }
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t || (t.id !== "city-search-input" && t.id !== "sh-q")) return;
    setTimeout(function () { paintFor(t); }, 30);
    if (!COM) { if (comEchec && navigator.onLine !== false) comEchec = false; loadCom(function () { paintFor(t); }); }
  }, true);

  // ---- message après le choix d'une commune ----
  // « Aucune sortie à Gordes pour l'instant. Voici celles autour : la plus proche à Monteux, à 22 km. »
  // ou « 12 sorties à Gordes et autour (30 km). » — recalculé avec les filtres en cours (date, catégories, rayon)
  function communeProche(lat, lng) {
    if (!COM) return null;
    var best = null, bd = Infinity;
    for (var i = 0; i < COM.length; i++) {
      var c = COM[i]; if (Math.abs(c[2] - lat) > 0.5 || Math.abs(c[3] - lng) > 0.7) continue;
      var d = haversineKm(lat, lng, c[2], c[3]); if (d < bd) { bd = d; best = c[0]; }
    }
    return best;
  }
  function paintMsg() {
    try {
      var box = document.getElementById("wz-com-msg");
      var L = window.__wzLocal, actif = L && L.commune && state.userPos && state.userPos.lat === L.lat && state.userPos.lng === L.lng;
      if (!actif || document.body.classList.contains("wz-nocity")) { if (box) box.remove(); return; }
      if (window.__wzDataLoading) return;
      var evs = visibleEvents().filter(function (e) { return e && !e.isPlace && !e.isBar && e.category !== "À voir" && e.category !== "Bar"; });
      var km = Math.round(state.radiusKm), txt;
      var pres = evs.filter(function (e) { return e.distance <= 3; }).length;
      if (pres) txt = evs.length.toLocaleString("fr-FR") + (evs.length > 1 ? " sorties à " : " sortie à ") + L.label + " et autour (" + km + " km).";
      else if (evs.length) {
        var p = evs.reduce(function (a, b) { return b.distance < a.distance ? b : a; });
        var ou = communeProche(p.lat, p.lng);
        txt = "Aucune sortie à " + L.label + " pour l'instant. Voici celles autour : la plus proche" + (ou && ou !== L.label ? " à " + ou : "") + ", à " + Math.round(p.distance) + " km.";
      } else txt = "Aucune sortie à " + L.label + " pour l'instant, ni à moins de " + km + " km. Élargis le rayon ou change de date.";
      if (!box) {
        var anchor = document.getElementById("wz-count") || document.getElementById("wz-slogan") || document.getElementById("event-list");
        if (!anchor || !anchor.parentNode) return;
        box = document.createElement("div"); box.id = "wz-com-msg"; box.setAttribute("aria-live", "polite");
        if (anchor.id === "event-list") anchor.parentNode.insertBefore(box, anchor); else anchor.parentNode.insertBefore(box, anchor.nextSibling);
      }
      if (box.textContent !== txt) box.textContent = txt;
    } catch (e) {}
  }
  setInterval(paintMsg, 1500);
  function build() {
    // 1) écran de départ
    var si = document.getElementById("city-search-input");
    var anchor = si && si.parentNode;
    if (anchor && anchor.parentNode && !document.getElementById("wz-local")) anchor.parentNode.insertBefore(makeBox(""), anchor.nextSibling);
    // 2) fenêtre « Changer de ville ou de date »
    var body = document.querySelector("#wz-sheet .sh-body");
    if (body && !body.querySelector("#wz-local-s")) body.insertBefore(makeBox("-s"), body.firstChild);
  }
  setInterval(build, 500);
})();
