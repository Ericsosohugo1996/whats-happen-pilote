// Whazup — la carte de l'accueil : les sorties de la date choisie, regroupées quand elles sont proches.
// - une étiquette = une sortie (genre + heure) ; un rond avec un nombre = plusieurs sorties : on touche pour s'en approcher ;
// - toucher une étiquette montre la sortie en bas de la carte, toucher cette fiche l'ouvre ;
// - bars et lieux ouverts toute l'année : cachés, sauf si on les demande (bouton) ou si leur filtre est choisi ;
// - la carte garde sa position quand la page se met à jour ; rien n'est dessiné tant qu'elle est fermée (page plus légère).
// Même bibliothèque (Leaflet) et même fond de carte qu'avant : rien d'ajouté.
// À placer APRÈS nouveau.js. POUR ANNULER : retirer la ligne <script src="nouveau/carte.js"> dans index.html (l'ancienne carte revient).
(function () {
  "use strict";
  if (typeof renderMap !== "function") return;
  var ancienne = renderMap, box = document.getElementById("map-mock"), el = document.getElementById("discover-leaflet-map");
  if (!box || !el) return;
  var ICO = { "Musique": "🎵", "Musique classique": "🎻", "Spectacles": "🎭", "Théâtre": "🎭", "Soirée": "🎉", "Festival": "🎪", "Expo": "🖼️", "Sport": "⚽", "Marché": "🛍️", "Brocante": "🧺", "Famille": "🎈", "Bar": "🍸", "À voir": "🏛️" };
  var map = null, couche = null, liste = [], sig = "", lieux = false, choisi = "", fiche = null, bouton = null, vide = null;
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var ferme = function () { return box.classList.contains("hidden"); };

  function sorties() {
    var p = state.selectedPeriod, t = window.__wzIsoDay(0), jour = p === "tomorrow" ? window.__wzIsoDay(1) : /^\d{4}-\d{2}-\d{2}$/.test(p || "") ? p : "";
    var L = baseVisibleEvents().filter(function (e) { return e.lat && e.lng && (e.isPlace || e.isBar || !e.date || e.date >= t) && matchesPeriod(e, p); });
    var ev = L.filter(function (e) { return !e.isPlace && !e.isBar && e.date; }), li = L.filter(function (e) { return e.isPlace || e.isBar || !e.date; });
    // déjà terminé aujourd'hui (heure de fin connue, sinon commencé depuis plus d'1 h 30) : pas sur la carte
    var hm = function (d) { return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }, n = new Date(), now = hm(n), tot = n.getHours() * 60 + n.getMinutes() > 90 ? hm(new Date(n - 54e5)) : "";
    if (window.__wzJourAffiche) ev = ev.filter(function (e) { return window.__wzJourAffiche(e, p); });   // même règle que la liste (soiree-order.js)
    else ev = ev.filter(function (e) {
      if (e.date !== t || (jour && jour !== t) || !e.time || e.time === "00:00") return true;
      var d = (e.horaires && e.horaires.debut) || e.time, f = e.horaires && e.horaires.fin;
      return f && f > d ? f > now : f ? true : d >= tot;
    });
    if (jour) ev = ev.map(function (e) { return e.date < jour ? Object.assign({}, e, { date: jour }) : e; });
    ev.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.time || "99") < String(b.time || "99") ? -1 : 1; });
    li.sort(function (a, b) { return a.distance - b.distance; });
    return { ev: ev, li: li };
  }
  function etiquette(e) {
    if (e.isPlace || e.isBar || !e.date) return "";
    var p = state.selectedPeriod, m = /^(\d{1,2}):(\d{2})/.exec((e.horaires && e.horaires.debut) || e.time || "");
    if (!p || p === "wz-weekend" || /^range/.test(p)) return +e.date.slice(8) + "/" + e.date.slice(5, 7);
    return m && e.time !== "00:00" ? +m[1] + " h" + (m[2] === "00" ? "" : " " + m[2]) : "";
  }

  function creer() {
    map = L.map(el, { zoomControl: true, zoomSnap: 0.5 });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", maxZoom: 19 }).addTo(map);
    couche = L.layerGroup().addTo(map);
    map.on("zoomend", dessiner); map.on("click", function () { montrer(null); });
    bouton = document.createElement("button"); bouton.type = "button"; bouton.className = "nv-cl"; bouton.addEventListener("click", function () { lieux = !lieux; sig = ""; tout(true); }); box.appendChild(bouton);
    fiche = document.createElement("div"); fiche.className = "nv-cf"; fiche.hidden = true; box.appendChild(fiche);
    vide = document.createElement("p"); vide.className = "nv-cv"; vide.hidden = true; box.appendChild(vide);
    fiche.addEventListener("click", function (e) { var b = e.target.closest("[data-ev]"); if (b) openDetail(b.dataset.ev); else if (e.target.closest(".nv-cx")) montrer(null); });
    fiche.addEventListener("error", function (e) { if (e.target.tagName === "IMG" && !e.target._wz) e.target.style.visibility = "hidden"; }, true);
  }
  // vue de départ : la zone où sont la plupart des sorties (pas la plus lointaine)
  function cadrer() {
    var r = referencePoint(), L2 = liste.filter(function (e) { return e.distance != null; }).sort(function (a, b) { return a.distance - b.distance; });
    L2 = L2.slice(0, Math.max(1, Math.ceil(L2.length * 0.7))).filter(function (e) { return e.distance < 15; });
    if (state.userPos || L2.length < 2) return map.setView([r.lat, r.lng], 13, { animate: false });
    map.fitBounds(L.latLngBounds(L2.map(function (e) { return [e.lat, e.lng]; })), { padding: [46, 46], maxZoom: 15, animate: false });
  }
  // regroupement : tout ce qui se toucherait à l'écran (48 px) devient un seul rond
  function groupes() {
    var z = map.getZoom(), G = [], cases = {}, R = 48;
    liste.forEach(function (e) {
      var p = map.project([e.lat, e.lng], z), cx = Math.floor(p.x / R), cy = Math.floor(p.y / R), best = null, bd = R * R, i, j;
      for (i = -1; i < 2; i++) for (j = -1; j < 2; j++) (cases[(cx + i) + "," + (cy + j)] || []).forEach(function (g) { var d = (g.p.x - p.x) * (g.p.x - p.x) + (g.p.y - p.y) * (g.p.y - p.y); if (d < bd) { bd = d; best = g; } });
      if (best) best.l.push(e); else { best = { p: p, l: [e] }; G.push(best); (cases[cx + "," + cy] = cases[cx + "," + cy] || []).push(best); }
    });
    return G;
  }
  function dessiner() {
    if (!map || ferme()) return;
    couche.clearLayers();
    if (state.userPos) L.marker([state.userPos.lat, state.userPos.lng], { icon: userLocationIcon(), interactive: false }).addTo(couche);
    groupes().forEach(function (g) {
      var e = g.l[0], n = g.l.length, on = g.l.some(function (x) { return x.id === choisi; }), t = n > 1 ? "" : etiquette(e), la = 0, lo = 0, s = n > 1 ? (n > 99 ? 50 : n > 9 ? 44 : 38) : 0;
      g.l.forEach(function (x) { la += +x.lat; lo += +x.lng; });
      var nom = n > 1 ? n + " sorties ici" : e.title + (t ? ", " + t : "");
      var ic = L.divIcon({ className: "nv-cm", iconSize: [0, 0], html: '<span class="' + (n > 1 ? "nv-cg" : "nv-ce") + (on ? " on" : "") + '"' + (s ? ' style="width:' + s + "px;height:" + s + 'px"' : "") + ">" + (n > 1 ? n : '<i>' + (ICO[e.category] || "✨") + "</i>" + (t ? "<b>" + t + "</b>" : "")) + "</span>" });
      L.marker([la / n, lo / n], { icon: ic, title: nom, alt: nom, zIndexOffset: on ? 900 : n > 1 ? 200 : 0 }).on("click", function () { toucher(g); }).addTo(couche);
    });
  }
  function toucher(g) {
    var b = L.latLngBounds(g.l.map(function (e) { return [e.lat, e.lng]; })), ecart = map.distance(b.getSouthWest(), b.getNorthEast());
    if (g.l.length > 1 && ecart > 60 && map.getZoom() < 17.5) return map.fitBounds(b, { padding: [60, 60], maxZoom: Math.min(18, Math.max(map.getZoom() + 2, 15)) });
    montrer(g.l);
  }
  function montrer(l) {
    if (!l) { if (!choisi && fiche.hidden) return; choisi = ""; fiche.hidden = true; return dessiner(); }
    choisi = l[0].id; fiche.hidden = false;
    fiche.innerHTML = '<button type="button" class="nv-cx" aria-label="Fermer">×</button><div class="nv-cr">' + l.slice(0, 20).map(function (e) {
      var w = window.__nvQuand ? window.__nvQuand(e) : { pill: "", more: "" }, ph = /^https?:|^photos-/.test(e.photo || "") && !e.photoGeneric && !/llustration/.test(String(e.photoCredit || ""));
      return '<button type="button" class="nv-cs" data-ev="' + esc(e.id) + '"><span class="nv-ci">' + (ph ? '<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' + esc(e.photo) + '">' : ICO[e.category] || "✨") + "</span><span><small>" + esc(w.pill || w.more) + "</small><b>" + esc(window.WzSelection ? window.WzSelection.titre(e) : e.title) + "</b><small>" + esc(String(e.place || "").split(",")[0]) + "</small></span></button>";
    }).join("") + "</div>";
    dessiner();
    map.panInside([l[0].lat, l[0].lng], { paddingTopLeft: [60, 80], paddingBottomRight: [60, 180] });   // reste visible au-dessus de la fiche
  }

  function tout(recadre) {
    if (ferme() || typeof L === "undefined" || document.body.classList.contains("wz-nocity")) return;
    if (!map) creer();
    var S = sorties(), cats = state.selectedCategories, veut = !!(cats && (cats.has("Bar") || cats.has("À voir")));
    var avec = lieux || veut, l = S.ev.concat(avec ? S.li.slice(0, 150) : []);
    var ici = [state.city, state.userPos ? state.userPos.lat : "", state.selectedPeriod, Array.from(cats || []), typeof __searchQuery !== "undefined" ? __searchQuery : "", state.selectedArrondissement].join("|"), s = ici + "|" + avec + "|" + l.length;
    map.invalidateSize({ pan: false });
    bouton.hidden = veut || !S.li.length; bouton.textContent = lieux ? "Cacher bars et lieux" : "＋ Bars et lieux"; bouton.setAttribute("aria-pressed", String(lieux));
    if (s === sig && !recadre) return;
    var neuf = ici !== tout.ici || !liste.length; tout.ici = ici; sig = s; liste = l;
    vide.hidden = !!l.length || !!window.__wzDataLoading; vide.textContent = "Pas de sortie à montrer ici pour cette date.";
    if (neuf || recadre) { choisi = ""; fiche.hidden = true; }
    if (neuf) cadrer();
    dessiner();
  }

  renderMap = function () { try { tout(); } catch (e) { console.error("carte :", e); } }; // eslint-disable-line no-global-assign
  renderMap.__ancienne = ancienne;
  box.classList.add("nv-carte");
  new MutationObserver(function () { if (!ferme()) setTimeout(function () { tout(); }, 30); }).observe(box, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", function () { if (map && !ferme()) map.invalidateSize(); });
})();
