// adresses-locales.js — « Adresses à découvrir autour de vous » : sous les résultats de la recherche, des restaurants repérés dans OpenStreetMap (déc. 2026).
// Chargé par idea.js seulement quand quelqu'un cherche une cuisine (« restaurant italien ») ; la ville est alors lue dans data/adresses/<ville>.json, une seule fois.
// Les plus proches d'abord, 10 km au plus. Ni note, ni avis, ni classement, ni photo : on ne connaît que la fiche. Ces adresses n'entrent ni dans l'accueil ni dans « Surprends-moi ».
// « Signaler une erreur » ouvre un e-mail prêt à envoyer ; rien n'est corrigé tout seul : voir adresses-corrections.json et adresses-osm.js.
(function () {
  "use strict";
  var VILLES = " paris lyon marseille bordeaux toulouse nantes lille strasbourg nice montpellier rennes grenoble dijon angers tours reims rouen le-havre saint-etienne toulon clermont-ferrand metz nancy annecy bayonne biarritz la-rochelle avignon aix-en-provence perpignan caen limoges brest poitiers besancon nimes pau montauban ajaccio bastia ";
  var MAX_KM = 10, PAS = 5, CONTACT = "whazup.contact@gmail.com";
  var ERREURS = ["Adresse fermée", "Adresse incorrecte", "Mauvaise catégorie", "Ne correspond pas à ma recherche", "Doublon"];
  var lues = {}, enRoute = {}, fiches = {}, montre = {};
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function norm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function ville() { return norm((CITIES[state.city] || {}).name).replace(/ /g, "-"); }
  function lire(v) {
    return enRoute[v] || (enRoute[v] = fetch("data/adresses/" + v + ".json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      lues[v] = d.l.map(function (x) { return { id: x[0], n: x[1], lat: x[2], lng: x[3], g: x[4].map(function (i) { return d.c[i]; }), a: x[5] || "", h: x[6] || "", s: x[7] ? (/^http:/.test(x[7]) ? x[7] : "https://" + x[7]) : "" }; });
      return true;
    }).catch(function () { delete enRoute[v]; return false; }));   // hors connexion : on réessaiera à la prochaine recherche
  }
  function dist(km) { return km < 0.975 ? Math.max(50, Math.round(km * 20) * 50) + " m" : (Math.round(km * 10) / 10).toString().replace(".", ",") + " km"; }
  function mail(x, quoi) {
    return "mailto:" + CONTACT + "?subject=" + encodeURIComponent("Adresse à corriger : " + x.n) + "&body=" + encodeURIComponent("Bonjour,\n\n" + quoi + " : " + x.n + (x.a ? ", " + x.a : "") + "\nIdentifiant : " + x.id + "\nhttps://www.openstreetmap.org/" + { n: "node", w: "way", r: "relation" }[x.id.charAt(0)] + "/" + x.id.slice(1) + "\n\nPrécision (facultatif) :\n");
  }
  function carte(x) {
    // un seul genre dit deux fois (« Cuisine japonaise », « Ramen, cuisine japonaise ») : le plus précis suffit
    var g = x.g.filter(function (a, i) { return !x.g.some(function (b, j) { return i !== j && b !== a && norm(b).indexOf(norm(a)) >= 0; }); });
    return '<details><summary><span><b>' + esc(x.n) + "</b><small>" + esc(g.join(" · ")) + "</small><small>" + esc([dist(x.km), x.a].filter(Boolean).join(" · ")) + "</small></span></summary><div>" +
      "<p>" + (x.h ? x.h.split(" ; ").map(function (h) { return esc(h.charAt(0).toUpperCase() + h.slice(1)).replace(/(\d) h( (?=\d\d))?/g, function (m, a, b) { return a + "\u00a0h" + (b ? "\u00a0" : ""); }); }).join("<br>") : "Horaires non renseignés.") + "</p><p><b>Vérifie les horaires avant de te déplacer.</b></p>" +
      '<p class="wz-ad-a">' + (x.s ? '<a href="' + esc(x.s) + '" target="_blank" rel="noopener nofollow">Site internet</a>' : "") + '<button type="button" data-i="route" data-id="' + esc(x.id) + '" data-lieu="' + esc(x.id) + '">Y aller</button></p>' +
      "<details><summary>Signaler une erreur</summary><div>" + ERREURS.map(function (e) { return '<a href="' + esc(mail(x, e)) + '">' + e + "</a>"; }).join("") + "</div></details></div></details>";
  }
  function css() {
    if (document.getElementById("wz-ad-css")) return;
    var s = document.createElement("style"), P = "body:not(#_#_#_) .wz-ad"; s.id = "wz-ad-css";
    s.textContent = [
      "{margin:26px 0 22px;color:var(--ink);text-align:left}", " h3{margin:0 0 6px;font-size:20px;line-height:1.25}", " p,X small{margin:0;color:var(--muted);font-size:14px;line-height:1.45}",
      ">details{border-bottom:1px solid var(--line)}", " summary{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:60px;padding:11px 0;cursor:pointer;list-style:none}", " summary::-webkit-details-marker{display:none}",
      ">details>summary:after{content:'+';flex:none;font-size:22px;color:var(--muted)}", ">details[open]>summary:after{content:'–'}", " summary b{display:block;font-size:16px;font-weight:600;line-height:1.3}", " summary small{display:block;margin-top:2px}",
      " details>div{padding:0 0 14px}", " details p+p{margin-top:6px}", " details p b{font-weight:600;color:var(--ink)}",
      " .wz-ad-a{display:flex;gap:10px;margin:12px 0 4px}", " .wz-ad-a>*,X .wz-ad-p{display:flex;align-items:center;justify-content:center;min-height:48px;padding:0 18px;border:1px solid var(--line);border-radius:15px;background:var(--card,#fff);color:var(--ink);font:600 16px/1.2 var(--txt,inherit);text-decoration:none;cursor:pointer}",
      " .wz-ad-p{width:100%;margin:12px 0}", " details details summary{min-height:44px;padding:0;justify-content:flex-start;color:var(--muted);font-size:14px;text-decoration:underline}", " details details a{display:flex;align-items:center;min-height:44px;color:var(--ink);font-size:15px}",
      " .wz-ad-c{margin-top:12px}", " .wz-ad-c a{color:inherit;text-decoration:underline}", " :focus-visible{outline:2px solid var(--coralk,#C2412D);outline-offset:2px}",
    ].map(function (r) { return P + r.replace(/X/g, P); }).join("");
    document.head.appendChild(s);
  }
  // max : « À moins de 2 km » ; W : ce que le genre d'une adresse doit dire ; deja : nos propres résultats, jamais répétés ; pret() : appelé quand la ville est lue
  function chercher(W, deja, pret, max) {
    var v = ville(), c = CITIES[state.city]; if (!c || VILLES.indexOf(" " + v + " ") < 0) return null;
    if (!lues[v]) { lire(v).then(function (ok) { if (ok) pret(); }); return null; }
    // position loin de la ville choisie (on prépare un voyage) : les distances partent du centre, et c'est écrit
    var ici = state.userPos && haversineKm(state.userPos.lat, state.userPos.lng, c.lat, c.lng) <= 25, ref = ici ? state.userPos : c, vus = {};
    // plus strict que pour nos propres tables : une pizzeria n'est pas forcément un restaurant italien, ni une table japonaise un restaurant de sushis
    W = W.map(function (w) { return /trattoria/.test(w.source) ? /\b(ital|sicil|sard)/ : /\bsushi\|japon|\(sushi\|japon/.test(w.source) ? /\bsushi/ : w; });
    (deja || []).forEach(function (x) { vus[norm(x.ev.title)] = 1; });
    var l = lues[v].map(function (x) { x.km = haversineKm(ref.lat, ref.lng, x.lat, x.lng); return x; }).filter(function (x) {
      return x.km <= (max || MAX_KM) && !vus[norm(x.n)] && W.every(function (w) { return x.g.some(function (g) { return w.test(norm(g)); }) || /bouillon/.test(w.source) && /\bbouillon\b/.test(norm(x.n)) && w.test(norm(x.n)); });
    }).sort(function (a, b) { return a.km - b.km; });
    if (!l.length) return null;
    css(); var cle = v + W.join(), n = montre[cle] || PAS;
    return '<section class="wz-ad" data-cle="' + esc(cle) + '"><h3>Adresses à découvrir autour de vous</h3><p>Une sélection d’établissements repérés grâce aux données OpenStreetMap. Les informations et les horaires ne sont pas vérifiés par Whazup. Pensez à les confirmer avant de vous déplacer.</p>' +
      l.map(function (x, i) { fiches[x.id] = x; return i < n ? carte(x) : carte(x).replace("<details", "<details hidden"); }).join("") +
      (l.length > n ? '<button type="button" class="wz-ad-p">Voir plus d’adresses</button>' : "") +
      '<p class="wz-ad-c">Distances à vol d’oiseau depuis ' + (ici ? "ta position" : "le centre de " + esc(c.name)) + '. Données : © les contributeurs d’<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (licence ODbL). « Vers » : numéro le plus proche, d’après la Base Adresse Nationale.</p></section>';
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".wz-ad-p"); if (!b) return; e.stopPropagation();
    var s = b.closest(".wz-ad"), h = s.querySelectorAll(":scope>details[hidden]"); [].slice.call(h, 0, 10).forEach(function (d) { d.hidden = false; });
    montre[s.dataset.cle] = (montre[s.dataset.cle] || PAS) + 10; if (h.length) h[0].querySelector("summary").focus({ preventScroll: true }); if (h.length <= 10) b.remove();
  }, true);
  window.WzAdresses = {
    chercher: chercher,
    enRoute: function () { var v = ville(); return !!enRoute[v] && !lues[v]; },
    // pour l'écran « Itinéraire à pied » d'idea.js
    fiche: function (id) { var x = fiches[id]; return x ? { id: x.id, isPlace: true, city: state.city, category: "Resto", kind: x.g[0], title: x.n, date: null, time: "", place: x.a, lat: x.lat, lng: x.lng, price: "", photo: "", description: "", distance: x.km, credit: "Adresse : © les contributeurs d’OpenStreetMap" } : null; }
  };
})();
