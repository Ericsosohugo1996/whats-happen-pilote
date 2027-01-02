// Whazup — mini-visite de bienvenue (3 écrans). Déc. 2026 (choix d'Eric) : elle ne s'ouvre plus toute seule devant les sorties ;
// un petit bouton, sous les sorties du haut de l'accueil, la propose aux nouveaux visiteurs. Il disparaît une fois la visite vue ou refusée (✕).
// Pour l'ouvrir tout de suite : https://whazup.fr/?tour=1   —   pour la retirer : supprimer ce fichier sur GitHub (et sa ligne dans index.html).
(function () {
  "use strict";
  var KEY = "wz_tour_v1";
  var force = false, link = false;
  try { var q = new URLSearchParams(location.search); force = q.get("tour") === "1"; link = !!(q.get("ev") || q.get("ville")); } catch (e) {}
  var seen = false, had = false; // ce fichier arrive après l'accueil : la visite en cours a déjà pu être notée (plus-tard.js)
  try { seen = !!localStorage.getItem(KEY); had = window.__wzDejaVenu !== undefined ? window.__wzDejaVenu : !!localStorage.getItem("wz_last_open_v1"); } catch (e) {}
  if (link && !force) return;
  // les personnes qui utilisaient déjà Whazup n'ont pas besoin de la visite
  if (!force && had) { try { localStorage.setItem(KEY, "1"); } catch (e) {} return; }
  if (!force && seen) return;

  // déc. 2026 : nouvelle présentation (claire ou sombre selon le thème) avec les vraies affiches de la ville choisie, un cœur à
  // essayer (rien n'est enregistré) et le bonhomme. Mêmes 3 messages, même mémoire « déjà vue ». Aucune mesure, aucun cookie.
  var idx = 0, box = null, avant = null, N = 3;
  var esc = function (x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var COEUR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.7 4.3 13a5.1 5.1 0 0 1 7.2-7.2l.5.5.5-.5a5.1 5.1 0 0 1 7.2 7.2Z"/></svg>';
  var D = "nouveau/bonhomme/", noel = new Date() < new Date(2027, 0, 1);
  // mêmes images et mêmes places que l'ouverture (dessin de 540 × 960) : x, y, largeur, hauteur
  var MORCEAUX = [[noel ? "body-noel" : "body", 138, 260, 263, 374], ["eye", 199, 370, 47, 52], ["eye", 295, 370, 47, 52], ["pupil", 208, 382, 28, 35], ["pupil", 304, 382, 28, 35], ["mouth", 226, 453, 88, 30]].concat(noel ? [["pom", 408, 254, 100, 99], ["hat", 120, 125, 353, 265]] : []);
  function bonhomme() {
    function img(n, x, y, w, h) { return '<img alt="" src="' + D + n + '.webp" style="left:' + (x - 110) / 4 + "%;top:" + (y - 115) / 5.3 + "%;width:" + w / 4 + "%;height:" + h / 5.3 + '%">'; }
    return '<span class="tw" aria-hidden="true">' + MORCEAUX.map(function (m) { return img.apply(null, m); }).join("") + "</span>";
  }
  // jusqu'à 3 vraies sorties de la ville : ce soir, sinon aujourd'hui, sinon demain, sinon cette semaine
  var choix = null;
  function sorties() {
    if (choix) return choix;
    var r = { l: [], mot: "", ville: "" };
    try {
      r.ville = window.__wzLocal && state.userPos ? window.__wzLocal.label || "" : state.userPos ? "" : CITIES[state.city].name;
      var tous = allEvents().filter(function (e) { return !e.isPlace && e.date && e.lat && e.date >= window.__wzIsoDay(0) && e.date <= window.__wzIsoDay(7); })
        .map(function (e) { return Object.assign({}, e, { distance: distanceToEvent(e) }); }).filter(function (e) { return e.distance <= 25; });
      [["tonight", "ce soir"], ["tomorrow", "demain"], ["week", "cette semaine"]].some(function (x) {
        var l = window.WzSelection ? WzSelection.choisir(tous.filter(function (e) { return matchesPeriod(e, x[0]); }), x[0], 8) : [];
        // trois affiches de genres et de lieux différents si possible
        var a = l.slice(0, 1); [0, 1].forEach(function (large) { l.forEach(function (e) { if (a.length < 3 && a.indexOf(e) < 0 && (large || !a.some(function (o) { return o.category === e.category || o.place === e.place || o.source === e.source; }))) a.push(e); }); }); l = a;
        if (l.length === 3) { r.l = l; r.mot = x[1]; } return l.length === 3;
      });
    } catch (e) {}
    if (r.l.length) choix = r;   // rien trouvé : on réessaiera à l’écran suivant
    return r;
  }
  function affiche(e, k) {
    var w = {}; try { w = window.__nvQuand(e) || {}; } catch (x) {}
    return '<figure class="ta ta' + k + '"><img alt="" decoding="async" referrerpolicy="no-referrer" src="' + esc(e.photo) + '"><figcaption>' + (w.pill ? "<small>" + esc(w.pill) + "</small>" : "") + "<b>" + esc(WzSelection.titre(e)) + "</b></figcaption></figure>";
  }
  function credits(l) {
    var vus = {}; l.forEach(function (e) { var c = String(e.photoCredit || "").trim(); if (c) vus[c] = 1; });
    var t = Object.keys(vus).join(" · "); return t ? '<span class="tcr">' + esc(t) + "</span>" : "";
  }
  function ecran(n) {
    var S = sorties(), l = S.l;
    if (n === 0) return {
      v: l.length ? '<div class="tev">' + affiche(l[1], 1) + affiche(l[2], 2) + affiche(l[0], 0) + "</div>" + credits(l) : bonhomme(),
      t: l.length ? S.mot.charAt(0).toUpperCase() + S.mot.slice(1) + (S.ville ? " à " + S.ville : " près de toi") + ", tu fais quoi ?" : "Trouve quoi faire, ce soir",
      p: "Concerts, expos, marchés, spectacles, soirées… Choisis « Ce soir », « Demain » ou « Ce week‑end »."
    };
    if (n === 1) return {
      v: '<div class="tco">' + (l.length ? affiche(l[0], 0) : '<figure class="ta ta0 vide">' + bonhomme() + "</figure>") + '<button type="button" class="tcb" data-a="coeur" aria-pressed="false" aria-label="Essayer le cœur">' + COEUR + "</button></div>" + (l.length ? credits([l[0]]) : ""),
      t: "Garde tes envies", p: '<span class="tes">Essaie : touche le cœur. </span>Tu retrouves tes sorties gardées avec le cœur en haut de l’écran, même sans compte.'
    };
    return {
      v: '<div class="tpo">' + bonhomme() + "<em>J’y étais !</em></div>",
      t: "Et ramène un souvenir", p: "Après la sortie, prends une photo avec le bouton du milieu. Elle rejoint ton carnet."
    };
  }
  function css() {
    if (document.getElementById("wz-tour-css")) return;
    var st = document.createElement("style"); st.id = "wz-tour-css";
    st.textContent = [
      "#wz-tour{position:fixed;inset:0;z-index:100000;background:rgba(11,13,36,.5);display:flex;align-items:flex-end;justify-content:center;font-family:var(--txt);animation:tf .25s both}",
      "#wz-tour *{box-sizing:border-box}",
      "#wz-tour .tc{width:100%;max-width:520px;max-height:100%;overflow:auto;background:var(--bg);color:var(--ink);border-radius:28px 28px 0 0;padding:14px 0 calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -20px 60px -10px rgba(11,13,36,.4);animation:tm .45s cubic-bezier(.2,.9,.3,1) both;touch-action:pan-y}",
      "#wz-tour .th{display:flex;align-items:center;justify-content:space-between;padding:0 12px 0 24px;min-height:44px}",
      "#wz-tour .td{display:flex;gap:6px}#wz-tour .td i{width:8px;height:8px;border-radius:4px;background:var(--line);transition:width .3s,background .3s}#wz-tour .td i.on{background:var(--coral);width:26px}",
      "#wz-tour button{font:inherit;cursor:pointer;border:0;-webkit-tap-highlight-color:transparent}",
      "#wz-tour .skip{background:none;color:var(--muted);font-size:15px;font-weight:600;min-height:44px;padding:0 12px}",
      "#wz-tour .tv{position:relative;height:min(330px,42vh);display:flex;align-items:center;justify-content:center;overflow:hidden;margin:4px 0 18px;background:radial-gradient(60% 60% at 22% 30%,var(--h1),transparent),radial-gradient(60% 60% at 80% 35%,var(--h2),transparent),radial-gradient(70% 50% at 50% 100%,var(--h3),transparent)}",
      "#wz-tour .tv>*{animation:te .5s cubic-bezier(.2,.9,.3,1) both}",
      "#wz-tour .tev,#wz-tour .tco{position:relative;height:calc(100% - 58px);margin-bottom:6px;aspect-ratio:3/4}",
      "#wz-tour .ta{position:absolute;inset:0;margin:0;border-radius:20px;overflow:hidden;background:#0B0D24;box-shadow:0 22px 44px -16px rgba(11,13,36,.6);outline:3px solid var(--bg)}",
      "#wz-tour .ta img{width:100%;height:100%;object-fit:cover;display:block}",
      "#wz-tour .ta figcaption{position:absolute;left:0;right:0;bottom:0;padding:44px 14px 14px;background:linear-gradient(transparent,rgba(11,13,36,.92) 60%);color:#fff;text-align:left}",
      "#wz-tour .ta small{display:block;white-space:nowrap;font-size:12.5px;font-weight:600;color:#FFC2B8;margin-bottom:3px}#wz-tour .ta b{font:700 16px/1.2 var(--disp);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      "#wz-tour .ta1{transform:translateX(-52%) rotate(-9deg) scale(.86);animation:tg .6s .12s cubic-bezier(.2,.9,.3,1) backwards}#wz-tour .ta2{transform:translateX(52%) rotate(9deg) scale(.86);animation:tg .6s .12s cubic-bezier(.2,.9,.3,1) backwards}",
      "#wz-tour .ta1 figcaption,#wz-tour .ta2 figcaption{display:none}",
      "#wz-tour .tcr{position:absolute;left:0;right:0;bottom:3px;padding:0 14px;text-align:center;font-size:10.5px;line-height:1.3;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      "#wz-tour .tcb{position:absolute;right:-22px;top:-14px;width:64px;height:64px;border-radius:50%;background:#fff;box-shadow:0 12px 26px -8px rgba(11,13,36,.55);display:grid;place-items:center;animation:tp 1.5s .9s ease-in-out infinite}",
      "#wz-tour .tcb svg{width:32px;height:32px;fill:none;stroke:#0B0D24;stroke-width:1.8;stroke-linejoin:round;transition:fill .15s,stroke .15s}",
      "#wz-tour .tcb[aria-pressed=true]{animation:tb .45s both}#wz-tour .tcb[aria-pressed=true] svg{fill:#FF3B4E;stroke:#FF3B4E}",
      "#wz-tour .tw{position:relative;display:block;height:92%;aspect-ratio:400/530}#wz-tour .tw img{position:absolute;max-width:none}",
      "#wz-tour .vide{display:grid;place-items:center;background:var(--card)}",
      "#wz-tour .tpo{height:88%;aspect-ratio:4/5;background:#fff;padding:12px 12px 46px;border-radius:6px;box-shadow:0 24px 46px -18px rgba(11,13,36,.55);rotate:-4deg;position:relative;display:grid;place-items:center}",
      "#wz-tour .tpo:before{content:'';position:absolute;inset:12px 12px 46px;background:linear-gradient(160deg,#5B5CF0,#E84393 60%,#FF6B57)}#wz-tour .tpo .tw{height:min(100%,240px)}",
      "#wz-tour .tpo em{position:absolute;bottom:10px;left:0;right:0;text-align:center;font:italic 700 20px/1.2 var(--disp);color:#0B0D24}",
      "#wz-tour h2{font:800 27px/1.12 var(--disp);letter-spacing:-.02em;margin:0 24px 8px;color:var(--ink);text-wrap:balance}#wz-tour p{font-size:16px;line-height:1.45;color:var(--muted);margin:0 24px 20px}#wz-tour .tt{min-height:158px}#wz-tour .tes{color:var(--coralk);font-weight:700}",
      "#wz-tour .next{display:block;width:calc(100% - 48px);margin:0 24px;min-height:54px;border-radius:16px;background:linear-gradient(135deg,#FF6B57,#FF8A5C);color:#0B0D24;font-weight:700;font-size:17px}",
      "#wz-tour button:focus-visible{outline:3px solid var(--indigo);outline-offset:2px}",
      "@media(min-width:700px){#wz-tour{align-items:center}#wz-tour .tc{border-radius:28px}}",
      "@media(max-height:620px){#wz-tour .tv{height:35vh;margin-bottom:10px}#wz-tour .tev,#wz-tour .tco{height:calc(100% - 38px);margin-bottom:10px}#wz-tour .ta figcaption{padding:30px 10px 10px}#wz-tour h2{font-size:23px}#wz-tour p{font-size:15px;margin-bottom:12px}#wz-tour .tt{min-height:142px}}",
      "@keyframes tf{from{opacity:0}}@keyframes tm{from{transform:translateY(60px);opacity:0}}@keyframes te{from{opacity:0;transform:translateY(14px) scale(.96)}}@keyframes tg{from{transform:none;opacity:0}}@keyframes tp{50%{transform:scale(1.12)}}@keyframes tb{40%{transform:scale(1.35)}}",
      "@media(prefers-reduced-motion:reduce){#wz-tour,#wz-tour *{animation:none!important;transition:none!important}}"
    ].join("");
    document.head.appendChild(st);
  }
  function done() {
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    document.removeEventListener("keydown", touche, true);
    if (box) { box.remove(); box = null; }
    try { if (avant && avant.focus) avant.focus({ preventScroll: true }); } catch (e) {}
  }
  function render(annonce) {
    var s = ecran(idx), last = idx === N - 1, pts = "";
    for (var i = 0; i < N; i++) pts += '<i class="' + (i === idx ? "on" : "") + '"></i>';
    box.querySelector(".td").innerHTML = pts;
    box.querySelector(".tv").innerHTML = s.v;
    box.querySelector("h2").textContent = s.t; box.querySelector("p").innerHTML = s.p;
    box.querySelector(".next").textContent = last ? "C’est parti" : "Suivant";
    box.querySelector(".skip").style.visibility = last ? "hidden" : "";
    // une affiche qui ne charge pas : on ne laisse pas de trou
    [].forEach.call(box.querySelectorAll(".ta img"), function (im) { im.addEventListener("error", function () { if (im.closest(".tw")) return; im.style.visibility = "hidden"; }); });
    if (annonce) box.querySelector("h2").focus({ preventScroll: true });
  }
  function va(d) { var n = idx + d; if (n < 0) return; if (n >= N) return done(); idx = n; render(true); }
  function touche(e) {
    if (!box) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return done(); }
    if (e.key === "ArrowRight" && idx < N - 1) return va(1);
    if (e.key === "ArrowLeft") return va(-1);
    if (e.key !== "Tab") return;
    var f = [].filter.call(box.querySelectorAll("button"), function (b) { return b.style.visibility !== "hidden"; }), a = f.indexOf(document.activeElement);   // on reste dans la fenêtre
    if (e.shiftKey ? a <= 0 : a === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
  }
  function show() {
    css(); avant = document.activeElement;
    box = document.createElement("div"); box.id = "wz-tour"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Bienvenue sur Whazup");
    box.innerHTML = '<div class="tc"><div class="th"><span class="td" aria-hidden="true"></span><button type="button" class="skip close" data-a="skip">Passer</button></div><div class="tv"></div><div class="tt"><h2 tabindex="-1" style="outline:0"></h2><p></p></div><button type="button" class="next" data-a="next"></button></div>';
    box.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("button") : null, a = b && b.getAttribute("data-a");
      if (a === "skip") return done();
      if (a === "next") return va(1);
      if (a === "coeur") {   // simple essai : rien n'est ajouté aux favoris
        var on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on));
        box.querySelector(".tes").textContent = on ? "Bravo, c’est ça ! " : "Essaie : touche le cœur. ";
      }
    });
    // glisser du doigt : écran suivant ou précédent
    var x0 = null, y0 = 0;
    box.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (x0 === null) return; var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx < 0) { if (idx < N - 1) va(1); } else va(-1);
    }, { passive: true });
    document.addEventListener("keydown", touche, true);
    document.body.appendChild(box); render();
    box.querySelector("h2").focus({ preventScroll: true });
  }
  function busy() {
    if (!document.body.classList.contains("wz-v2") || document.body.classList.contains("wz-nocity")) return true;
    try { if (typeof __hasPickedCity === "undefined" || !__hasPickedCity) return true; } catch (e) { return true; }
    var ids = ["wz-ob", "wz-sheet", "arrival-overlay", "wz-intro", "splash-screen", "brand-intro-screen", "choice-screen", "nv-rech", "wz-idea"];
    for (var i = 0; i < ids.length; i++) { var e = document.getElementById(ids[i]); if (e && e.getClientRects().length) return true; }   // (offsetParent est toujours nul pour un écran « position: fixed »)
    // l’écran d’ouverture du bonhomme est encore là : il bloque les touchers
    if (document.querySelector(".m3") || document.documentElement.classList.contains("wz-boot")) return true;
    // les sorties de la ville arrivent encore : on les attend pour montrer de vraies affiches (20 s au plus)
    if (window.__wzDataLoading && Date.now() - t0 < 20000) return true;
    var am = document.getElementById("account-modal"); if (am && !am.classList.contains("hidden")) return true;
    var d = document.getElementById("view-discover"); if (!d || d.classList.contains("hidden")) return true;
    return false;
  }
  // ---- le petit bouton : dans la page, il ne couvre rien ----
  function proposer() {
    var apres = document.getElementById("nv-mq"); if (!apres || document.getElementById("wz-tour-go")) return !!apres;
    var st = document.createElement("style");
    st.textContent = "#wz-tour-go{display:flex;align-items:center;justify-content:center;margin:10px 0 0}#wz-tour-go button{font:600 15px/1.2 var(--txt);color:var(--ink);background:none;border:0;min-height:44px;cursor:pointer}" +
      "#wz-tour-go .o{padding:0 6px 0 14px}#wz-tour-go .o b{color:var(--coralk,#C8381F);text-decoration:underline;text-underline-offset:3px}#wz-tour-go .n{width:44px;color:var(--muted)}#wz-tour-go button:focus-visible{outline:3px solid var(--indigo);outline-offset:2px;border-radius:10px}";
    document.head.appendChild(st);
    var d = document.createElement("div"); d.id = "wz-tour-go";
    d.innerHTML = '<button type="button" class="o">Première visite ? <b>Whazup en 3 images</b></button><button type="button" class="n" aria-label="Ne plus proposer la visite">✕</button>';
    d.querySelector(".o").onclick = function () { d.remove(); if (!box) show(); };
    d.querySelector(".n").onclick = function () { d.remove(); done(); };
    apres.parentNode.insertBefore(d, apres.nextSibling);
    return true;
  }
  var tries = 0, calm = 0, t0 = Date.now();
  var iv = setInterval(function () {
    if (!force) { if (++tries > 100 || window.__wzSansVisite || proposer()) clearInterval(iv); return; }
    if (Date.now() - t0 < 4500) return; // on laisse l'appli finir de démarrer (l'écran de choix de ville apparaît après ~2 s)
    if (++tries > 400) return clearInterval(iv); 
    if (busy()) { calm = 0; return; }
    if (++calm < 4) return; // l'accueil doit être stable ~3 s avant d'afficher la visite
    clearInterval(iv); show();
  }, 700);
})();
