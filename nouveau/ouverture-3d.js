// ouverture-3d.js — écran d'ouverture du site : le bonhomme en volume, avec son clin d'œil.
// Le bonhomme est fait de quelques images rendues en 3D (corps, yeux, bouche, bonnet, pompon). Quand il tourne la tête,
// les yeux et la bouche glissent sur la courbure du visage : c'est ce qui donne le relief en mouvement.
// Tout bouge avec transform et opacity, joués par la carte graphique : pas de saccade pendant le chargement du site.
// Mêmes horaires que ouverture.js (fondu de 2,9 s à 3,35 s). Si les images tardent, c'est ouverture.js qui s'affiche.
(function () {
  "use strict";
  var old = document.getElementById("splash-screen"); if (!old || !old.parentNode) return;
  var noel = new Date() < new Date(2027, 0, 1);   // bonnet retiré tout seul le 1er janvier 2027, comme sur l'écran actuel
  var still = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  var DIR = "nouveau/bonhomme/", BG = "radial-gradient(120% 90% at 50% 38%,#1c3266 0%,#0b1738 52%,#050e22 100%)";
  // position des images dans le dessin de 540 × 960 : x, y, largeur, hauteur
  var PIC = {"body": [138.33, 260.42, 263.33, 373.75], "body-noel": [138.33, 260.42, 263.33, 373.75], "eye": [246.67, 370.0, 46.67, 52.08], "pupil": [255.83, 381.67, 28.33, 34.58], "wink": [241.25, 382.08, 57.5, 23.75], "mouth": [226.25, 434.17, 87.5, 29.58], "hat": [119.58, 125.42, 353.33, 264.58], "pom": [408.33, 254.17, 100.0, 99.17]};
  var names = ["body", "eye", "pupil", "wink", "mouth"].concat(noel ? ["hat", "pom"] : []);
  function file(n) { return (window.__m3dans || {})[n === "body" && noel ? "body-noel" : n] || DIR + (n === "body" && noel ? "body-noel" : n) + ".webp"; }

  var css = document.createElement("style");
  css.textContent =
    ".m3{position:fixed;inset:0;overflow:hidden;background:" + BG + ";--u:min(calc(100vw / 540),calc(100vh / 960))}" +
    "@supports(height:100dvh){.m3{--u:min(calc(100vw / 540),calc(100dvh / 960))}}" +
    ".m3 *{position:absolute;box-sizing:border-box}" +
    ".m3-st{left:50%;top:50%;width:calc(540*var(--u));height:calc(960*var(--u));margin:calc(-480*var(--u)) 0 0 calc(-270*var(--u))}" +
    ".m3-ray{left:50%;top:44%;width:200vmax;height:200vmax;margin:-100vmax 0 0 -100vmax;border-radius:50%;background:repeating-conic-gradient(rgba(255,255,255,.075) 0 10deg,transparent 10.6deg 25.7deg);-webkit-mask:radial-gradient(closest-side,#000,transparent 85%);mask:radial-gradient(closest-side,#000,transparent 85%)}" +
    ".m3-glow{left:calc(-40*var(--u));top:calc(100*var(--u));width:calc(620*var(--u));height:calc(620*var(--u));background:radial-gradient(closest-side,rgba(110,140,255,.34),transparent)}" +
    ".m3-snow{left:0;top:-100%;width:100%;height:200%}.m3-snow i{border-radius:50%;background:#fff}" +
    ".m3-sh{left:calc(180*var(--u));top:calc(640*var(--u));width:calc(180*var(--u));height:calc(34*var(--u));background:radial-gradient(closest-side,rgba(0,0,0,.55),transparent)}" +
    ".m3 .m3-l{display:block;max-width:none;will-change:transform}.m3 .m3-g{inset:0;will-change:transform}" +
    ".m3-ck{border-radius:50%;background:radial-gradient(closest-side,rgba(196,38,58,.62),rgba(196,38,58,0))}" +
    ".m3-ao{border-radius:50%;background:radial-gradient(closest-side,rgba(112,10,18,.6) 55%,rgba(112,10,18,0))}" +
    ".m3-w,.m3-t{left:0;right:0;text-align:center;white-space:nowrap;line-height:1}" +
    ".m3-w{top:calc(694*var(--u));font:800 calc(76*var(--u))/1.1 'Plus Jakarta Sans',Arial,sans-serif;letter-spacing:-.02em;color:#FFF3E6}" +
    ".m3-t{top:calc(786*var(--u));font:italic 600 calc(26*var(--u))/1.3 Fraunces,Georgia,serif;color:#FFD9D2}" +
    ".m3-cf{left:calc(270*var(--u));top:calc(380*var(--u))}.m3-cf i{opacity:0;border-radius:2px}" +
    "html.wz-boot body::after{content:none!important}";
  document.head.appendChild(css);

  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function ease(x) { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }
  function mix(t, pts) { for (var i = 1; i < pts.length; i++) if (t <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * ease((t - a[0]) / (b[0] - a[0])); } return pts[pts.length - 1][1]; }

  // ---------- la chorégraphie (secondes → pose). Angles en degrés, longueurs en unités du dessin ----------
  var END = 2.8, WINK = 1.24, OPEN = 1.58;
  var yaw = function (t) { return mix(t, [[0, -46], [.62, 13], [.95, 9], [1.2, 24], [1.75, 21], [2.3, -7], [END, 0]]); };
  var pitch = function (t) { return mix(t, [[0, -14], [.6, 5], [1.0, 0], [1.24, 6], [1.75, 4], [END, 0]]); };
  var tilt = function (t) { return mix(t, [[0, -12], [.55, 4], [.95, 0], [1.24, 6.5], [1.75, 5], [2.35, -2], [END, 0]]); };
  var lift = function (t) { return mix(t, [[0, 210], [.44, -34], [.72, 8], [.98, 6], [1.2, -20], [1.5, 2], [2.1, -5], [END, 0]]); };
  var squash = function (t) { return mix(t, [[0, 1.10], [.44, 1.05], [.70, .93], [.90, 1.02], [1.06, .955], [1.24, 1.045], [1.48, .975], [1.7, 1.01], [2, 1], [END, 1]]); };
  var size = function (t) { return mix(t, [[0, .42], [.5, .97], [.75, .94], [END, .94]]); };
  // 0 ouvert, 1 fermé : la paupière tombe vite, reste close un instant, puis se relève plus doucement (comme un vrai clin d'œil)
  var shut = function (t) { return ease((t - (WINK - .19)) / .19) * (1 - ease((t - OPEN) / .34)); };
  // le pompon est en retard sur la tête : petit ressort calculé une fois
  var STEP = 1 / 240, lag = [], a = -30, v = 0;
  for (var k = 0; k <= END / STEP; k++) { var tk = k * STEP, goal = (yaw(tk) - yaw(tk + .02)) * 5 + (lift(tk) - lift(tk + .02)) * -1.1; v += ((goal - a) * 190 - v * 9) * STEP; a += v * STEP; lag.push(a * (1 - ease((tk - 2.3) / .5))); }
  var swing = function (t) { return Math.max(-34, Math.min(34, lag[Math.min(lag.length - 1, Math.round(t / STEP))] || 0)); };

  var D = Math.PI / 180;
  function u(n) { return "calc(" + n.toFixed(2) + "*var(--u))"; }
  // un point du visage : angle de départ, hauteur, rayon de la tête à cette hauteur
  function onFace(th, R, sy) {
    return function (t) { var g = th + yaw(t) * D, p = pitch(t); return { x: R * Math.sin(g), y: p * 1.5 + (1 - Math.cos(g)) * -5, sx: Math.max(.05, Math.cos(g)), sy: sy ? sy(t) : 1 }; };
  }
  function css3(p, extra) { return "translate3d(" + u(p.x) + "," + u(p.y) + ",0) scale(" + p.sx.toFixed(4) + "," + p.sy.toFixed(4) + ")" + (extra || ""); }

  function build(host, t0) {
    var anims = [];
    function add(parent, cls, st, tag) { var e = document.createElement(tag || "div"); e.className = cls; if (st) for (var s in st) e.style[s] = st[s]; parent.appendChild(e); return e; }
    function pic(parent, n) {
      var b = PIC[n === "body" && noel ? "body-noel" : n], e = add(parent, "m3-l", { left: u(b[0]), top: u(b[1]), width: u(b[2]), height: u(b[3]) }, "img");
      e.alt = ""; e.decoding = "sync"; e.src = file(n); return e;
    }
    // joue une pose calculée à chaque 1/60 s ; en mode « moins d'animations », on garde seulement la pose finale
    function play(e, pose, o) {
      o = o || {}; var end = o.end || END, last = pose(end);
      for (var q in last) e.style[q] = last[q];
      if (still || !e.animate) return;
      var n = Math.round(end * 60), f = []; for (var i = 0; i <= n; i++) f.push(pose(i / n * end));
      var an = e.animate(f, { duration: end * 1000, fill: "backwards" }); an.startTime = t0; anims.push(an);
    }
    function loop(e, frames, ms, o) { if (still || !e.animate) return; var an = e.animate(frames, Object.assign({ duration: ms, iterations: Infinity, easing: "linear" }, o || {})); an.startTime = t0 + ((o && o.at) || 0); }

    var ray = add(host, "m3-ray"); loop(ray, [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], 60000);
    // neige : trois rideaux, du plus lointain au plus proche
    [[16, 1.6, 15000, .45], [12, 2.8, 9500, .7], [7, 5, 6200, .9]].forEach(function (c, z) {
      var s = add(host, "m3-snow", { opacity: c[3] }), h = "";
      for (var i = 0; i < c[0]; i++) { var x = rnd(i + z * 50 + 1) * 100, y = rnd(i + z * 50 + 9) * 50, r = c[1] * (.7 + rnd(i + z * 9) * .7) * 2; [0, 50].forEach(function (d) { h += '<i style="left:' + x.toFixed(2) + "%;top:" + (y + d).toFixed(2) + "%;width:" + r.toFixed(1) + "px;height:" + r.toFixed(1) + 'px"></i>'; }); }
      s.innerHTML = h; loop(s, [{ transform: "translate3d(0,0,0)" }, { transform: "translate3d(0,50%,0)" }], c[2]);
    });
    var st = add(host, "m3-st"); add(st, "m3-glow");
    var sh = add(st, "m3-sh"); play(sh, function (t) { var l = clamp(1 + Math.min(0, lift(t)) / 70), g = t < .3 ? ease(t / .3) : 1; return { transform: "scale(" + (.62 + .38 * l).toFixed(4) + ")", opacity: String((g * (.35 + .65 * l)).toFixed(3)) }; });

    // respiration sans fin, autour de la pointe : démarre à amplitude nulle, donc sans à-coup
    var idle = add(st, "m3-g", { left: u(-10), right: "auto", width: "100%", transformOrigin: "50% 66%" });
    if (!still && idle.animate) { var fr = []; for (var i = 0; i <= 60; i++) { var w = i / 60 * Math.PI * 2; fr.push({ transform: "translate3d(0," + u(-(1 - Math.cos(w)) * 4) + ",0) scale(" + (1 - Math.sin(w) * .008).toFixed(5) + "," + (1 + Math.sin(w) * .010).toFixed(5) + ")" }); } loop(idle, fr, 2300, { at: 2350 }); }
    var m = add(idle, "m3-g", { transformOrigin: "50% 66%" });
    play(m, function (t) { var s = squash(t), z = size(t); return { transform: "translate3d(0," + u(lift(t)) + ",0) rotate(" + tilt(t).toFixed(3) + "deg) scale(" + (z / Math.sqrt(s)).toFixed(4) + "," + (z * s).toFixed(4) + ")", opacity: String(ease(t / .16)) }; });

    pic(m, "body");
    // joues, yeux, bouche : posés sur la courbure (rayon 130 à la hauteur des yeux)
    function part(cx, cy, th, R, sy) { var g = add(m, "m3-l", { left: u(cx), top: u(cy), width: "0", height: "0" }); play(g, function (t) { return { transform: css3(onFace(th, R, sy)(t)) }; }); return g; }
    function inPart(g, n, cx, cy) { var b = PIC[n], e = pic(g, n); e.style.left = u(b[0] - cx); e.style.top = u(b[1] - cy); return e; }
    [-1, 1].forEach(function (s) { var c = part(270, 446, s * 41 * D, 124); var ck = add(c, "m3-ck", { left: u(-36), top: u(-24), width: u(72), height: u(48) }); if (s === 1) play(ck, function (t) { return { transform: "translate3d(0," + u(-9 * shut(t)) + ",0) scale(" + (1 + .1 * shut(t)).toFixed(4) + ")" }; }); });
    var EY = 398, near = Math.asin(48 / 130);
    [-1, 1].forEach(function (s) {
      var e = part(270, EY, s * near, 130);
      add(e, "m3-ao", { left: u(-30), top: u(-28), width: u(60), height: u(66) });
      var ball = add(e, "m3-g", { inset: "auto", left: "0", top: "0", width: "0", height: "0" });
      inPart(ball, "eye", 270, EY);
      var pu = inPart(ball, "pupil", 270, EY);
      play(pu, function (t) { return { transform: "translate3d(" + u(yaw(t) * .17) + "," + u(pitch(t) * .25) + ",0)" }; });
      if (s === 1) {   // l'œil du clin d'œil : deux paupières de la couleur du visage glissent dans l'orbite et se rejoignent
        var skin = noel ? "linear-gradient(#c24a3c 0%,#c24a3c 26%,#e56153 40%,#f56b5b 60%,#f56b5c 76%)" : "#f56b5c", ink = "#2b3247";
        var orb = add(e, "m3-l", { left: u(-24.5), top: u(-29.5), width: u(49), height: u(55), borderRadius: "50%", overflow: "hidden" });
        // une fois l'œil bien clos, les paupières s'effacent : on ne voit plus que la peau et le trait
        play(orb, function (t) { return { opacity: String(1 - ease((shut(t) - .9) / .1)) }; });
        orb.appendChild(ball); ball.style.left = u(24.5); ball.style.top = u(29.5);
        var up = add(orb, "m3-l", { left: u(-6), top: u(-8), width: u(61), height: u(56), background: skin, borderBottom: u(4) + " solid " + ink, borderRadius: "0 0 50% 50% / 0 0 " + u(14) + " " + u(14) });
        play(up, function (t) { return { transform: "translate3d(0," + u(5 - (1 - shut(t)) * 59) + ",0)" }; });
        var low = add(orb, "m3-l", { left: u(-4.5), top: u(23), width: u(58), height: u(60), background: "#f56b5c", borderTop: u(5) + " solid " + ink, borderRadius: "50% 50% 0 0 / " + u(27) + " " + u(27) + " 0 0" });
        play(low, function (t) { var c = shut(t); return { transform: "translate3d(0," + u((1 - c * c) * 34) + ",0)" }; });
        play(ball, function (t) { var o = ease((t - OPEN - .2) / .16) * (1 - ease((t - OPEN - .38) / .3)); return { transform: "scale(" + (1 + o * .03).toFixed(4) + "," + (1 + o * .06).toFixed(4) + ")" }; });
        play(e.firstChild, function (t) { return { opacity: String(1 - shut(t)) }; });
        play(inPart(e, "wink", 270, EY - 9), function (t) { var c = ease((shut(t) - .8) / .14); return { opacity: String(c), transform: "scale(" + (.9 + .1 * c).toFixed(4) + ")" }; });
      } else play(ball, function (t) { var c = shut(t); return { transform: "scale(" + (1 + c * .05).toFixed(4) + "," + (1 - c * .10).toFixed(4) + ")" }; });
    });
    var mo = part(270, 459, 0, 122);   // bouche descendue de 19 : elle était trop près des yeux
    play(inPart(mo, "mouth", 270, 440), function (t) { var c = shut(t); return { transform: "translate3d(" + u(4 * c) + ",0,0) rotate(" + (-6 * c).toFixed(3) + "deg) scale(" + (1 + c * .16).toFixed(4) + "," + (1 + c * .42).toFixed(4) + ")", transformOrigin: "50% 0" }; });
    if (noel) {
      var h = add(m, "m3-g", { transformOrigin: "50% 36%" });
      play(h, function (t) { var y = yaw(t), p = pitch(t); return { transform: "translate3d(" + u(y * .14) + "," + u(2 + p * .35) + ",0) rotate(" + (swing(t) * .05).toFixed(3) + "deg) skewX(" + (-y * .16).toFixed(3) + "deg) scale(" + (1 - Math.abs(y) * .0009).toFixed(4) + ",1)" }; });
      var hang = add(h, "m3-g", { transformOrigin: "84.3% 29.6%" });
      play(hang, function (t) { return { transform: "rotate(" + swing(t).toFixed(3) + "deg)" }; });
      pic(hang, "pom"); pic(h, "hat");
    }

    // confettis au moment du clin d'œil
    if (!still) {
      var cf = add(st, "m3-cf"), col = ["#FFD23F", "#3AB0FF", "#FF4D6D", "#FFFFFF", "#4ADE80"];
      for (var j = 0; j < 34; j++) (function (j) {
        var e = add(cf, "", { width: u(9 + rnd(j + 90) * 8), height: u(6 + rnd(j + 30) * 6), background: col[j % 5] }, "i"), an = rnd(j) * Math.PI * 2, sp = 190 + rnd(j + 11) * 330, f = [], n = 24;
        for (var i = 0; i <= n; i++) { var q = i / n * 1.35, dr = (1 - Math.exp(-2.2 * q)) / 2.2; f.push({ transform: "translate3d(" + u(Math.cos(an) * sp * dr * 1.7) + "," + u((Math.sin(an) * sp - 130) * dr * 1.7 + 330 * q * q) + ",0) rotate3d(" + rnd(j + 2).toFixed(2) + ",1," + rnd(j + 5).toFixed(2) + "," + (q * 620 * (rnd(j + 6) > .5 ? 1 : -1) + j * 40).toFixed(1) + "deg)", opacity: String(clamp(1.5 - q * 1.15) * (i ? 1 : 0)) }); }
        if (e.animate) { var x = e.animate(f, { duration: 1350 }); x.startTime = t0 + (WINK - .02) * 1000; }
      })(j);
    }
    var wd = add(st, "m3-w"); wd.textContent = "Whazup"; play(wd, function (t) { var w = ease((t - .55) / .5); return { opacity: String(w), transform: "translate3d(0," + u((1 - w) * 16) + ",0)" }; });
    var tg = add(st, "m3-t"); tg.textContent = "Si j’avais su, j’y serais allé."; play(tg, function (t) { var w = ease((t - .9) / .5); return { opacity: String(w), transform: "translate3d(0," + u((1 - w) * 12) + ",0)" }; });
  }

  // ---------- mise en place ----------
  var nw = document.createElement("div"); nw.id = "splash-screen"; nw.className = "splash-screen m3"; nw.setAttribute("aria-hidden", "true"); nw.style.background = BG; nw.style.zIndex = "200";
  // app.js cherche ce bloc pour ses confettis d'origine : gardé, masqué comme aujourd'hui
  var burst = document.createElement("div"); burst.className = "splash-confetti-burst"; burst.id = "splashConfettiBurst"; burst.style.display = "none"; nw.appendChild(burst);
  old.parentNode.replaceChild(nw, old);

  // UN SEUL bonhomme : la scène #wz-veil-mascot le joue une fois, puis reste jusqu'à ce que l'accueil soit prêt.
  // #splash-screen reste vide et transparent par-dessus (d'autres fichiers attendent qu'il disparaisse).
  var veil = null, leftAt = 0, skip = false, manual = window.__m3Manual, born = Date.now(), began = 0, root = document.documentElement;
  // déjà venu sur le site : ouverture plus courte (1,3 s au lieu de 2,9 s)
  var revient = false; try { revient = !manual && !!localStorage.getItem("wz_ouverture_vue"); if (!manual) localStorage.setItem("wz_ouverture_vue", "1"); } catch (e) {}
  var direct = /[?&](ev|ville)=[^&]/.test(location.search);   // lien direct vers une sortie ou une ville : on n'attend pas la fin
  // retour depuis « Cafés & tables sympas » ou les mentions légales : le bonhomme a déjà été vu, l'accueil revient dès qu'il est prêt
  try { var nav = performance.getEntriesByType("navigation")[0]; if ((nav && nav.type === "back_forward") || (document.referrer.indexOf(location.origin + "/") === 0 && /\/(adresses|mentions-legales|confidentialite)\.html/.test(document.referrer))) direct = true; } catch (e) {}
  if (!manual) {
    veil = document.createElement("div"); veil.id = "wz-veil-mascot"; veil.className = "m3"; veil.setAttribute("aria-hidden", "true"); veil.style.cssText = "z-index:199;transition:opacity .35s"; document.body.appendChild(veil);
    nw.classList.remove("m3"); nw.style.background = "transparent";
    // un toucher (ou une touche du clavier) passe l'animation : l'accueil s'affiche dès qu'il est prêt.
    // Le geste s'arrête ici : il ne déclenche rien derrière le bonhomme.
    var held = false;   // geste commencé sur le bonhomme : il est ignoré jusqu'au bout, même si l'accueil apparaît entre-temps
    ["pointerdown", "touchstart", "mousedown", "click", "keydown"].forEach(function (ev) {
      window.addEventListener(ev, function (e) {
        if (!e.isTrusted) return;   // seulement un vrai geste : le site clique lui-même sur « Choisir une ville » au démarrage
        // e.timeStamp = l'heure réelle du geste : sur un téléphone occupé, il peut être traité bien après. Marge pour ceux qui tapotent plusieurs fois.
        // Le bonhomme s'efface en 350 ms, mais l'accueil se voit tout de suite : un bouton touché pendant ce fondu était ignoré (01/01/2027). Compté depuis le début du fondu.
        var up = !!veil || (leftAt && (e.timeStamp || performance.now()) - leftAt < (skip ? 500 : 150));
        if (ev === "pointerdown") held = up;
        if (!up && !(held && ev !== "keydown")) return;
        if (ev === "keydown" && (e.ctrlKey || e.metaKey || e.altKey)) return;
        skip = true; e.stopImmediatePropagation(); if (ev === "click") { e.preventDefault(); held = false; }
      }, true);
    });
    function voir() {
      if (!veil) return;
      var played = direct || skip || (began && Date.now() - began > (still ? 1500 : revient ? 1300 : 2000));
      if ((played && (!root.classList.contains("wz-boot") || (window.__wzPrem && began && Date.now() - began >= window.__wzPrem))) || Date.now() - born > 12500) { var gone = veil; veil = null; leftAt = performance.now(); gone.style.pointerEvents = "none"; gone.style.opacity = 0; setTimeout(function () { gone.remove(); }, 450); return; }
    }
    (function chk() { voir(); if (veil) setTimeout(chk, 25); })();
    // l'accueil vient d'être prêt : on ouvre tout de suite, sans attendre une minuterie (après warm-theme.js, qui peut remettre le voile)
    try { new MutationObserver(function () { Promise.resolve().then(voir); }).observe(root, { attributes: true, attributeFilter: ["class"] }); } catch (e) {}
  }

  var done = false;
  function start() {
    if (done) return; done = true; began = Date.now();
    if (manual || veil) build(veil || nw, document.timeline ? document.timeline.currentTime : performance.now());
  }
  function flat() {   // images absentes ou trop lentes : l'écran actuel
    if (done) return; done = true; if (veil) { veil.remove(); veil = null; }
    nw.style.background = BG; nw.classList.remove("m3"); if (!nw.isConnected) return; var s = document.createElement("script"); s.src = "ouverture.js"; document.body.appendChild(s);
  }
  window.__m3Start = function () { [].slice.call(nw.children).forEach(function (c) { if (c !== burst) c.remove(); }); done = false; start(); };
  Promise.all(names.map(function (n) { var i = new Image(); i.src = file(n); return i.decode ? i.decode() : new Promise(function (r, x) { i.onload = r; i.onerror = x; }); })).then(start, flat);
  if (!manual) setTimeout(flat, 4500);
})();
