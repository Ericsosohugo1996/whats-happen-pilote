// Whazup — améliorations autour de l'accueil actuel. L'accueil garde son apparence : slogan, couleurs, boutons, rien ne bouge.
// Chacune se met en marche ou s'arrête toute seule, dans REGLAGES :
// - recherche : un seul écran, deux entrées (demande d'Eric, 23/12/2026 : plus la même chose aux deux endroits) :
//               · « Une idée ? » (barre du bas) : « tu as envie de quoi ? », les envies, l'aide en 3 questions, les restos et les bars (idea.js) ;
//               · la recherche de l'accueil : on écrit un lieu, un artiste, un titre ; pas d'envies, et toutes les dates au départ ;
// - reserver  : fiche avec « Réserver » quand la billetterie est connue, sinon un lien « Voir l'événement » ;
// - proches   : « Ce soir » et « Aujourd'hui » commencent par les sorties proches, les plus lointaines viennent après ;
// - visite    : (arrêtée, à décider) la visite guidée ne s'ouvre plus toute seule devant les sorties (elle reste sur ?tour=1) ;
// - idee      : (arrêtée, à décider) « Une idée ? » au milieu de la barre du bas, la photo souvenir à gauche.
// En ligne pour tout le monde. Avec POUR_TOUS à false : visible seulement avec ?essai=accueil (?essai=non pour arrêter).
// POUR ANNULER : mettre POUR_TOUS à false, ou retirer la ligne <script src="nouveau/ameliorations.js"> dans index.html.
(function () {
  "use strict";
  var REGLAGES = { recherche: true, reserver: true, proches: true, visite: false, idee: false };
  var POUR_TOUS = true, CLE = "wz_essai_accueil", on = POUR_TOUS;
  try {
    var essai = new URLSearchParams(location.search).get("essai");
    if (essai === "accueil") localStorage.setItem(CLE, "1"); else if (essai === "non") localStorage.removeItem(CLE);
    on = on || essai === "accueil" || !!localStorage.getItem(CLE);
    // pour comparer : &sans=recherche,reserver ou &avec=idee
    ["sans", "avec"].forEach(function (x, i) { (new URLSearchParams(location.search).get(x) || "").split(",").forEach(function (k) { if (REGLAGES.hasOwnProperty(k)) REGLAGES[k] = !!i; }); });
  } catch (e) {}
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var hero = $("#nv-hero"), champ = $("#nv-q"), R = window.WzRecherche;
  if (!on || !hero || !champ || !R) return;
  var BILLET = /(^|\.)(ticketmaster\.fr|shotgun\.live|fnacspectacles\.com|francebillet\.com|billetweb\.fr|helloasso\.com|weezevent\.com|digitick\.com|eventbrite\.(fr|com)|dice\.fm|seetickets\.com|yurplan\.com|billetreduc\.com)$/;
  var ROBOTS = /^(ticketmaster|shotgun|openagenda|datatourisme)$/;   // jamais le lien d'une sortie ajoutée par un visiteur
  document.body.classList.add("nv-am");
  if (REGLAGES.visite) window.__wzSansVisite = true;
  if (REGLAGES.recherche) recherche();
  if (REGLAGES.reserver) reserver();
  if (REGLAGES.proches) proches();
  if (REGLAGES.idee) ideeAuMilieu();
  style();

  // ---------- l'écran de recherche ----------
  function recherche() {
    // nom, mot écrit dans la recherche, étiquettes comprises par recherche.js, dessin, couleur (celles de « Une idée ? »), ce qu'il faut effacer pour l'enlever
    var ENVIES = [
      ["En amoureux", "En amoureux", ["En amoureux"], "💞", "verre", /(en |entre )?(amoureux|couple)|romantiques?/gi],
      ["Entre amis", "Entre amis", ["Entre amis"], "🎉", "bouger", /(entre|avec (mes|des|les)) (amis?|potes?|copains|copines)/gi],
      ["En famille", "En famille", ["Avec les enfants"], "👨‍👩‍👧", "flaner", /avec (les|des|mes) enfants|en famille|enfants?|familles?/gi],
      ["Rire", "Rire", ["Humour"], "😂", "table", /stand ?-?up|humour|humoristes?|comedy ?club|rire|rigoler/gi],
      ["Danser", "Danser", ["Soirées"], "🪩", "rire", /soir[ée]es?|clubbing|danser|en bo[iî]te/gi],
      ["Gratuit", "Gratuit", null, "🎁", "voir", /gratuite?s?|gratos/gi],
      ["Un concert", "Concert", ["Concerts"], "🎶", "vibrer", /concerts?|musiques?|\blive\b/gi],
      ["Un spectacle", "Spectacle", ["Spectacles"], "🎭", "rire", /spectacles?/gi],
      ["Une expo", "Expo", ["Expos"], "🖼️", "voir", /expo(sition)?s?/gi],
      ["Flâner", "Marché brocante", ["Marchés", "Brocantes"], "🧺", "flaner", /march[ée]s?|brocantes?|vides?[ -]greniers?|puces/gi],
      ["Du sport", "Sport", ["Sport"], "⚽", "bouger", /sports?|matchs?/gi],
      // réponses de « Une idée ? » : des adresses et des rencontres, pas des sorties datées
      ["Bien manger", "table", "idee", "🍽️", "table"], ["Boire un verre", "verre", "idee", "🍸", "verre"], ["Rencontrer", "monde", "idee", "🤝", "monde"]
    ], VISIBLES = 6;
    var MOMENTS = [["wz-tonight", "Ce soir"], ["today", "Aujourd’hui"], ["tomorrow", "Demain"], ["wz-weekend", "Ce week-end"], ["", "Toutes les dates"]];
    var svg = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
    var ec = document.createElement("div"); ec.id = "nv-rech"; ec.className = "hidden"; ec.setAttribute("role", "dialog"); ec.setAttribute("aria-modal", "true"); ec.setAttribute("aria-label", "Rechercher une sortie");
    ec.innerHTML = '<div class="nr"><div class="nr-h"><button type="button" class="nr-x" aria-label="Retour">' + svg('<path d="m15 5-7 7 7 7"/>') + '</button><input id="nv-rq" type="search" aria-label="Décris ton envie" placeholder="Une sortie en amoureux…" autocomplete="off" enterkeyhint="search"></div>' +
      '<h2 tabindex="-1"></h2><div class="nr-e" role="group" aria-label="Choisir une envie">' + ENVIES.map(function (e, i) { return '<button type="button" class="id-m id-' + e[4] + '" data-envie="' + i + '"' + (e[2] === "idee" ? "" : ' aria-pressed="false"') + (i < VISIBLES ? "" : " hidden") + '><i aria-hidden="true">' + e[3] + "</i><b>" + e[0] + "</b></button>"; }).join("") + "</div>" +
      '<div class="nr-2"><button type="button" data-envies aria-expanded="false">Plus d’envies</button><button type="button" class="nr-g" data-guide>Aide-moi à choisir</button></div>' +
      '<div class="nr-m" role="group" aria-label="Choisir un moment">' + MOMENTS.map(function (m) { return '<button type="button" data-moment="' + m[0] + '" aria-pressed="false">' + m[1] + "</button>"; }).join("") + "</div>" +
      '<div class="nr-d"><span aria-live="polite"></span><button type="button" class="nr-p" data-pres aria-pressed="false">À moins de 2 km</button><i></i></div><div class="nr-l nr-li"></div><div class="nr-ad"></div><div class="nv-mqr"></div><div class="nr-l"></div></div>';
    document.body.appendChild(ec);
    var q = $("#nv-rq", ec), dit = $(".nr-d span", ec), aide = $(".nr-d i", ec), cartes = $(".nv-mqr", ec), lignes = $(".nr-l:not(.nr-li)", ec), adresses = $(".nr-li", ec), decouvrir = $(".nr-ad", ec), titre = $("h2", ec);
    var moment = "wz-tonight", duSoir = false, combien = 20, revenir = null, pres = false, parti = false, cherche = false, vu = "", minuteur = 0;   // cherche : ouvert par la recherche de l'accueil
    var ouvert = function () { return !ec.classList.contains("hidden"); };

    // mêmes sorties et mêmes règles que la liste de l'accueil, sans rien changer à l'accueil : ses choix sont remis aussitôt
    function trouver(v, p) {
      var s = state, g = [__searchQuery, s.selectedPeriod, s.selectedCategories, s.selectedArrondissement], L = [];
      try {
        __searchQuery = v; s.selectedPeriod = p || null; s.selectedCategories = new Set(); s.selectedArrondissement = null;   // eslint-disable-line no-global-assign
        L = baseVisibleEvents().filter(function (e) { return !e.isPlace && !e.isBar && e.date && matchesPeriod(e, p || null); });
        if (window.__wzReorder) L = window.__wzReorder(L);
      } finally { __searchQuery = g[0]; s.selectedPeriod = g[1]; s.selectedCategories = g[2]; s.selectedArrondissement = g[3]; }   // eslint-disable-line no-global-assign
      return L.filter(function (e) { return e.date >= window.__wzIsoDay(0) && (!pres || e.distance <= 2); });
    }
    // dans l'ordre : le même jour mais pas gratuit (si le visiteur a dit le jour : « ce soir » choisi d'office n'en est pas un), les mêmes sorties à d'autres dates, plus loin que 2 km, puis les belles sorties des prochains jours
    function approchant(v, p, lu) {
      var sans = v.replace(/(^|\s)(gratuite?s?|gratos|free)(?=\s|$)/gi, " ").trim(), l, loin;
      if (lu.gratuit && lu.p && p && sans && (l = trouver(sans, p)).length) return { l: l, p: p, dit: "Le même jour, mais l’entrée gratuite n’est pas annoncée :" };
      if (p && (l = trouver(v, "")).length) return { l: l, p: "", ailleurs: true, dit: "À d’autres dates :" };
      if (v && R.proches && (l = R.proches(trouver("", p), lu, p ? "Le même jour" : "Bientôt"))) return { l: l.l, p: p, dit: p === "wz-weekend" || /^range/.test(p) ? l.dit.replace("Le même jour", "Aux mêmes dates") : l.dit };
      if (pres) { pres = false; try { loin = trouver(v, p); } finally { pres = true; } if (loin.length) return { l: loin, p: p, dit: "Un peu plus loin que 2 km :" }; }
      if (lu.gratuit && sans && (l = trouver(sans, "")).length) return { l: l, p: "", dit: "L’entrée gratuite n’est pas annoncée pour celles-ci :" };
      if (v && p && R.proches && (l = R.proches(trouver("", ""), lu, "Un autre jour"))) return { l: l.l, p: "", dit: l.dit };
      if (v && p && window.WzSelection && (l = window.WzSelection.choisir(trouver("", p), p, 8)).length > 2) return { l: l, p: p, dit: "Rien avec ces mots. Aux mêmes dates, à ne pas manquer :" };
      if (v) { l = trouver("", ""); if (window.WzSelection) l = window.WzSelection.choisir(l, "", 8); if (l.length) return { l: l, p: "", dit: "Rien avec ces mots. En attendant, les prochaines sorties à ne pas manquer :" }; }
      return null;
    }
    function choisie(e, lu) { return e[2] === "idee" ? false : e[2] ? e[2].every(function (x) { return lu.types.some(function (T) { return T[1] === x; }); }) : lu.gratuit; }
    function sorties(n) { return n.toLocaleString("fr-FR") + " sortie" + (n > 1 ? "s" : ""); }
    function prix(e) { var t = ""; try { t = eventPriceType(e) === "free" ? "Gratuit" : /\d.*€/.test(e.price || "") ? e.price : ""; } catch (x) {} return t.length > 22 ? t.replace(/^Payant\s*·.*$/, "Payant") : t; }   // un prix long écrasait le titre ; le détail est sur la fiche
    function carte(e, i) {
      var b = billet(e);
      return '<div class="nv-cd">' + window.__nvMini(e, i) + (b && b.res ? '<a class="nv-res" href="' + esc(b.u) + '" target="_blank" rel="noopener">Réserver</a>' : '<button type="button" class="nr-v" data-ev="' + esc(e.id) + '">Voir la sortie</button>') + "</div>";
    }
    // l'écran et le bouton touché répondent tout de suite ; la recherche dans les sorties (jusqu'à 0,9 s à Paris sur un téléphone lent) suit
    var attend = 0;
    var lasse = "";   // lasse : la phrase dont on n'attend plus les adresses
    function dessiner() {
      // en trois étapes, pour que le téléphone reste libre entre deux : chercher, dire combien, montrer. Une lettre de plus ou un autre choix : la suite est abandonnée, un nouveau calcul arrive.
      var n = ++attend, go = function () {
        if (n !== attend) return; var v = q.value.trim(), m = ++attend, L = trouver(v, (v && R.lire(v).p) || moment), encore = function () { return m === attend && q.value.trim() === v; };
        setTimeout(function () { if (!encore()) return; var montrer = calculer(L); setTimeout(function () { if (encore()) montrer(); }, 0); }, 0);
      };
      marquer(); requestAnimationFrame(function () { setTimeout(go, 0); }); setTimeout(go, 200);
    }
    function marquer() {
      var v = q.value.trim(), lu = v ? R.lire(v) : { types: [], gratuit: false, p: null }, p = lu.p || moment;
      var nom = (MOMENTS.filter(function (m) { return m[0] === p && m[0]; })[0] || [])[1], ou = (window.__nvOu ? window.__nvOu() : "").replace(/ \(.*\)$/, "");
      titre.textContent = cherche ? "Tu cherches quoi" + (ou ? " " + ou : "") + "\u00a0?" : (nom ? nom + (ou ? " " + ou : "") + ", tu as envie de quoi" : "Tu as envie de quoi" + (ou ? " " + ou : "")) + "\u00a0?";
      ENVIES.forEach(function (e, i) { if (e[2] === "idee") return; var b = $('[data-envie="' + i + '"]', ec), x = choisie(e, lu); b.setAttribute("aria-pressed", String(x)); if (x) b.hidden = false; });
      $(".nr-p", ec).setAttribute("aria-pressed", String(pres));
      MOMENTS.forEach(function (m) { $('[data-moment="' + m[0] + '"]', ec).setAttribute("aria-pressed", String(m[0] === p)); });
    }
    function calculer(L) {
      var v = q.value.trim(), lu = v ? R.lire(v) : { types: [], gratuit: false, p: null }, p = lu.p || moment;
      var dite = v ? R.dire(lu) : "", charge = !!window.__wzDataLoading, h = "";
      if (lu.ville) h = '<button type="button" data-ville="' + esc(lu.ville.cle) + '">Chercher à ' + esc(lu.ville.nom) + "</button>";
      // rien trouvé : plutôt qu'un écran vide, ce qui s'en approche le plus, et on dit en quoi c'est différent
      // « restaurant », « bar à cocktails », « musée ouvert demain » : des adresses, avant les sorties
      var I = window.__wzIdee, adr = v && !lu.ville && I && I.lieux ? I.lieux(v, function () { if (ouvert() && q.value.trim() === v) dessiner(); }) : null;
      // les adresses d'OpenStreetMap, à part et après nos résultats ; aucune de nos tables ne fait cette cuisine : elles remplacent « les autres tables ». Avant les sorties : « pizza » veut d'abord une pizzeria, pas un karaoké dont le texte dit « pizza »
      var osm = v && !lu.ville && I && I.adresses ? I.adresses(!adr || adr.aucune ? [] : adr.l, function () { if (ouvert() && q.value.trim() === v) dessiner(); }, pres ? 2 : 0) : null, sans = !L.length && !adr && !osm;
      // pas de « Rien trouvé » pendant que les adresses arrivent ; au bout de 4 secondes, on le dit
      var enRoute = sans && !charge && lasse !== v && I && I.adressesEnRoute && I.adressesEnRoute();
      if (enRoute) { charge = true; setTimeout(function () { if (ouvert() && q.value.trim() === v && !decouvrir.__h) { lasse = v; dessiner(); } }, 4000); }
      if (decouvrir.__h !== osm) { decouvrir.__h = osm; decouvrir.innerHTML = osm || ""; }   // inchangé : une fiche ouverte le reste
      if (osm && adr && adr.aucune) adr = null;
      adresses.innerHTML = adr ? "<h3>" + esc(adr.dit.split(" · ")[0]) + "</h3>" + adr.l.slice(0, 5).map(function (x) {
        var km = x.ev.distance != null ? (Math.round(x.ev.distance * 10) / 10).toString().replace(".", ",") + " km" : "", k = x.ev.kind && x.ev.kind !== x.ev.category ? x.ev.kind : "";
        return '<button type="button" class="nr-s" data-lieu="' + esc(x.ev.id) + '"><span><b>' + esc(String(x.ev.title).replace(/^./, function (c) { return c.toUpperCase(); })) + "</b><small>" + esc([k, String(x.ev.place || "").split(",")[0], km].filter(Boolean).join(" · ")) + "</small></span></button>";
      }).join("") + "<small>" + (adr.visite ? "Ouverture à la visite, horaires" : "Horaires") + (lu.max != null || lu.gratuit ? " et prix" : "") + " à vérifier avant de partir.</small>" + (adr.l.length > 5 ? '<button type="button" class="nr-b" data-lieu="">Voir les ' + adr.l.length.toLocaleString("fr-FR") + " adresses</button>" : "") : "";
      var proche = !lu.ville && sans && !charge ? approchant(v, p, lu) : null;
      if (!lu.ville && sans && !charge) h = (proche ? '<span class="nr-pr">' + esc(proche.dit) + "</span>" : "") + (v || pres ? '<button type="button" data-vider>Tout voir</button>' : "");
      dit.textContent = osm ? "Des adresses à découvrir" + (L.length ? " et " + sorties(L.length) : "") : L.length ? sorties(L.length) + (dite ? " · " + dite : "") : adr ? adr.l.length.toLocaleString("fr-FR") + " adresse" + (adr.l.length > 1 ? "s" : "") : osm ? "Des adresses à découvrir" : enRoute ? "Je cherche des adresses…" : charge ? "Chargement des sorties…" : proche && proche.ailleurs ? "Rien " + ({ today: "aujourd’hui", "wz-tonight": "ce soir", tomorrow: "demain", "wz-weekend": "ce week-end" }[p] || "à cette date") + ", " + sorties(proche.l.length) + " à d’autres dates" : "Rien trouvé" + (dite ? " · " + dite : "");
      aide.innerHTML = h;
      if (proche) { L = proche.l; p = proche.p; }
      // « randonnée » : des adresses, et les sorties organisées à d'autres dates (elles restaient cachées)
      if (!L.length && adr && !adr.aucune && !charge && lu.types.length && p && !lu.ville) {
        var plusTard = trouver(v, "");
        if (plusTard.length) { L = plusTard; p = ""; dit.textContent += " · " + sorties(L.length) + " à d’autres dates"; }
      }
      return function () {
      // « conférence » : celles dont le titre le dit d'abord, puis celles dont seul le texte en parle
      var W = !proche && lu.reste ? lu.reste.split(" ") : [], dansTitre = function (e) { var t = " " + String(e.title || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " "); return W.every(function (w) { return t.indexOf(" " + w) >= 0; }); };
      var choix = function (l) { return window.WzSelection.choisir(l, p, 8); }, T = W.length ? L.filter(dansTitre) : [];
      if (T.length) L = T.concat(L.filter(function (e) { return T.indexOf(e) < 0; }));
      var haut = window.WzSelection && window.__nvMini ? (T.length ? choix(T).concat(choix(L.slice(T.length))).slice(0, 8) : choix(L)) : [], pris = {}; haut.forEach(function (e) { pris[e.id] = 1; });
      var html = haut.map(carte).join("");
      if (html !== vu) {
        vu = html; cartes.innerHTML = html; cartes.scrollLeft = 0;
        [].forEach.call(cartes.querySelectorAll(".nv-min"), function (b) { var im = $("img", b); im.addEventListener("load", function () { window.__nvForme(im, b); }); if (im.complete) window.__nvForme(im, b); });
      }
      var reste = L.filter(function (e) { return !pris[e.id]; });
      lignes.innerHTML = (reste.length ? "<h3>" + (haut.length ? "Et aussi" : "Les sorties") + "</h3>" : "") + reste.slice(0, combien).map(function (e) {
        var w = {}; try { w = window.__nvQuand(e) || {}; } catch (x) {}
        var km = e.distance != null ? (Math.round(e.distance * 10) / 10).toString().replace(".", ",") + " km" : "";
        return '<button type="button" class="nr-s" data-ev="' + esc(e.id) + '"><span><b>' + esc(window.WzSelection ? window.WzSelection.titre(e) : e.title) + "</b><small>" + esc([w.pill, String(e.place || "").split(",")[0], km].filter(Boolean).join(" · ")) + "</small></span><em>" + esc(prix(e)) + "</em></button>";
      }).join("") + (reste.length > combien ? '<button type="button" class="nr-b" data-plus>Voir plus de sorties</button>' : "") + (L.length && !proche ? '<button type="button" class="nr-b" data-liste>Voir ces sorties sur la carte</button>' : "");
      };
    }

    // « Une idée ? » prend la suite (3 questions, adresses) ; son bouton retour ramène ici, comme on l'avait laissé
    function passer(f) { parti = true; cacher(); f(window.__wzIdee, { "wz-tonight": "tonight", today: new Date().getHours() >= 17 ? "tonight" : "now", tomorrow: "tomorrow", "wz-weekend": "weekend" }[moment] || "now"); }
    window.__nvEcran = function () { if (parti) { parti = false; montrer(); dessiner(); } else ouvrir(); };
    function montrer() { ec.classList.remove("hidden"); document.documentElement.classList.add("nr-on"); }
    function ouvrir(depuisRecherche) {
      if (ouvert()) return;
      cherche = depuisRecherche === true; ec.classList.toggle("nr-seul", cherche);
      q.placeholder = cherche ? "Un lieu, un artiste, un titre…" : "Une sortie en amoureux…";
      parti = false; pres = false; revenir = null;
      champ.blur(); q.value = champ.value.trim(); var p = state.selectedPeriod || "";
      moment = MOMENTS.some(function (m) { return m[0] === p; }) ? p : ""; duSoir = false; combien = 20;
      if (cherche) moment = "";   // un artiste cherché ne doit pas être caché parce qu'il ne joue pas aujourd'hui
      adresses.innerHTML = lignes.innerHTML = cartes.innerHTML = aide.innerHTML = vu = ""; dit.textContent = "…";   // jamais les réponses de la fois d'avant
      montrer(); ec.scrollTop = 0; dessiner(); if (window.__wzPreparerTextes) setTimeout(window.__wzPreparerTextes, 400);
      // la recherche et l'ordinateur : on écrit tout de suite ; « Une idée ? » au téléphone : pas de clavier par-dessus les envies
      if (cherche || matchMedia("(hover: hover) and (pointer: fine)").matches) q.focus(); else titre.focus({ preventScroll: true });
    }
    function cacher() { ec.classList.add("hidden"); document.documentElement.classList.remove("nr-on"); }
    function fermer() {
      cacher();
      if (!q.value.trim() && champ.value.trim()) { champ.value = ""; champ.dispatchEvent(new Event("input", { bubbles: true })); }
    }
    // la recherche de l'accueil ouvre l'écran ; elle ne s'écrit plus sur place
    champ.readOnly = true; champ.setAttribute("aria-haspopup", "dialog");
    champ.addEventListener("click", function () { ouvrir(true); q.focus(); });   // focus pendant le toucher : l'iPhone n'ouvre le clavier que là
    champ.addEventListener("focus", function () { setTimeout(function () { ouvrir(true); }, 0); });
    champ.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.stopImmediatePropagation(); ouvrir(true); } }, true);

    q.addEventListener("input", function () { clearTimeout(minuteur); minuteur = setTimeout(function () { combien = 20; dessiner(); }, 220); });
    q.addEventListener("keydown", function (e) { if (e.key !== "Enter") return;
      q.blur(); var v = q.value.trim(), I = window.__wzIdee, w = moment === "tomorrow" ? "tomorrow" : moment === "wz-weekend" ? "weekend" : "tonight";
      // « je m'ennuie », « je ne sais pas quoi faire » : l'aide en 3 questions plutôt qu'une réponse à côté
      if (v && I && I.phrase && !ENVIES.some(function (x) { return choisie(x, R.lire(v)); }) && I.phrase(v, w)) { q.value = ""; parti = true; cacher(); }
    });
    ec.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.stopPropagation(); return fermer(); }
      if (e.key !== "Tab") return;
      var f = [].filter.call(ec.querySelectorAll("button,a,input"), function (b) { return b.offsetWidth; }), a = f.indexOf(document.activeElement);   // on reste dans l'écran
      if (e.shiftKey ? a <= 0 : a === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    });
    ec.addEventListener("error", function (e) { var c = e.target.closest && e.target.closest(".nv-cd"); if (c) c.hidden = true; }, true);
    ec.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      var d = b.dataset;
      if (b.classList.contains("nr-x")) return fermer();
      if (d.ev) { revenir = { y: ec.scrollTop, x: cartes.scrollLeft }; cacher(); return openDetail(d.ev); }
      if (d.lieu && findEventById(d.lieu)) { revenir = { y: ec.scrollTop, x: cartes.scrollLeft }; cacher(); return openDetail(d.lieu); }   // un lieu qui a sa fiche ; « retour » ramène ici
      if (d.lieu && window.__wzIdee && window.__wzIdee.plan && window.__wzIdee.plan(d.lieu)) return;   // le plan par-dessus : on reste dans la recherche
      if ("lieu" in d) { var ph = q.value.trim(); return passer(function (I) { I.lieu(ph, d.lieu); }); }
      if ("plus" in d) { combien += 30; return dessiner(); }
      if ("liste" in d) return surAccueil();
      if (d.ville) return changerVille(d.ville);
      combien = 20;
      if ("vider" in d) { q.value = ""; moment = ""; pres = false; }
      if ("pres" in d) pres = !pres;
      if ("guide" in d) return passer(function (I, w) { I.guide(w); });
      if ("envies" in d) { var plus = b.getAttribute("aria-expanded") !== "true"; b.setAttribute("aria-expanded", String(plus)); b.textContent = plus ? "Moins d’envies" : "Plus d’envies"; ENVIES.forEach(function (e, i) { if (i >= VISIBLES) $('[data-envie="' + i + '"]', ec).hidden = !plus; }); }
      if ("moment" in d) {
        moment = d.moment; duSoir = false;
        // un moment écrit dans la phrase (« demain ») laisse la place à celui qu'on touche
        if (q.value.trim() && R.lire(q.value.trim()).p) q.value = q.value.replace(/\b(ce soir|cette nuit|aujourd['’ ]?hui|demain|(ce |le )?week[- ]?end)\b/gi, " ").replace(/\s+/g, " ").trim();
        if (q.value.trim() && R.lire(q.value.trim()).p) q.value = "";
      }
      if (d.envie) {
        var e = ENVIES[+d.envie]; if (e[2] === "idee") return passer(function (I, w) { I.envie(e[1], w); });
        var v = q.value.trim(), deja = v && choisie(e, R.lire(v));
        // les sorties pour enfants sont surtout l'après-midi : « Ce soir » devient « Aujourd'hui », et revient si on enlève l'envie
        if (e[0] === "En famille") { if (!deja && moment === "wz-tonight") { moment = "today"; duSoir = true; } else if (deja && duSoir) { moment = "wz-tonight"; duSoir = false; } }
        v = (deja ? v.replace(e[5], " ") : v + " " + (v ? e[1].toLowerCase() : e[1])).replace(/\s+/g, " ").trim();
        q.value = v.charAt(0).toUpperCase() + v.slice(1);
      }
      dessiner();
    });
    // la même recherche sur l'accueil, avec sa carte et ses filtres
    function surAccueil() {
      var v = q.value.trim(), p = v && R.lire(v).p || moment; cacher();
      champ.value = v; champ.dispatchEvent(new Event("input", { bubbles: true }));
      setTimeout(function () { state.selectedPeriod = p || null; renderDiscover(); var x = $("#nv-xhead"); if (x) x.scrollIntoView({ block: "start" }); }, 320);
    }
    function changerVille(cle) {
      q.value = R.lire(q.value.trim()).ville.sans; state.city = cle; state.userPos = null; state.selectedArrondissement = null; champ.value = "";
      __searchQuery = ""; window.__wzQuerySig = undefined; renderDiscover(); dessiner();   // eslint-disable-line no-global-assign
      if (window.__wzEnsureData) Promise.resolve(window.__wzEnsureData()).then(function () { renderDiscover(); if (ouvert()) dessiner(); }).catch(function () {});
    }
    // « Retour » depuis une fiche ouverte ici : on retrouve l'écran, au même endroit
    var vue = showView;
    showView = function (nom) {   // eslint-disable-line no-global-assign
      var r = vue.apply(this, arguments);
      if (nom !== "detail" && revenir) { var p = revenir; revenir = null; if (nom === "discover") { montrer(); ec.scrollTop = p.y; cartes.scrollLeft = p.x; } }
      return r;
    };
    // les sorties arrivent en plusieurs fois : l'écran se complète tout seul
    var nb = -1; setInterval(function () { if (!ouvert()) return; var n = allEvents().length + (window.__wzDataLoading ? 0 : .5); if (n !== nb) { if (nb >= 0) dessiner(); nb = n; } }, 1000);
  }

  // ---------- billetterie ----------
  function billet(ev) {
    var u; try { u = new URL(ev.billetterie || ev.link); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol) || ev.isPlace || !ROBOTS.test(ev.source || "")) return null;
    var fin = ev.dateFin || ev.dateEnd || ev.date, gratuit = false; if (!fin || fin < window.__wzIsoDay(0)) return null;
    try { gratuit = eventPriceType(ev) === "free"; } catch (e) {}
    return { u: u.href, res: !gratuit && BILLET.test(u.hostname) };
  }

  // ---------- fiche ----------
  function reserver() {
    var barre = $("#nv-fb"), tuiles = $("#view-detail .action-tiles");
    if (barre && tuiles && typeof openDetail === "function") {
      var a = document.createElement("a"), lien = document.createElement("a");
      a.className = "nv-res"; a.target = lien.target = "_blank"; a.rel = lien.rel = "noopener"; a.textContent = "Réserver"; a.hidden = true; barre.appendChild(a);
      lien.id = "nv-lien"; lien.hidden = true; tuiles.parentNode.insertBefore(lien, tuiles.nextSibling);
      // Shotgun : on passe par son bouton, qui retient la soirée pour proposer « J'y vais » au retour (shotgun-link.js)
      a.addEventListener("click", function (e) { var s = document.getElementById("wz-sg-btn"); if (s) { e.preventDefault(); s.click(); } });
      var base = openDetail, w = function (id) {
        var r = base.apply(this, arguments);
        try {
          var ev = findEventById(id), b = ev && billet(ev), sg = !!document.getElementById("wz-sg-btn");
          a.hidden = !(b && b.res); barre.classList.toggle("nv-av", !a.hidden); if (b) a.href = lien.href = b.u;
          lien.hidden = !b || sg; lien.textContent = b && b.res ? "Réserver" : "Voir l’événement"; lien.classList.toggle("nv-lr", !!(b && b.res));
        } catch (e) { console.error("billetterie :", e); }
        return r;
      };
      for (var k in base) w[k] = base[k];
      openDetail = w;   // eslint-disable-line no-global-assign
    }
  }

  // ---------- « Ce soir » : tout près d'abord ----------
  // lu par soiree-order.js, qui range la liste : 1 = à plus de 12 km, après les autres
  function proches() {
    window.__nvLoin = function (e) { var d = e.distance; if (d == null) try { d = distanceToEvent(e); } catch (x) {} return !e.isPlace && d > 12 ? 1 : 0; };
  }

  // ---------- barre du bas ----------
  function ideeAuMilieu() {
    var n = 0; (function barreBas() {
      var nav = $("#wz-nav"), idee = $("#nav-idea"), photo = nav && $(".wz-cam", nav), carnet = $("#nav-carnet-btn");
      if (nav && idee && photo && carnet) { nav.insertBefore(photo, idee); return; }   // photo, idée, carnet
      if (++n < 60) setTimeout(barreBas, 250);
    })();
    document.body.classList.add("nv-idee");
  }

  function style() {
    var st = document.createElement("style"); st.id = "nv-am-css";
    var B = "body.nv.nv-am:not(#_#_#_#_#_#_) ";
    var B2 = B.replace(".nv-am", ".nv-am.nv-idee");
    st.textContent = [
      "html.nr-on,html.nr-on body{overflow:hidden!important}",
      B + "#nv-rech{position:fixed;inset:0;z-index:99000;overflow:hidden auto;overscroll-behavior:contain;background:linear-gradient(200deg,var(--h1),transparent 420px),linear-gradient(160deg,var(--h2),transparent 420px),var(--bg);color:var(--ink);font:400 16px/1.45 var(--txt)}",
      B + "#nv-rech.hidden{display:none!important}",
      B + ".nr{max-width:760px;margin:0 auto;padding:calc(12px + env(safe-area-inset-top,0px)) 16px calc(40px + env(safe-area-inset-bottom,0px))}",
      B + ".nr *{box-sizing:border-box}" + B + ".nr button{font-family:var(--txt);cursor:pointer;-webkit-tap-highlight-color:transparent}",
      B + ".nr-h{display:flex;gap:8px;align-items:center}",
      B + ".nr-x{flex:0 0 52px;height:52px;display:grid;place-items:center;border:1px solid var(--line);border-radius:16px;background:var(--card);color:var(--ink);padding:0}" + B + ".nr-x svg{width:24px;height:24px}",
      B + "#nv-rq{flex:1;min-width:0;height:52px;margin:0;padding:0 16px;border:1px solid var(--line)!important;border-radius:16px;background:var(--card)!important;color:var(--ink)!important;font:400 17px var(--txt);box-shadow:none}" + B + "#nv-rq:focus{outline:3px solid var(--pink);outline-offset:1px}" + B + "#nv-rq::placeholder{color:var(--muted);opacity:1}",
      B + ".nr h2{margin:20px 0 14px;font:800 clamp(30px,8.6vw,44px)/1.06 var(--disp)!important;letter-spacing:-.035em;color:var(--ink)!important;text-wrap:balance;outline:0}",
      B + "#nv-rech.nr-seul :is(.nr-e,.nr-2){display:none}" + B + "#nv-rech.nr-seul .nr-m [data-moment=\"\"]{order:-1}",
      B + ".nr-e{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}",
      B + ".nr-e .id-m{min-height:74px;padding:10px 11px;border-radius:17px}" + B + ".nr-e .id-m[hidden]{display:none}" + B + ".nr-e .id-m i{font-size:21px}" + B + ".nr-e .id-m b{margin-top:7px;font-size:14.5px}",
      B + ".nr-e [aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--bg)}",
      B + ".nr-2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}" + B + ".nr-2 button{min-height:46px;padding:0 8px;border:1px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink);font-size:14.5px;font-weight:600}" + B + ".nr-2 .nr-g{border:0;background:linear-gradient(120deg,rgba(255,107,87,.24),rgba(91,92,240,.24)) var(--card)}",
      B + ".nr-m{display:flex;gap:20px;overflow-x:auto;scrollbar-width:none;margin:16px -16px 0;padding:0 16px;border-bottom:1px solid var(--line)}" + B + ".nr-m::-webkit-scrollbar{display:none}",
      B + ".nr-m button{flex:none;min-height:46px;padding:0;border:0;border-bottom:3px solid transparent;background:none;color:var(--muted);font-size:15.5px;font-weight:600}" + B + ".nr-m [aria-pressed=true]{color:var(--ink);border-color:var(--coral)}",
      B + ".nr-d{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin:14px 0 10px;color:var(--muted);font-size:15px}" + B + ".nr-d i{flex:0 0 100%;font-style:normal}" + B + ".nr-d i:empty{display:none}" + B + ".nr-d .nr-p{min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:13px;background:var(--card);color:var(--ink);font-size:14px;font-weight:600}" + B + ".nr-d .nr-p[aria-pressed=true]{background:var(--ink);color:var(--bg)}" + B + ".nr-d i button{min-height:44px;padding:0 16px;border:0;border-radius:13px;background:var(--ink);color:var(--bg);font-size:15px;font-weight:600}",
      B + ".nr .nv-mqr{margin:0 -16px;padding:0 16px 6px;scroll-padding:0 16px}",
      B + ".nv-cd{flex:none;display:flex;flex-direction:column;gap:8px;scroll-snap-align:start}" + B + ".nv-cd[hidden]{display:none}",
      B + ".nr .nv-min{width:min(74vw,300px)!important;flex-basis:auto!important;height:320px!important}" + B + ".nr .nv-min .title{font-size:21px!important}",
      B + ".nr-v," + B + ".nr-b{min-height:48px;border:1px solid var(--line);border-radius:15px;background:var(--card);color:var(--ink);font-size:16px;font-weight:600}" + B + ".nr-b{display:block;width:100%;margin-top:12px}",
      B + ".nr h3{margin:24px 0 4px;font:800 22px/1.2 var(--disp)!important;letter-spacing:-.03em;color:var(--ink)!important}",
      B + ".nr-s{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:60px;padding:11px 0;border:0;border-bottom:1px solid var(--line);background:none;color:var(--ink);text-align:left}" + B + ".nr-s b{display:block;font-size:16px;font-weight:600;line-height:1.3}" + B + ".nr-s small{display:block;margin-top:2px;color:var(--muted);font-size:14px;line-height:1.35}" + B + ".nr-s em{flex:none;font-style:normal;font-size:14px;font-weight:600;color:var(--coralk);max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      B + "a.nv-res{display:flex;align-items:center;justify-content:center;min-height:48px;box-sizing:border-box;padding:0 16px;border:0;border-radius:15px;background:linear-gradient(95deg,var(--coral),#FF8A5B);color:#0B0D24!important;font:700 16px/1 var(--txt);text-decoration:none;cursor:pointer}",
      B + "a.nv-res[hidden]," + B + "#nv-lien[hidden]{display:none!important}",
      B + "#view-detail #nv-lien{display:flex;align-items:center;justify-content:center;min-height:52px;margin:14px 0 6px;border-radius:15px;border:1px solid var(--line);background:var(--card);color:var(--ink)!important;font:600 16px/1.2 var(--txt);text-decoration:none}",
      B + "#view-detail #nv-lien.nv-lr{border:0;background:linear-gradient(95deg,var(--coral),#FF8A5B);color:#0B0D24!important;font-weight:700}",
      // fiche au téléphone : « Réserver » devient l'action principale
      "@media (max-width:980px){" + B + "#nv-fb .nv-res{flex:1;min-height:54px;font-size:17px}" + B + "#nv-fb.nv-av .nv-coral{flex:0 0 auto;padding:0 16px;border:1px solid var(--line);background:var(--card);color:var(--ink);box-shadow:none;font-size:16px}" + B + "#view-detail:has(#nv-fb.nv-av) :is(#wz-sg-btn,#nv-lien){display:none!important}}",
      // petits téléphones (320 à 374 px) : « Réserver » sortait de l'écran
      "@media (max-width:374px){" + B + "#nv-fb.nv-av{gap:6px;padding-left:10px;padding-right:10px}" + B + "#nv-fb.nv-av button{flex-basis:46px}" + B + "#nv-fb.nv-av .nv-coral{flex:0 0 auto;padding:0 10px;font-size:15px}" + B + "#nv-fb.nv-av .nv-res{flex:1 1 0;min-width:0;padding:0 8px;font-size:15px}}",
      // barre du bas
      B2 + "#wz-nav #nav-idea .dot{width:52px!important;height:52px!important;margin:-28px auto 2px!important;border-radius:50%!important;background:linear-gradient(135deg,var(--coral),#FF8A5B)!important;color:#0B0D24!important;box-shadow:0 8px 20px -6px rgba(255,107,87,.8)!important}",
      B2 + "#wz-nav #nav-idea .nav-label{color:var(--coralk)!important}",
      B2 + "#wz-nav .wz-cam{--i:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z'/%3E%3Ccircle cx='12' cy='13' r='4'/%3E%3C/svg%3E\")}",
      B2 + "#wz-nav .wz-cam .dot{width:26px!important;height:26px!important;margin:0 auto 2px!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;transform:none!important;font-size:0!important;color:var(--ink)!important;animation:none!important}",
      B2 + "#wz-nav .wz-cam .dot::before{content:\"\"!important;transform:none!important;width:24px;height:24px;background:currentColor;-webkit-mask:var(--i) center/contain no-repeat;mask:var(--i) center/contain no-repeat}",
      B2 + "#wz-nav .wz-cam .nav-label{color:var(--ink)!important}"
    ].join("\n");
    document.head.appendChild(st);
  }
})();
