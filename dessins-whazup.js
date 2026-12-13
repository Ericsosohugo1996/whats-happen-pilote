// ---- Dessins Whazup (13 déc. 2026) ----
// Quand un lieu touristique n'a pas encore de vraie photo vérifiée, on montre un DESSIN (jamais la photo d'un autre lieu).
// Pour éviter l'effet « toujours la même image » : un dessin par type de lieu (château, église, musée, plage, phare, nature,
// monument, village, bar, marché, concert, spectacle, sport, fête, famille), en 4 ambiances (matin, après-midi, coucher de
// soleil, soir) et 2 sens. Le choix dépend du lieu lui-même : un lieu garde toujours le même dessin.
// Utilisation : WzDessin(ev) → image (data:image/svg+xml…). POUR ANNULER : retirer la ligne <script src="dessins-whazup.js">.
(function () {
  "use strict";
  function fold(t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
  function rng(seed) { var x = seed || 1; return function () { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return (x >>> 8) / 16777216; }; }

  var PAL = [
    { n: "matin", s1: "#BFE3F5", s2: "#EEF8FC", sun: "#F6C85F", g1: "#CFE3B4", g2: "#B5D39A", wall: "#FBF4E8", wall2: "#EFE2CC", roof: "#D2694B", roof2: "#B8553B", stone: "#E4D6BE", dark: "#5B6B7A", win: "#8FB7CC", sea: "#4FA3C7", sea2: "#7CC3DE", sand: "#F1DDB0", night: false },
    { n: "aprem", s1: "#93CBEA", s2: "#DCEFF8", sun: "#FFD36E", g1: "#E6D3A6", g2: "#CDB585", wall: "#FFF7EA", wall2: "#F2DFC0", roof: "#C95F3F", roof2: "#A94B32", stone: "#E9D9B8", dark: "#4E5D6C", win: "#7FAFC6", sea: "#2E8FBF", sea2: "#62B6D9", sand: "#F4D99C", night: false },
    { n: "coucher", s1: "#F29E7A", s2: "#FBD9B0", sun: "#F26B3A", g1: "#D9B98C", g2: "#C29D70", wall: "#FBE6CF", wall2: "#EBCDAE", roof: "#B4533A", roof2: "#94402C", stone: "#DCC2A0", dark: "#5A4A55", win: "#F5C27A", sea: "#C9708A", sea2: "#E89A8E", sand: "#EBC593", night: false },
    { n: "soir", s1: "#26335E", s2: "#6A5A92", sun: "#F4E9C8", g1: "#3D4A66", g2: "#323D57", wall: "#B9AFC2", wall2: "#A397B0", roof: "#6E4E6A", roof2: "#5A3E58", stone: "#9E94AE", dark: "#1F2740", win: "#FFD27A", sea: "#2F3F73", sea2: "#465A93", sand: "#8C86A0", night: true }
  ];

  function sky(p, r) {
    var o = '<defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + p.s1 + '"/><stop offset="1" stop-color="' + p.s2 + '"/></linearGradient></defs>' +
      '<rect width="200" height="120" fill="url(#k)"/>';
    var sx = 150 + r() * 35, sy = 18 + r() * 14;
    if (p.night) {
      for (var i = 0; i < 14; i++) o += '<circle cx="' + (r() * 200).toFixed(1) + '" cy="' + (r() * 55).toFixed(1) + '" r="' + (0.4 + r() * 0.7).toFixed(2) + '" fill="#fff" opacity="' + (0.5 + r() * 0.5).toFixed(2) + '"/>';
      o += '<circle cx="' + sx + '" cy="' + sy + '" r="8" fill="' + p.sun + '"/><circle cx="' + (sx + 3.5) + '" cy="' + (sy - 2) + '" r="7" fill="' + p.s1 + '"/>';
    } else {
      o += '<circle cx="' + sx + '" cy="' + sy + '" r="' + (p.n === "coucher" ? 13 : 9) + '" fill="' + p.sun + '" opacity="0.95"/>';
      for (var c = 0; c < 2; c++) { var cx = 15 + r() * 110, cy = 14 + r() * 22; o += '<g fill="#fff" opacity="0.75"><ellipse cx="' + cx + '" cy="' + cy + '" rx="14" ry="4.5"/><ellipse cx="' + (cx + 7) + '" cy="' + (cy - 3) + '" rx="8" ry="4.5"/></g>'; }
    }
    return o;
  }
  function hills(p, y) { return '<path d="M0,' + y + ' Q40,' + (y - 14) + ' 85,' + (y - 4) + ' T200,' + (y - 8) + ' V120 H0 Z" fill="' + p.g2 + '"/><rect y="' + (y + 4) + '" width="200" height="' + (116 - y) + '" fill="' + p.g1 + '"/>'; }
  function tree(x, y, s, p) { return '<rect x="' + (x - 1) + '" y="' + y + '" width="2" height="' + (8 * s) + '" fill="#6B4F3A"/><ellipse cx="' + x + '" cy="' + (y - 2 * s) + '" rx="' + (5 * s) + '" ry="' + (7 * s) + '" fill="' + (p.night ? "#2E4A3E" : "#5E8C55") + '"/>'; }
  function cypress(x, y, h, p) { return '<path d="M' + x + ',' + (y - h) + ' C' + (x + 4) + ',' + (y - h * 0.6) + ' ' + (x + 4) + ',' + (y - 4) + ' ' + x + ',' + y + ' C' + (x - 4) + ',' + (y - 4) + ' ' + (x - 4) + ',' + (y - h * 0.6) + ' ' + x + ',' + (y - h) + ' Z" fill="' + (p.night ? "#22382F" : "#3F6B45") + '"/>'; }
  function wins(x, y, n, w, h, gap, p) { var o = ""; for (var i = 0; i < n; i++) o += '<rect x="' + (x + i * (w + gap)) + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1" fill="' + p.win + '"/>'; return o; }
  function house(x, y, w, h, p, roofCol) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + p.wall + '"/><polygon points="' + (x - 2) + ',' + y + ' ' + (x + w / 2) + ',' + (y - w * 0.45) + ' ' + (x + w + 2) + ',' + y + '" fill="' + (roofCol || p.roof) + '"/>' + wins(x + 3, y + 5, Math.max(1, Math.floor((w - 4) / 7)), 4, 5, 3, p); }

  var T = {
    chateau: function (p, r) {
      var o = hills(p, 88), cr = function (x, y, w) { var s = ""; for (var i = 0; i < w; i += 4) s += '<rect x="' + (x + i) + '" y="' + (y - 3) + '" width="2.4" height="3" fill="' + p.stone + '"/>'; return s; };
      o += '<rect x="60" y="52" width="80" height="40" fill="' + p.stone + '"/>' + cr(60, 52, 80);
      o += '<rect x="50" y="36" width="18" height="56" fill="' + p.wall2 + '"/><polygon points="47,37 59,18 71,37" fill="' + p.roof2 + '"/>';
      o += '<rect x="132" y="40" width="18" height="52" fill="' + p.wall2 + '"/><polygon points="129,41 141,22 153,41" fill="' + p.roof2 + '"/>';
      o += '<rect x="90" y="30" width="20" height="30" fill="' + p.wall2 + '"/>' + cr(90, 30, 20);
      o += '<path d="M93,92 V80 a7,7 0 0 1 14,0 V92 Z" fill="' + p.dark + '"/>' + wins(54, 50, 1, 6, 8, 0, p) + wins(136, 52, 1, 6, 8, 0, p) + wins(72, 64, 2, 5, 7, 41, p) + wins(96, 38, 1, 8, 8, 0, p);
      return o + tree(26, 92, 1.2, p) + tree(176, 94, 1, p);
    },
    eglise: function (p, r) {
      var o = hills(p, 90);
      o += '<rect x="64" y="56" width="66" height="38" fill="' + p.wall + '"/><polygon points="60,57 97,36 134,57" fill="' + p.roof + '"/>';
      o += '<rect x="122" y="28" width="20" height="66" fill="' + p.wall2 + '"/><polygon points="119,29 132,6 145,29" fill="' + p.roof2 + '"/>';
      o += '<path d="M129,46 v-6 a3,3 0 0 1 6,0 v6 Z" fill="' + p.dark + '"/><line x1="132" y1="2" x2="132" y2="8" stroke="' + p.dark + '" stroke-width="1"/><line x1="129.5" y1="4" x2="134.5" y2="4" stroke="' + p.dark + '" stroke-width="1"/>';
      o += '<circle cx="97" cy="62" r="6" fill="' + p.win + '" stroke="' + p.wall2 + '" stroke-width="1.5"/><path d="M90,94 V80 a7,7 0 0 1 14,0 V94 Z" fill="' + p.dark + '"/>' + wins(70, 72, 1, 5, 10, 0, p) + wins(115, 72, 1, 5, 10, 0, p);
      return o + cypress(40, 94, 30, p) + cypress(50, 94, 22, p) + tree(170, 94, 1.1, p);
    },
    musee: function (p, r) {
      var o = '<rect y="90" width="200" height="30" fill="' + p.stone + '"/>' + tree(22, 92, 1.1, p) + tree(180, 92, 1.1, p);
      o += '<rect x="40" y="84" width="120" height="8" fill="' + p.wall2 + '"/><rect x="46" y="50" width="108" height="34" fill="' + p.wall + '"/>';
      o += '<polygon points="40,51 100,26 160,51" fill="' + p.wall2 + '"/><polygon points="52,48 100,31 148,48" fill="' + p.wall + '"/>';
      for (var i = 0; i < 6; i++) o += '<rect x="' + (52 + i * 18) + '" y="52" width="6" height="32" fill="' + p.wall2 + '"/>';
      o += '<rect x="94" y="66" width="12" height="18" fill="' + p.dark + '"/>';
      for (var j = 0; j < 3; j++) o += '<rect x="' + (36 - j * 2) + '" y="' + (92 + j * 3) + '" width="' + (128 + j * 4) + '" height="3" fill="' + p.wall2 + '"/>';
      return o;
    },
    plage: function (p, r) {
      var o = '<rect y="62" width="200" height="30" fill="' + p.sea + '"/>';
      for (var i = 0; i < 5; i++) o += '<path d="M' + (r() * 180) + ',' + (68 + r() * 18) + ' q4,-2 8,0" stroke="' + p.sea2 + '" stroke-width="1.2" fill="none"/>';
      o += '<path d="M0,86 Q60,80 120,88 T200,84 V120 H0 Z" fill="' + p.sand + '"/>';
      o += '<path d="M' + (140 + r() * 30) + ',64 l10,0 l-5,-16 Z" fill="#fff"/><rect x="' + (139 + r() * 30) + '" y="64" width="14" height="3" fill="' + p.roof + '"/>';
      var ux = 50 + r() * 40;
      o += '<line x1="' + ux + '" y1="104" x2="' + ux + '" y2="82" stroke="' + p.dark + '" stroke-width="1.2"/><path d="M' + (ux - 14) + ',84 Q' + ux + ',70 ' + (ux + 14) + ',84 Z" fill="' + p.roof + '"/><path d="M' + (ux - 5) + ',84 Q' + ux + ',72 ' + (ux + 5) + ',84 Z" fill="#fff" opacity="0.8"/>';
      o += '<rect x="' + (ux + 8) + '" y="100" width="18" height="4" rx="2" fill="' + p.sea2 + '"/>';
      return o + '<path d="M0,62 Q30,52 60,62 Z" fill="' + p.g2 + '"/>';
    },
    phare: function (p, r) {
      var o = '<rect y="70" width="200" height="50" fill="' + p.sea + '"/>';
      for (var i = 0; i < 6; i++) o += '<path d="M' + (r() * 190) + ',' + (76 + r() * 36) + ' q4,-2 8,0" stroke="' + p.sea2 + '" stroke-width="1.2" fill="none"/>';
      o += '<path d="M80,120 L95,78 Q120,64 150,74 L175,120 Z" fill="' + p.g2 + '"/><path d="M100,84 Q120,72 146,80 L150,90 Q122,82 104,94 Z" fill="' + p.g1 + '"/>';
      o += '<polygon points="118,76 132,76 129,34 121,34" fill="#fff"/><rect x="120" y="44" width="10" height="5" fill="' + p.roof + '"/><rect x="119.5" y="58" width="11" height="5" fill="' + p.roof + '"/>';
      o += '<rect x="119" y="27" width="12" height="7" fill="' + p.win + '"/><polygon points="117,27 125,20 133,27" fill="' + p.roof2 + '"/><rect x="134" y="66" width="16" height="10" fill="' + p.wall + '"/><polygon points="132,66 142,60 152,66" fill="' + p.roof + '"/>';
      if (p.night) o += '<polygon points="125,30 60,18 60,42" fill="#FFE9A8" opacity="0.35"/>';
      return o;
    },
    nature: function (p, r) {
      var o = '<path d="M0,72 L40,40 L70,66 L110,30 L150,64 L175,48 L200,62 V120 H0 Z" fill="' + (p.night ? "#4A5570" : "#9FB5A0") + '"/>';
      o += '<path d="M104,36 L110,30 L117,37 L112,35 Z" fill="#fff" opacity="0.8"/>' + hills(p, 82);
      o += '<ellipse cx="' + (90 + r() * 40) + '" cy="100" rx="30" ry="6" fill="' + p.sea2 + '"/>';
      for (var i = 0; i < 6; i++) o += tree(10 + i * 34 + r() * 10, 88 + r() * 10, 0.9 + r() * 0.5, p);
      return o + '<path d="M40,120 C60,104 80,104 90,96" stroke="' + p.sand + '" stroke-width="4" fill="none"/>';
    },
    monument: function (p, r) {
      var o = '<rect y="88" width="200" height="32" fill="' + p.stone + '"/>' + house(8, 60, 30, 28, p) + house(162, 58, 30, 30, p, p.roof2);
      o += '<rect x="78" y="36" width="44" height="52" fill="' + p.wall2 + '"/><path d="M88,88 V62 a12,12 0 0 1 24,0 V88 Z" fill="' + p.s2 + '"/>';
      o += '<rect x="74" y="30" width="52" height="7" fill="' + p.wall + '"/><rect x="82" y="40" width="36" height="3" fill="' + p.wall + '"/>';
      o += '<ellipse cx="100" cy="104" rx="20" ry="5" fill="' + p.wall2 + '"/><rect x="97" y="94" width="6" height="10" fill="' + p.wall2 + '"/><path d="M100,94 q-6,-8 -10,2 M100,94 q6,-8 10,2" stroke="' + p.sea2 + '" stroke-width="1.5" fill="none"/>';
      return o + tree(55, 90, 1, p) + tree(145, 90, 1, p);
    },
    village: function (p, r) {
      var o = hills(p, 80), cols = [p.roof, p.roof2, "#D9925A"];
      for (var i = 0; i < 5; i++) { var w = 22 + r() * 12, h = 20 + r() * 16; o += house(8 + i * 38, 94 - h, w, h, p, cols[i % 3]); }
      o += '<rect x="92" y="34" width="12" height="30" fill="' + p.wall2 + '"/><polygon points="90,35 98,24 106,35" fill="' + p.roof2 + '"/>';
      return o + cypress(70, 94, 24, p) + cypress(150, 94, 20, p) + '<rect y="94" width="200" height="26" fill="' + p.stone + '"/>';
    },
    bar: function (p, r) {
      var o = '<rect width="200" height="120" fill="' + (p.night ? "#2B2238" : "#5A3E36") + '"/><rect y="78" width="200" height="42" fill="' + (p.night ? "#3B2D2A" : "#7A5240") + '"/><rect y="74" width="200" height="6" fill="#A8774F"/>';
      for (var i = 0; i < 9; i++) { var x = 12 + i * 22; o += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="' + (16 + (i % 3) * 5) + '" stroke="#C9B08A" stroke-width="0.6"/><circle cx="' + x + '" cy="' + (18 + (i % 3) * 5) + '" r="3" fill="#FFD27A"/><circle cx="' + x + '" cy="' + (18 + (i % 3) * 5) + '" r="7" fill="#FFD27A" opacity="0.18"/>'; }
      for (var s = 0; s < 2; s++) o += '<rect x="20" y="' + (38 + s * 16) + '" width="160" height="2" fill="#A8774F"/>';
      for (var b = 0; b < 14; b++) o += '<rect x="' + (24 + b * 11) + '" y="' + (28 + (b % 2) * 16) + '" width="4" height="10" rx="1.5" fill="' + ["#8FBF9F", "#E0A458", "#C46A6A", "#9DB4D9"][b % 4] + '"/>';
      o += '<path d="M60,74 l8,0 l-4,-8 Z M64,66 v-6" stroke="#fff" stroke-width="1" fill="#F2B6A0"/><path d="M128,74 h8 v-12 h-8 Z" fill="#F6D36B" opacity="0.9"/><circle cx="100" cy="70" r="4" fill="#E8F4F8" opacity="0.9"/>';
      return o;
    },
    marche: function (p, r) {
      var o = '<rect y="84" width="200" height="36" fill="' + p.stone + '"/>' + house(0, 44, 40, 40, p) + house(160, 46, 40, 38, p, p.roof2);
      var cols = [["#D9534F", "#fff"], ["#3E8E7E", "#fff"], ["#F0AD4E", "#fff"]];
      for (var i = 0; i < 3; i++) {
        var x = 30 + i * 50, c = cols[(i + Math.floor(r() * 3)) % 3], st = "";
        for (var k = 0; k < 5; k++) st += '<rect x="' + (x + k * 8) + '" y="58" width="8" height="10" fill="' + (k % 2 ? c[1] : c[0]) + '"/>';
        o += st + '<path d="M' + x + ',68 ' + Array(6).join(" ").split("").map(function (_, k) { return "q4,4 8,0"; }).join(" ") + '" fill="' + c[0] + '"/>';
        o += '<rect x="' + (x + 2) + '" y="68" width="1.5" height="22" fill="#6B4F3A"/><rect x="' + (x + 36.5) + '" y="68" width="1.5" height="22" fill="#6B4F3A"/><rect x="' + x + '" y="82" width="40" height="8" fill="#A8774F"/>';
        for (var f = 0; f < 6; f++) o += '<circle cx="' + (x + 5 + f * 6) + '" cy="80" r="2.6" fill="' + ["#E4572E", "#F3A712", "#76B041", "#A23B72"][(f + i) % 4] + '"/>';
      }
      return o;
    },
    concert: function (p, r) {
      var o = '<rect width="200" height="120" fill="' + (p.night ? "#1E1A33" : "#2D2447") + '"/>';
      var c = ["#F26B3A", "#F6C85F", "#7CC3DE", "#C46AD6"];
      for (var i = 0; i < 4; i++) o += '<polygon points="' + (30 + i * 46) + ',0 ' + (10 + i * 46 + r() * 20) + ',84 ' + (50 + i * 46 + r() * 20) + ',84" fill="' + c[i] + '" opacity="0.22"/>';
      o += '<rect y="74" width="200" height="10" fill="#4A3B6B"/><rect x="40" y="58" width="16" height="16" fill="#111"/><rect x="144" y="58" width="16" height="16" fill="#111"/>';
      o += '<circle cx="100" cy="56" r="4" fill="#F4E9C8"/><rect x="97" y="60" width="6" height="14" rx="2" fill="#F26B3A"/>';
      for (var h = 0; h < 16; h++) o += '<circle cx="' + (6 + h * 12.5) + '" cy="' + (98 + (h % 3) * 3) + '" r="6" fill="#151226"/><rect x="' + (2 + h * 12.5) + '" y="' + (103 + (h % 3) * 3) + '" width="8" height="20" fill="#151226"/>';
      return o + '<text x="168" y="40" font-size="14" fill="#F6C85F">♪</text><text x="22" y="34" font-size="11" fill="#7CC3DE">♫</text>';
    },
    spectacle: function (p, r) {
      var o = '<rect width="200" height="120" fill="#3A1F2B"/><rect x="30" y="20" width="140" height="64" fill="' + (p.night ? "#5C4A7A" : "#F6E7C8") + '"/>';
      o += '<path d="M30,14 H170 V26 Q150,34 130,26 Q110,34 100,26 Q90,34 70,26 Q50,34 30,26 Z" fill="#B3263E"/>';
      o += '<path d="M30,26 Q46,60 40,84 H30 Z" fill="#9C1F35"/><path d="M170,26 Q154,60 160,84 H170 Z" fill="#9C1F35"/><rect x="24" y="84" width="152" height="8" fill="#6B3A2A"/>';
      o += '<circle cx="100" cy="58" r="5" fill="' + p.dark + '"/><path d="M93,82 L100,62 L107,82 Z" fill="' + p.roof + '"/>';
      for (var s = 0; s < 3; s++) for (var h = 0; h < 12; h++) o += '<path d="M' + (8 + h * 16) + ',' + (104 + s * 7) + ' a5,4 0 0 1 10,0 Z" fill="#B3263E" opacity="' + (0.9 - s * 0.15) + '"/>';
      return o;
    },
    sport: function (p, r) {
      var o = sky(p, r) + '<rect y="64" width="200" height="56" fill="#5FA05A"/>';
      for (var i = 0; i < 6; i++) o += '<rect x="' + (i * 34) + '" y="64" width="17" height="56" fill="#6BAE63"/>';
      o += '<rect x="20" y="78" width="160" height="34" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="100" y1="78" x2="100" y2="112" stroke="#fff" stroke-width="1.5"/><circle cx="100" cy="95" r="8" fill="none" stroke="#fff" stroke-width="1.5"/>';
      o += '<rect y="44" width="200" height="20" fill="' + p.wall2 + '"/>';
      for (var s = 0; s < 30; s++) o += '<circle cx="' + (3 + s * 6.7) + '" cy="' + (50 + (s % 2) * 7) + '" r="2" fill="' + ["#D2694B", "#4FA3C7", "#F6C85F", "#fff"][s % 4] + '"/>';
      return o + '<circle cx="' + (60 + r() * 80) + '" cy="100" r="3" fill="#fff"/>';
    },
    fete: function (p, r) {
      var o = hills(p, 86) + '<polygon points="40,90 70,50 100,90" fill="#F6E7C8"/><polygon points="100,90 135,44 170,90" fill="#fff"/><path d="M62,90 l8,-18 l8,18 Z" fill="' + p.dark + '"/>';
      o += '<path d="M40,90 L70,50 L100,90" fill="none" stroke="' + p.roof + '" stroke-width="2"/><path d="M100,90 L135,44 L170,90" fill="none" stroke="' + p.roof + '" stroke-width="2"/>';
      var c = ["#E4572E", "#F3A712", "#76B041", "#29B6F6", "#A23B72"];
      for (var g = 0; g < 2; g++) { var y = 18 + g * 12; o += '<path d="M0,' + y + ' Q100,' + (y + 18) + ' 200,' + y + '" stroke="#fff" stroke-width="0.6" fill="none"/>'; for (var i = 0; i < 12; i++) { var x = 8 + i * 16, yy = y + 18 * 4 * (x / 200) * (1 - x / 200) * 0.9; o += '<polygon points="' + (x - 4) + ',' + yy + ' ' + (x + 4) + ',' + yy + ' ' + x + ',' + (yy + 8) + '" fill="' + c[(i + g) % 5] + '"/>'; } }
      return o;
    },
    famille: function (p, r) {
      var o = hills(p, 80) + tree(30, 90, 1.4, p) + tree(170, 88, 1.3, p);
      var c = ["#E4572E", "#F3A712", "#29B6F6", "#A23B72", "#76B041"];
      for (var i = 0; i < 5; i++) { var x = 70 + i * 14 + r() * 6, y = 30 + r() * 20; o += '<path d="M' + x + ',' + (y + 9) + ' Q' + (x + 3) + ',' + (y + 25) + ' 100,92" stroke="' + p.dark + '" stroke-width="0.5" fill="none"/><ellipse cx="' + x + '" cy="' + y + '" rx="6" ry="8" fill="' + c[i] + '"/>'; }
      o += '<path d="M120,100 h24 l-4,-12 h-16 Z" fill="' + p.roof + '"/><rect x="128" y="82" width="2" height="6" fill="' + p.dark + '"/><path d="M118,82 Q130,72 142,82 Z" fill="#fff"/>';
      return o + '<rect y="104" width="200" height="16" fill="' + p.g2 + '"/>';
    }
  };

  function themeOf(ev) {
    var t = fold((ev && ev.title) || ""), c = (ev && ev.category) || "";
    if (ev && (ev.isBar || c === "Bar" || c === "Soirée" || c === "Restaurant")) return "bar";
    if (c === "Marché" || c === "Brocante") return "marche";
    if (c === "Musique") return "concert";
    if (c === "Spectacles" || c === "Cinéma") return "spectacle";
    if (c === "Sport") return "sport";
    if (c === "Festival") return "fete";
    if (c === "Famille") return "famille";
    if (/\b(phare|cap|port|pointe|batterie|semaphore|calanque)\b/.test(t)) return "phare";
    if (/\b(plage|baie|anse|crique|lido)\b/.test(t)) return "plage";
    if (/\b(chateau|fort|citadelle|donjon|remparts?|bastide|tour|guerite|forteresse|oppidum|castrum)\b/.test(t)) return "chateau";
    if (/\b(eglise|chapelle|cathedrale|basilique|abbaye|prieure|collegiale|oratoire|calvaire|couvent|monastere)\b/.test(t)) return "eglise";
    if (/\b(musee|museum|galerie|fondation|expo|exposition|art|centre d.art|espace)\b/.test(t) || c === "Expo") return "musee";
    if (/\b(jardin|parc|foret|bois|lac|cascade|gorges?|mont|col|sentier|reserve|marais|vallee|dune|vignobles?|domaine|ile|grotte|source|arboretum)\b/.test(t)) return "nature";
    if (/\b(place|fontaine|statue|monument|memorial|porte|arc|pont|obelisque|dolmen|menhir|moulin|abreuvoir|lavoir|halle|theatre)\b/.test(t)) return "monument";
    return "village";
  }

  var cache = {};
  function draw(ev) {
    var id = String((ev && (ev.id || ev.title)) || "x"), h = hash(id), theme = themeOf(ev);
    var pal = PAL[h % 4], flip = (h >> 3) & 1, seed = (h >> 5) % 7;   // 4 ambiances × 2 sens × 7 petites variations
    var key = theme + "|" + pal.n + "|" + flip + "|" + seed;
    if (cache[key]) return cache[key];
    var r = rng(seed * 7919 + 17), body = T[theme](pal, r);
    var bg = (theme === "bar" || theme === "concert" || theme === "spectacle" || theme === "sport") ? "" : sky(pal, rng(seed * 104729 + 3));
    if (theme === "sport") bg = "";
    var svg = '<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><g' + (flip ? ' transform="translate(200,0) scale(-1,1)"' : "") + ">" + bg + body + "</g></svg>";
    return (cache[key] = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace(/'/g, '"')));
  }
  window.WzDessin = draw;
  window.WzDessinTheme = themeOf;
})();
