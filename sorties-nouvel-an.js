// sorties-nouvel-an.js — recherche de la page « Nouvel An » (/sorties/nouvel-an/).
// On tape une ville ou un village (parmi les 35 000 communes de communes.json), ou on touche « Près de moi » :
// la page montre les villes les plus proches qui ont des soirées le 31. La position reste dans le téléphone : rien n'est envoyé ni enregistré.
(function () {
  "use strict";
  var V = window.NY_V || [], box = document.getElementById("ny-find"), q = document.getElementById("ny-q"), geo = document.getElementById("ny-geo"), res = document.getElementById("ny-res"), all = document.getElementById("ny-all");
  if (!V.length || !box || !q || !res || !all) return;
  var st = document.createElement("style");
  st.textContent = "#ny-find{margin:18px 0 8px}#ny-find label{display:block;font-weight:700;margin:0 0 8px}.ny-row{display:flex;gap:9px;flex-wrap:wrap}#ny-q{flex:1 1 210px;min-width:0;min-height:52px;box-sizing:border-box;padding:0 16px;font-family:inherit;font-weight:600;font-size:16px;border:1.5px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink)}#ny-q:focus-visible,#ny-geo:focus-visible,.ny-c:focus-visible{outline:3px solid #2B2463;outline-offset:2px}#ny-geo{flex:0 0 auto;min-height:52px;padding:0 18px;border:0;border-radius:14px;font-family:inherit;font-weight:800;font-size:15px;color:#14122B;background:linear-gradient(120deg,#FFE3A0,#F2C879 55%,#E9A93C);cursor:pointer}#ny-res h2{margin:22px 0 10px}#ny-res p{margin:14px 0}.ny-c{min-height:44px;padding:0 16px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-family:inherit;font-weight:600;font-size:15px;cursor:pointer}@media(max-width:480px){#ny-geo{flex:1 1 100%}}";
  document.head.appendChild(st); box.hidden = false;

  var fold = function (s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/^st /, "saint ").replace(/^ste /, "sainte ").trim(); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var km = function (a, b, c, d) { var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); };
  var link = function (v, extra) { return '<li><a href="/sorties/' + v[1] + '/nouvel-an/">' + esc(v[0]) + " (" + v[2] + ")" + (extra || "") + "</a></li>"; };
  var COM = null, wait = null, cur = "";
  function communes() {
    if (!wait) wait = fetch("/communes.json").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (l) { COM = l.map(function (c) { return [c[0], c[1], c[2], c[3], fold(c[0])]; }); }).catch(function () { wait = null; });
    return wait;
  }
  function show(h) { res.innerHTML = h; all.hidden = !!h; }
  function near(lat, lng, name) {
    var l = V.map(function (v) { return { v: v, d: km(lat, lng, v[3], v[4]) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 8);
    if (l[0].d > 200) return show("<p>Aucune soirée du 31 trouvée pour l'instant " + (name ? "autour de " + esc(name) : "près de toi") + ".</p>" + '<p><a href="/">Voir les autres sorties sur Whazup</a></p>');
    l = l.filter(function (x, i) { return x.d <= (i < 3 ? 200 : 100); });   // au-delà de 100 km, seulement s'il y a peu de choix
    show("<h2>Soirées du 31 " + (name ? "autour de " + esc(name) : "près de toi") + '</h2><ul class="cities">' + l.map(function (x) { return link(x.v, " · " + (x.d < 1 ? "sur place" : "à " + Math.round(x.d) + " km")); }).join("") + "</ul><p><small>Distances à vol d'oiseau.</small></p>");
  }
  function score(n, f) { return n === f ? 0 : n.indexOf(f) === 0 ? 1 : (" " + n).indexOf(" " + f) >= 0 ? 2 : 9; }
  function search() {
    var f = cur = fold(q.value);
    if (f.length < 2) return show("");
    var hit = V.map(function (v) { return [score(fold(v[0]), f), v]; }).filter(function (x) { return x[0] < 9; }).sort(function (a, b) { return a[0] - b[0] || b[1][2] - a[1][2]; }).slice(0, 8), h = "";
    if (hit.length) h += '<h2>Soirées du 31</h2><ul class="cities">' + hit.map(function (x) { return link(x[1]); }).join("") + "</ul>";
    if (COM) {
      var known = {}; hit.forEach(function (x) { known[fold(x[1][0])] = 1; });
      var c = COM.map(function (x, i) { return [score(x[4], f), i]; }).filter(function (x) { return x[0] < 9 && !known[COM[x[1]][4]]; }).sort(function (a, b) { return a[0] - b[0] || COM[a[1]][0].length - COM[b[1]][0].length; }).slice(0, hit.length ? 4 : 8);
      if (c.length) h += "<h2>" + (hit.length ? "Ou autour de" : "Choisis ta commune") + '</h2><ul class="cities">' + c.map(function (x) { var m = COM[x[1]]; return '<li><button type="button" class="ny-c" data-i="' + x[1] + '">' + esc(m[0]) + " (" + esc(m[1]) + ")</button></li>"; }).join("") + "</ul>";
      if (!h) h = "<p>Aucune ville trouvée avec ce nom. Vérifie l'orthographe, ou touche « Près de moi ».</p>";
    } else {
      if (!h) h = "<p>Recherche…</p>";
      communes().then(function () { if (cur === f) { if (COM) search(); else if (!hit.length) show("<p>La recherche ne répond pas. Choisis une ville dans la liste : efface le texte pour la revoir.</p>"); } });
    }
    show(h);
  }
  q.addEventListener("input", search);
  q.addEventListener("focus", communes);
  q.addEventListener("keydown", function (e) { if (e.key !== "Enter") return; e.preventDefault(); var x = res.querySelector("a[href*='/nouvel-an/'],.ny-c"); if (x) x.click(); });
  res.addEventListener("click", function (e) { var b = e.target.closest(".ny-c"); if (!b) return; var c = COM[+b.getAttribute("data-i")]; q.value = c[0]; cur = ""; near(c[2], c[3], c[0]); });
  // venu de l'accueil d'une ville sans soirée : #autour=<latitude>,<longitude>,<nom> (reste dans le téléphone, jamais envoyé)
  var h0 = /^#autour=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(.*)$/.exec(location.hash);
  if (h0) { var nom = ""; try { nom = decodeURIComponent(h0[3]).slice(0, 60); } catch (e) {} q.value = nom; near(+h0[1], +h0[2], nom); }
  if (!navigator.geolocation) geo.hidden = true;
  geo.addEventListener("click", function () {
    var t = geo.textContent; geo.disabled = true; geo.textContent = "Recherche…";
    var end = function () { geo.disabled = false; geo.textContent = t; };
    navigator.geolocation.getCurrentPosition(function (p) { end(); q.value = ""; cur = ""; near(p.coords.latitude, p.coords.longitude, ""); },
      function () { end(); show("<p>Position non disponible. Tape plutôt le nom de ta ville ou de ton village.</p>"); }, { timeout: 12000, maximumAge: 300000 });
  });
})();
