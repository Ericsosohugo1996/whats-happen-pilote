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
  css += "#wz-com-inviter .wz-com-plus{display:block;min-height:44px;padding:8px 0 4px;border:0;background:none;color:#B3341A;font:inherit;font-weight:700;text-align:left;text-decoration:underline;cursor:pointer}";
  css += ".wz-com-off{margin:4px 0 0;font-size:14px;color:#8a4b1f}" +
    "#wz-com-msg{margin:8px 16px 10px;padding:10px 12px;border-radius:12px;background:#fff7ef;border:1px solid #f0d9c4;font-size:14px;color:#3a2a1e;line-height:1.35}" +
    // accueil v2 (colonne ordonnée) : juste sous « N sorties cette semaine autour de … », même largeur que la recherche
    "html body.wz-v2:not(.wz-nocity) #view-discover > #wz-com-msg{order:0;display:block;max-width:780px;box-sizing:border-box}" +
    "@media (min-width:820px){html body.wz-v2:not(.wz-nocity) #view-discover > #wz-com-msg{width:calc(100% - 32px);margin-left:auto;margin-right:auto}}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  // Autour d'une commune ou d'un département. L'accueil s'ouvre tout de suite, avec des cases vides ; quand les sorties sont là, le rayon est
  // élargi s'il y en a trop peu, puis les cartes sont montrées une seule fois. Avant (31/12/2026), __nearMeShow remettait 20 km plusieurs
  // secondes après le choix, et des cartes changeaient sous les yeux (Villaines-les-Rochers, L'Isle-sur-la-Sorgue).
  function rayon(k) {
    state.radiusKm = k;
    var r = document.getElementById("radius-range"); if (r) r.value = k;
    var v = document.getElementById("radius-value"); if (v && typeof formatRadius === "function") v.textContent = formatRadius(k);
    document.querySelectorAll("#radius-presets .chip-btn").forEach(function (b) { b.classList.toggle("active", Number(b.dataset.radius) === k); });
  }
  // on ne compte que les vraies sorties (pas « Divers », lieux, bars)
  function vraies() { return baseVisibleEvents().filter(function (e) { return e && !e.isPlace && !e.isBar && e.category !== "Divers" && e.category !== "À voir" && e.category !== "Bar"; }); }
  function go(lat, lng, label, km, commune, retour) {
    var pos = { lat: lat, lng: lng }, L = { lat: lat, lng: lng, label: label, commune: !!commune, km: km, attend: true }, k = km, fini = false;
    function ici() { return window.__wzLocal === L && state.userPos && state.userPos.lat === lat && state.userPos.lng === lng; }
    try {
      state.userPos = pos; window.__wzLocal = L;
      if (typeof nearestCityKey === "function") state.city = nearestCityKey() || state.city;   // comme « Me localiser » ; avant, la ville restait Paris
      state.selectedPeriod = null; state.selectedCategories = new Set(); state.selectedArrondissement = null;
      __hasPickedCity = true; __hasPickedFilter = true;
      rayon(k); renderDiscover();
      if (!retour) {
        var arr = document.getElementById("arrondissement-select"); if (arr) arr.value = "";
        if (typeof __ensureArrivalBackButton === "function") __ensureArrivalBackButton();
        if (typeof __ensureExploreCityBadge === "function") __ensureExploreCityBadge();
        window.scrollTo(0, 0);
      }
      label2(label); paintMsg();
    } catch (e) { console.error("Autour de " + label, e); }
    function fin() {
      if (fini) return; fini = true; L.attend = false; if (!ici()) return;
      try { var t = vraies(); L.total = t.length; L.pres15 = t.filter(function (e) { return e.distance <= 15; }).length; } catch (e) {}
      renderDiscover(); label2(label); paintMsg();
      if (k > km && !retour && typeof showShareToast === "function") showShareToast("Peu de sorties tout près : j'ai élargi à " + k + " km autour de " + label + ".");
    }
    setTimeout(fin, 12000);   // réseau très lent : on montre ce qu'on a
    (function suite() {
      (window.__wzEnsureData ? window.__wzEnsureData() : Promise.resolve()).then(function () {
        if (fini) return; if (!ici() || state.radiusKm !== k) return fin();   // autre choix, ou rayon changé à la main
        var n = vraies().length;
        if (n >= 6 || k >= 50) return fin();
        k = k < 30 ? 30 : 50; rayon(k); suite();
      }).catch(fin);
    })();
  }
  // commune choisie la dernière fois : posée avant le premier dessin, sinon les sorties de Paris seraient demandées pour rien (fast-open.js prend la suite)
  try {
    var cr = window.__wzCommuneRetour && window.__wzCommuneRetour();
    if (cr && !state.userPos) { state.userPos = { lat: cr.lat, lng: cr.lng }; state.radiusKm = cr.km || 15; window.__wzLocal = { lat: cr.lat, lng: cr.lng, label: cr.label, commune: true, km: cr.km, attend: true }; }
  } catch (e) {}
  window.__wzAllerCommune = function (c) { go(c.lat, c.lng, c.label, c.km, true, true); };   // retour d'un visiteur (fast-open.js)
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
    var qn = fold(q); if (!qn || !COM) return [];
    if (qn.length < 2) return COM.filter(function (c, i) { return COMF[i] === qn; });   // Y, dans la Somme : son nom entier est une seule lettre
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
    var old = host.querySelector(".wz-com-res"), sig = COM ? communeHits(q).map(function (c) { return c[0] + "|" + c[1]; }).join() : "";
    // mêmes propositions : on garde les boutons (refaits sous le doigt, le toucher se perdait)
    if (old && sig && old.getAttribute("data-s") === sig) return;
    if (old) old.remove();
    if (!COM && comEchec) {
      var m = document.createElement("div"); m.className = "wz-com-res";
      m.innerHTML = "<p class='wz-com-off'></p>"; m.firstChild.textContent = MSG_HORS_LIGNE;
      host.appendChild(m); return;
    }
    var hits = communeHits(q); if (!hits.length) return;
    var box = document.createElement("div"); box.className = "wz-com-res";
    var h = document.createElement("div"); h.className = "wz-com-h"; h.textContent = "Communes";
    box.appendChild(h); box.setAttribute("data-s", sig);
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
  function deLa(n) { return /^Le /.test(n) ? "du " + n.slice(3) : /^Les /.test(n) ? "des " + n.slice(4) : (/^([aeiouœæ]|y[^aeiou ])/i.test(n.normalize("NFD")) ? "d'" : "de ") + n; }
  function aLa(n) { return /^Le /.test(n) ? "au " + n.slice(3) : /^Les /.test(n) ? "aux " + n.slice(4) : "à " + n; }
  window.__wzDeLa = deLa;   // « autour de Die », « autour d'Épernay », « autour du Mans » (nouveau/nouveau.js)
  // moins de 6 sorties à 15 km, toutes dates confondues : une porte pour en ajouter une. Sans aucune sortie, sous la phrase ; sinon après les cartes.
  // C'est aussi la place de « Deviens Whazupeur » : whazupeurs.js, quand il existe, remplace le contenu (data-wz-inviter = commune, data-nb = sorties proches).
  function invitation(L, box) {
    var d = document.getElementById("wz-com-inviter"), liste = document.getElementById("event-list");
    if (!L || L.attend || !(L.pres15 < 6) || !liste) { if (d) d.remove(); return; }
    if (!d || d.getAttribute("data-wz-inviter") !== L.label || d.getAttribute("data-nb") !== String(L.pres15)) {
      if (d) d.remove();
      d = document.createElement("div"); d.id = "wz-com-inviter"; d.setAttribute("data-wz-inviter", L.label); d.setAttribute("data-nb", L.pres15);
      var b = document.createElement("button"); b.type = "button"; b.className = "wz-com-plus"; b.textContent = "Tu connais une sortie près " + deLa(L.label) + " ? Publie ton événement";
      b.onclick = function () { showView("publish"); }; d.appendChild(b);
    }
    var dedans = !L.total;
    if (dedans ? d.parentNode !== box : d.previousElementSibling !== liste) {
      d.style.cssText = dedans ? "" : "margin:12px 16px 20px;order:" + (parseInt(getComputedStyle(liste).order, 10) || 0);
      if (dedans) box.appendChild(d); else liste.parentNode.insertBefore(d, liste.nextSibling);
      if (window.__wzpInviter) window.__wzpInviter();
    }
  }
  function paintMsg() {
    try {
      var box = document.getElementById("wz-com-msg");
      var L = window.__wzLocal, actif = L && L.commune && state.userPos && state.userPos.lat === L.lat && state.userPos.lng === L.lng;
      if (!actif || document.body.classList.contains("wz-nocity")) { if (box) box.remove(); invitation(null); return; }
      if (window.__wzDataLoading && !L.attend) return;
      var evs = visibleEvents().filter(function (e) { return e && !e.isPlace && !e.isBar && e.category !== "À voir" && e.category !== "Bar"; });
      var km = Math.round(state.radiusKm), txt;
      if (L.attend) evs = [];
      var pres = evs.filter(function (e) { return e.distance <= 3; }).length;
      var tres = evs.filter(function (e) { return e.distance <= 15; }).length, nb = function (n) { return n.toLocaleString("fr-FR") + (n > 1 ? " sorties" : " sortie"); };
      var p = evs.length && evs.reduce(function (a, b) { return b.distance < a.distance ? b : a; }), ou = p && communeProche(p.lat, p.lng);
      var proche = p ? "la plus proche" + (ou && ou !== L.label ? " " + aLa(ou) : "") + ", à " + Math.round(p.distance) + " km." : "";
      if (L.attend) txt = "Je cherche les sorties " + aLa(L.label) + " et autour…";
      else if (!evs.length) { txt = "Aucune sortie " + aLa(L.label) + " pour l'instant, ni à moins de " + km + " km." + (state.selectedPeriod || state.selectedCategories.size ? " Essaie une autre date ou une autre envie." : ""); }
      // rayon élargi : le dire, et dire combien de sorties sont vraiment proches (demande d'Eric, 31/12/2026)
      else if (km > 15 && !tres) { txt = "Aucune sortie à moins de 15 km " + deLa(L.label) + ". Plus loin, jusqu'à " + km + " km : " + nb(evs.length) + ", " + proche; }
      else if (km > 15 && tres < evs.length) { txt = (tres < 6 ? "Peu de sorties près " + deLa(L.label) + " : " : "Près " + deLa(L.label) + " : ") + tres + " à moins de 15 km. Plus loin, jusqu'à " + km + " km : " + (evs.length - tres).toLocaleString("fr-FR") + (evs.length - tres > 1 ? " autres." : " autre."); }
      else if (pres) txt = nb(evs.length) + " " + aLa(L.label) + " et autour (" + km + " km).";
      else txt = "Aucune sortie " + aLa(L.label) + " pour l'instant. Voici celles autour : " + proche;
      // une date est choisie : le dire, pour ne pas laisser croire qu'il n'y a jamais rien
      var sp = state.selectedPeriod, quand = !sp || L.attend ? "" : { today: "Aujourd'hui", "wz-tonight": "Ce soir", tomorrow: "Demain", "wz-weekend": "Ce week-end" }[sp] || "À cette date";
      if (quand) txt = quand + ", " + txt.charAt(0).toLowerCase() + txt.slice(1).replace(" pour l'instant", "");
      if (!box) {
        var anchor = document.getElementById("wz-count") || document.getElementById("wz-slogan") || document.getElementById("event-list");
        if (!anchor || !anchor.parentNode) return;
        box = document.createElement("div"); box.id = "wz-com-msg"; box.setAttribute("aria-live", "polite");
        if (anchor.id === "event-list") anchor.parentNode.insertBefore(box, anchor); else anchor.parentNode.insertBefore(box, anchor.nextSibling);
      }
      if (box.getAttribute("data-t") !== txt) { box.setAttribute("data-t", txt); box.textContent = txt; }
      invitation(L, box);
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
