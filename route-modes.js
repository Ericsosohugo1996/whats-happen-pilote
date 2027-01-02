// Distances honnêtes + itinéraire à pied / à vélo / en transports.
// - « À 2,3 km de toi » si la position est connue, sinon « du centre de <ville> ».
// - Fenêtre Itinéraire : onglets 🚶 À pied · 🚲 Vélo (tracé réel sur la carte pour pied et vélo)
//   + bouton 🚇 Transports en commun : ouvre l'appli de cartes du téléphone (lien Google Maps,
//   départ = position de l'utilisateur, sans clé d'API, rien n'est stocké). Masqué si le lieu
//   n'a ni coordonnées fiables ni rue connue.
// - Durées : UN SEUL calcul (minutesPour) pour la fiche et la fenêtre « Comment y aller ».
//   Avec la position connue, la distance réelle par les rues (même serveur, même tracé) ;
//   sinon, la distance à vol d'oiseau × 1,3. Les tracés restent en mémoire le temps de la visite.
// Pour tout annuler : retirer la ligne <script src="route-modes.js"> dans index.html.
(function () {
  "use strict";
  var MODES = {
    foot: { ico: "🚶", label: "À pied", srv: "routed-foot", speed: 5, color: "#E85D3D" },
    bike: { ico: "🚲", label: "Vélo", srv: "routed-bike", speed: 15, color: "#2A9D8F" }
  };
  var cur = "foot", ev = null, from = null, token = 0;

  function fmtMin(m) {
    m = Math.max(1, Math.round(m));
    if (m < 60) return m + " min";
    var h = Math.floor(m / 60), r = m % 60;
    return h + " h" + (r ? " " + (r < 10 ? "0" : "") + r : "");
  }
  function fmtKm(k) { return k < 1 ? Math.round(k * 1000) + " m" : (Math.round(k * 10) / 10).toString().replace(".", ",") + " km"; }
  // LE calcul unique de durée. km = distance par les rues si « parRoute », sinon à vol d'oiseau
  // (× 1,3 = détour moyen par les rues). Même vitesse : 5 km/h à pied, 15 km/h à vélo.
  function minutesPour(km, mode, parRoute) { return ((parRoute ? km : km * 1.3) / MODES[mode].speed) * 60; }
  window.__wzTravelMin = function (km, mode, parRoute) { return Math.max(1, Math.round(minutesPour(km, mode || "foot", parRoute))); };

  // tracés calculés (mémoire seulement, rien n'est enregistré) : clé = lieu + mode + départ
  var ROUTES = {};
  function rkey(e, m, f) { return e.lat.toFixed(5) + "," + e.lng.toFixed(5) + "|" + m + "|" + f.lat.toFixed(4) + "," + f.lng.toFixed(4); }
  function route(e, m, f) {
    var k = rkey(e, m, f);
    if (!ROUTES[k]) {
      var u = "https://routing.openstreetmap.de/" + MODES[m].srv + "/route/v1/driving/" + f.lng + "," + f.lat + ";" + e.lng + "," + e.lat + "?overview=full&geometries=geojson";
      ROUTES[k] = fetch(u).then(function (r) { return r.json(); }).then(function (j) {
        var rt = j && j.routes && j.routes[0];
        if (!rt || !rt.geometry) throw new Error("none");
        return { km: rt.distance / 1000, ll: rt.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }) };
      });
      ROUTES[k].then(function (r) { ROUTES[k].done = r; }, function () { delete ROUTES[k]; });
    }
    return ROUTES[k];
  }
  function known(e, m, f) { var p = f && ROUTES[rkey(e, m, f)]; return p && p.done; }

  // durée affichée pour un lieu : par la route si déjà connue, sinon estimation
  function dureePour(e, m) {
    var f = state.userPos, r = known(e, m, f);
    return r ? minutesPour(r.km, m, true) : minutesPour(distanceToEvent(e), m, false);
  }

  function ligne(e) {
    var d = distanceToEvent(e);
    if (!fiable(e)) return state.userPos ? "📍 À environ " + fmtKm(d) + " de toi" : "📍 Distance exacte inconnue";
    var who = state.userPos ? "de toi" : "du centre-ville";
    var s = "📍 À " + fmtKm(d) + " " + who;
    if (d <= 3) s += " · 🚶 " + fmtMin(dureePour(e, "foot")) + " · 🚲 " + fmtMin(dureePour(e, "bike"));
    else if (d <= 25) s += " · 🚲 " + fmtMin(dureePour(e, "bike"));
    return s;
  }
  function majFiche(e) {
    if (!e || state.currentEventId !== e.id) return;
    var n = el("detail-distance"); if (n) n.textContent = ligne(e);
  }

  // texte de la fiche : distance + temps ; avec la position connue, on demande le tracé réel
  // (le même que celui de la fenêtre « Comment y aller ») et on remet la ligne à jour.
  window.__wzDistLine = function (e) {
    var d = distanceToEvent(e), f = state.userPos;
    if (f && fiable(e) && d <= 25) {
      (d <= 3 ? ["foot", "bike"] : ["bike"]).forEach(function (m) {
        if (!known(e, m, f)) route(e, m, f).then(function () { majFiche(e); }, function () {});
      });
    }
    return ligne(e);
  };

  // coordonnées fiables : nombres valides, pas (0,0), pas une position posée par défaut
  // au centre exact de la ville (≈ 30 m), pas marquées approximatives.
  function fiable(e) {
    if (!e) return false;
    var la = +e.lat, ln = +e.lng;
    if (!isFinite(la) || !isFinite(ln) || (!la && !ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) return false;
    if (e.approx || e.noGeo || e.geoApprox) return false;
    try {
      var c = typeof CITIES !== "undefined" && (CITIES[e.city] || CITIES[state.city]);
      if (c && haversineKm(la, ln, c.lat, c.lng) < 0.03) return false;
    } catch (x) {}
    return true;
  }
  // Destination NOMMÉE : « salle, adresse » pour un événement, « nom du lieu, adresse » pour un lieu.
  // Sans adresse exploitable (ni numéro, ni code postal, ni nom de la ville) : repli sûr sur les coordonnées.
  function nomVille(e) { try { var c = CITIES[e.city] || CITIES[state.city]; return c && c.name || ""; } catch (x) { return ""; } }
  function destination(e) {
    var place = String(e.place || "").replace(/\s+/g, " ").trim(), titre = String(e.title || "").trim(), v = nomVille(e);
    var t = e.isPlace ? (place && place.toLowerCase().indexOf(titre.toLowerCase()) < 0 ? titre + ", " + place : place || titre) : place;
    if (!t || t.length < 6) return null;
    var fold = function (x) { return String(x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); };
    var adresse = /\d/.test(t) || (v && fold(t).indexOf(fold(v)) >= 0);
    if (!adresse && !v) return null;
    if (!adresse) t += ", " + v;
    return t.slice(0, 200);
  }
  // Transports en commun : Plans et Google Maps cherchent eux-mêmes l'adresse écrite. Une rue connue suffit donc,
  // même si la position de la salle manque (« La Nouvelle Seine, 3 quai de Montebello », 26 déc. 2026 : bouton caché à tort).
  var RUE = /(^|[\s,(])(rue|avenue|av\.?|bd|boulevard|quai|place|chemin|route|cours|impasse|all[ée]es?|esplanade|square|promenade|passage|faubourg)\s+(d[eu]s? |de la |de l['’]|la |le |les )?[\p{L}\d]/iu;
  function transports(e) { return fiable(e) || !!e && RUE.test(String(e.place || "")) && !!destination(e); }
  function coords(e) { return (+e.lat).toFixed(6) + "," + (+e.lng).toFixed(6); }
  // Point de départ (15 déc. 2026) : la position de l'utilisateur, SEULEMENT si Whazup la connaît déjà (géolocalisation
  // acceptée). Sinon, rien : Plans et Google Maps gardent leur comportement habituel.
  function depart() {
    var u = typeof state !== "undefined" && state && state.userPos; if (!u) return null;
    var la = +u.lat, ln = +u.lng;
    if (!isFinite(la) || !isFinite(ln) || (!la && !ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) return null;
    return la.toFixed(6) + "," + ln.toFixed(6);
  }
  function lienGoogle(e) {   // site / appli Google Maps (Android, ordinateur, iPhone)
    var d = e.exact ? null : destination(e), o = depart();
    return "https://www.google.com/maps/dir/?api=1" + (o ? "&origin=" + o : "") + "&destination=" + encodeURIComponent(d || coords(e)) + "&travelmode=transit";
  }
  // Plans (Apple), présent sur tous les iPhone : dirflg=r = transports en commun ; sll = près du lieu.
  // Une adresse à découvrir (exact : position sûre, mais nom peu connu ou numéro de rue approché) : ses coordonnées, pas son nom,
  // que Plans pourrait confondre. Forme d'adresse officielle d'Apple depuis iOS 18.4, l'ancienne avant.
  function lienPlans(e) {
    var d = e.exact ? null : destination(e);
    var o = depart(), v = /(?:OS |Version\/)(\d+)[_.](\d+)/.exec(UA);
    if (e.exact && v && (+v[1] > 18 || +v[1] === 18 && +v[2] >= 4)) return "https://maps.apple.com/directions?" + (o ? "source=" + o + "&" : "") + "destination=" + coords(e) + "&mode=transit";
    return "https://maps.apple.com/?" + (o ? "saddr=" + o + "&" : "") + "daddr=" + encodeURIComponent(d || coords(e)) + "&sll=" + coords(e) + "&dirflg=r";
  }
  // Android (navigateur ou appli Whazup) : on demande directement l'appli Google Maps ;
  // si elle n'est pas installée, le téléphone ouvre le même itinéraire sur le site Google Maps.
  var UA = navigator.userAgent || "";
  var ANDROID = /Android/i.test(UA);
  var IOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  function lienAndroid(u) {
    return "intent://" + u.replace(/^https:\/\//, "") + "#Intent;scheme=https;package=com.google.android.apps.maps;S.browser_fallback_url=" + encodeURIComponent(u) + ";end";
  }
  // iPhone (15 déc. 2026) : plus de lien vers l'appli Google Maps (sans elle, l'iPhone ouvrait l'App Store puis le site
  // SANS destination). Google Maps = le lien web complet (destination nommée + transports), qui ouvre l'appli si elle est
  // installée, sinon le site, directement sur l'itinéraire en transports.

  function el(id) { return document.getElementById(id); }
  function status(t) { var s = el("itinerary-status"); if (s) s.textContent = t; }

  function buildUI() {
    var modal = el("itinerary-modal");
    if (!modal || el("wz-rt-tabs")) return;
    var h = modal.querySelector("h3"); if (h) h.textContent = "🧭 Comment y aller";
    var tabs = document.createElement("div");
    tabs.id = "wz-rt-tabs";
    tabs.innerHTML = '<button type="button" data-m="foot" class="on">🚶 À pied</button><button type="button" data-m="bike">🚲 Vélo</button>' +
      '<a id="wz-rt-transit" href="#" target="_blank" rel="noopener" hidden>🚇 Transports en commun</a>';
    // Transports en commun (15 déc. 2026, décision d'Eric) : sur iPhone, UNIQUEMENT Plans (Apple), ouvert directement
    // (le bouton Google Maps renvoyait vers l'App Store quand l'appli n'est pas installée) ; Android : Google Maps.
    var aide = document.createElement("div");
    aide.id = "wz-rt-tc-aide"; aide.hidden = true;
    aide.textContent = IOS
      ? "L'itinéraire s'ouvre dans Plans (Apple), en transports en commun. Si Plans affiche un autre mode, touche « Transports » en haut de l'itinéraire."
      : "Si l'appli s'ouvre en mode voiture, touche l'icône 🚇 (transports) en haut de l'itinéraire.";
    var map = el("itinerary-map"); map.parentNode.insertBefore(tabs, map);
    map.parentNode.insertBefore(aide, map);
    tabs.querySelector("#wz-rt-transit").addEventListener("click", function () { aide.hidden = false; });
    var loc = document.createElement("button");
    loc.type = "button"; loc.id = "wz-rt-loc"; loc.hidden = true;
    loc.textContent = "📍 Me localiser";
    loc.addEventListener("click", locate);
    map.parentNode.insertBefore(loc, map);
    var css = document.createElement("style");
    css.textContent = "#wz-rt-tabs button[hidden]{display:none!important}#wz-rt-tabs{display:flex;gap:6px;margin:0 0 10px}#wz-rt-tabs button{flex:1;padding:10px 4px;border-radius:12px;border:1.5px solid #D5DAE6;background:#fff;color:#14213D;font-weight:700;font-size:13px;line-height:1.2;font-family:inherit;cursor:pointer}#wz-rt-tabs button.on{background:#E85D3D;border-color:#E85D3D;color:#fff}" +
      "#wz-rt-tabs a{flex:1.35;display:flex;align-items:center;justify-content:center;text-align:center;padding:10px 4px;border-radius:12px;border:1.5px solid #D5DAE6;background:#fff;color:#14213D;font-weight:700;font-size:13px;line-height:1.2;font-family:inherit;text-decoration:none;cursor:pointer}#wz-rt-tabs a[hidden]{display:none}" +
      "#wz-rt-tc-aide[hidden]{display:none}" +
      "#wz-rt-tc-aide{margin:-2px 0 10px;font-size:12.5px;line-height:1.35;color:#4A5568}";
    css.textContent += "#wz-rt-loc{display:block;width:100%;margin:0 0 10px;padding:12px;border-radius:14px;border:0;background:#E8655A;color:#fff;font-weight:700;font-size:14px;line-height:1.2;font-family:inherit;cursor:pointer}#wz-rt-loc[disabled]{opacity:.6}#wz-rt-loc[hidden]{display:none}";
    css.textContent += "html body #itinerary-modal.wz-rt-lieu:not(.hidden){z-index:100001!important}#wz-rt-note[hidden]{display:none}";
    css.textContent += "#itinerary-gmaps-btn{display:none!important}body.wz-mapfull #wz-top{display:none!important}";
    css.textContent += "#wz-rt-full{position:absolute;top:10px;right:10px;z-index:1000;width:40px;height:40px;border-radius:12px;border:0;background:#fff;color:#14213D;font-size:20px;line-height:1;box-shadow:0 2px 8px rgba(0,0,0,.28);cursor:pointer}#itinerary-map{position:relative}#itinerary-map.wz-full{position:fixed!important;top:0;left:0;right:0;bottom:0;width:100%!important;height:100%!important;max-height:none!important;margin:0!important;border-radius:0!important;z-index:2147483000}#itinerary-map.wz-full #wz-rt-full{top:calc(env(safe-area-inset-top,0px) + 12px);right:12px;width:auto;padding:0 14px;font-weight:700;font-size:14px;line-height:40px;font-family:inherit}";
    document.head.appendChild(css);
    var fb = document.createElement("button");
    fb.type = "button"; fb.id = "wz-rt-full"; fb.setAttribute("aria-label", "Agrandir la carte"); fb.textContent = "⤢";
    function fixFs() { [60, 250, 600, 1200].forEach(function (d) { setTimeout(function () { if (typeof __itineraryMap !== "undefined" && __itineraryMap) { __itineraryMap.invalidateSize({ animate: false }); } }, d); }); }
    function setFull(on) {
      map.classList.toggle("wz-full", on); document.body.classList.toggle("wz-mapfull", on);
      fb.textContent = on ? "✕ Réduire" : "⤢";
      fb.setAttribute("aria-label", on ? "Réduire la carte" : "Agrandir la carte");
      fixFs();
    }
    fb.addEventListener("click", function (e) { e.stopPropagation(); setFull(!map.classList.contains("wz-full")); });
    ["mousedown","dblclick","touchstart"].forEach(function (t) { fb.addEventListener(t, function (e) { e.stopPropagation(); }); });
    map.appendChild(fb);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && map.classList.contains("wz-full")) { setFull(false); e.stopPropagation(); } }, true);
    new MutationObserver(function () { if (modal.classList.contains("hidden") && map.classList.contains("wz-full")) setFull(false); }).observe(modal, { attributes: true, attributeFilter: ["class"] });
    tabs.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-m]"); if (!b) return;
      select(b.getAttribute("data-m"));
    });
  }

  function select(m) {
    cur = m;
    [].forEach.call(document.querySelectorAll("#wz-rt-tabs button"), function (b) { b.classList.toggle("on", b.getAttribute("data-m") === m); });
    el("itinerary-map").style.display = "";
    var gm = el("itinerary-gmaps-btn"); if (gm) gm.style.display = "none";
    draw(m);
  }

  function lineFallback(m, why) {
    var d = distanceToEvent(ev);
    status((why ? why + " " : "") + "À vol d'oiseau : " + fmtKm(d) + " (~" + fmtMin(minutesPour(d, m, false)) + " " + (m === "bike" ? "à vélo" : "à pied") + ").");
    var map = ensureItineraryMap(); if (!map) return;
    __itineraryMarkers.clearLayers();
    var ref = from || referencePoint();
    L.marker([ref.lat, ref.lng], { icon: userLocationIcon() }).addTo(__itineraryMarkers);
    L.marker([ev.lat, ev.lng]).addTo(__itineraryMarkers);
    var line = L.polyline([[ref.lat, ref.lng], [ev.lat, ev.lng]], { color: MODES[m].color, weight: 3, dashArray: "6 6" }).addTo(__itineraryMarkers);
    map.fitBounds(line.getBounds(), { padding: [30, 30] });
    setTimeout(function () { if (__itineraryMap) __itineraryMap.invalidateSize(); }, 80);
  }

  function repere() {
    var map = ensureItineraryMap(); if (!map) return;
    __itineraryMarkers.clearLayers(); L.marker([ev.lat, ev.lng]).addTo(__itineraryMarkers); map.setView([ev.lat, ev.lng], 16);
    setTimeout(function () { if (__itineraryMap) __itineraryMap.invalidateSize(); }, 80);
  }

  function showLoc() { var b = el("wz-rt-loc"); if (b) b.hidden = !!from; }
  function locate() {
    var b = el("wz-rt-loc");
    if (!navigator.geolocation) { status("Ton appareil ne permet pas la localisation."); return; }
    if (b) { b.disabled = true; b.textContent = "📍 Localisation…"; }
    navigator.geolocation.getCurrentPosition(function (p) {
      state.userPos = { lat: p.coords.latitude, lng: p.coords.longitude };
      from = state.userPos; liens(); choisir();
      if (b) { b.disabled = false; b.textContent = "📍 Me localiser"; }
      select(cur);
    }, function (err) {
      if (b) { b.disabled = false; b.textContent = "📍 Me localiser"; }
      status(err && err.code === 1
        ? "Localisation refusée. Sur iPhone : Réglages > Confidentialité et sécurité > Service de localisation > Safari, puis réessaie."
        : "Position introuvable pour le moment. Réessaie dans un endroit dégagé.");
    }, { timeout: 10000, enableHighAccuracy: true });
  }

  // À pied jusqu'à 6 km, à vélo jusqu'à 25 km (mêmes limites que la fiche). Au-delà, seulement les transports : plus de « 21 h 47 à pied ».
  // Sans position, la distance d'une adresse à découvrir n'est pas estimée depuis le centre-ville : on demande la position.
  function ecart() { return ev.exact && !from ? 0 : distanceToEvent(ev); }
  function loin() { return ecart() > 25; }
  function choisir() {
    var d = ecart(), f = document.querySelector('#wz-rt-tabs [data-m="foot"]'), b = document.querySelector('#wz-rt-tabs [data-m="bike"]');
    if (f) f.hidden = d > 15; if (b) b.hidden = loin();
    cur = d > 6 ? "bike" : "foot";
  }

  function draw(m) {
    var my = ++token;
    showLoc();
    if (loin()) { lineFallback(m, ""); status("C’est à " + fmtKm(distanceToEvent(ev)) + (from ? " de toi" : " du centre-ville") + ", à vol d’oiseau." + (transports(ev) ? " Regarde plutôt les transports en commun." : "")); return; }
    // position de la salle inconnue : le repère est au centre-ville, on le dit au lieu de tracer un trajet faux
    if (!fiable(ev)) { lineFallback(m, ""); status("Position exacte inconnue : le repère montre le centre-ville." + (transports(ev) ? " Touche « Transports en commun » pour partir vers la vraie adresse." : "")); return; }
    if (!from && ev.exact) { repere(); status("Active ta position pour voir le trajet " + (m === "bike" ? "à vélo." : "à pied.")); return; }
    if (!from) { lineFallback(m, "Active ta position pour voir le trajet exact."); return; }
    status("Calcul de l'itinéraire…");
    var e0 = ev;
    route(ev, m, from).then(function (rt) {
      if (my !== token) return;
      // la vitesse du serveur est celle d'une voiture sur certains profils : on recalcule le temps
      // avec la distance réelle et le calcul unique (le même que sur la fiche)
      var km = rt.km;
      status(MODES[m].ico + " " + fmtKm(km) + " · ~" + fmtMin(minutesPour(km, m, true)) + (m === "bike" ? " à vélo" : " à pied"));
      majFiche(e0);
      var map = ensureItineraryMap(); if (!map) return;
      __itineraryMarkers.clearLayers();
      var ll = rt.ll;
      L.marker([from.lat, from.lng], { icon: userLocationIcon() }).addTo(__itineraryMarkers);
      L.marker([ev.lat, ev.lng]).addTo(__itineraryMarkers);
      var line = L.polyline(ll, { color: MODES[m].color, weight: 4 }).addTo(__itineraryMarkers);
      map.fitBounds(line.getBounds(), { padding: [30, 30] });
      setTimeout(function () { if (__itineraryMap) __itineraryMap.invalidateSize(); }, 80);
    }).catch(function () {
      if (my !== token) return;
      lineFallback(m, "Tracé indisponible pour le moment.");
    });
  }

  // liens « Transports en commun » (refaits quand la position arrive : le départ s'y ajoute)
  function liens() {
    var e = ev, tr = el("wz-rt-transit"); if (!e || !tr) return;
    var ok = transports(e); tr.hidden = !ok;
    // iPhone : Plans (Apple) ; Android : appli Google Maps (ou son site) ; ordinateur : site Google Maps
    tr.href = !ok ? "#" : IOS ? lienPlans(e) : ANDROID ? lienAndroid(lienGoogle(e)) : lienGoogle(e);
  }
  // une adresse (« Pizza » dans la recherche, « Cafés & tables sympas ») : son nom en titre, la fenêtre au-dessus de la recherche, un rappel pour les horaires
  function habiller(lieu) {
    var modal = el("itinerary-modal"), h = modal.querySelector("h3"), n = el("wz-rt-note"); if (h) h.textContent = lieu ? "🧭 " + lieu.title : "🧭 Comment y aller";
    modal.classList.toggle("wz-rt-lieu", !!lieu);
    if (!n) { n = document.createElement("div"); n.id = "wz-rt-note"; n.style.cssText = "margin:8px 0 0;font-size:12.5px;line-height:1.4;text-align:center;opacity:.75"; el("itinerary-status").insertAdjacentElement("afterend", n); }
    n.hidden = !lieu; n.textContent = lieu ? lieu.note || "" : "";
  }
  document.addEventListener("keydown", function (e) {
    var m = el("itinerary-modal"); if (e.key !== "Escape" || !m || m.classList.contains("hidden") || !m.classList.contains("wz-rt-lieu")) return;
    if (el("itinerary-map").classList.contains("wz-full")) return;   // la carte agrandie se réduit d'abord
    m.classList.add("hidden"); e.stopPropagation();
  }, true);

  // sans argument : la fiche ouverte. Avec un lieu ({ title, lat, lng, exact, note }) : ce lieu
  window.__wzOpenRoute = function (lieu) {
    lieu = lieu && lieu.lat ? lieu : null;
    var e = lieu || allEvents().find(function (x) { return x.id === state.currentEventId; });
    if (!e || !e.lat || !e.lng) return;
    ev = e; buildUI(); habiller(lieu);
    var tr = el("wz-rt-transit");
    if (tr) {
      liens();
      el("wz-rt-tc-aide").hidden = true;
      // sur Android, le lien « intent » s'ouvre sans nouvel onglet (sinon un onglet vide peut rester derrière)
      if (ANDROID) tr.removeAttribute("target"); else tr.target = "_blank";
    }
    var modal = el("itinerary-modal"); modal.classList.remove("hidden");
    from = state.userPos || null;
    var go = function () { choisir(); select(cur); };   // choisi une fois la position connue
    if (from) { go(); return; }
    status("Localisation en cours…");
    el("itinerary-map").style.display = "";
    ensureItineraryMap();
    if (!navigator.geolocation) { go(); return; }
    navigator.geolocation.getCurrentPosition(function (p) {
      state.userPos = { lat: p.coords.latitude, lng: p.coords.longitude };
      from = state.userPos; liens(); go();
    }, function () { go(); }, { timeout: 8000 });
  };
  // fiche déjà ouverte à l'arrivée de ce fichier (lien reçu, Google) : sa distance est remise au clair
  try { var v = el("view-detail"), e = v && !v.classList.contains("hidden") && state.currentEventId && findEventById(state.currentEventId); if (e) window.__wzDistLine(e), majFiche(e); } catch (x) {}
})();
