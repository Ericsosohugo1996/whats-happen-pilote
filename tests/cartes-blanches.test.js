// node tests/cartes-blanches.test.js : l'attente des photos et l'ouverture par l'icône restent bleu nuit, et « Voir plus » compte les sorties
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const lire = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

// 1) fond d'attente d'une photo : aucune couleur claire
const attente = /img\.wz-ld\{background:linear-gradient\(([^)]*)\)/.exec(lire("data-loader.js"));
assert(attente, "fond d'attente introuvable");
(attente[1].match(/#[0-9a-f]{6}/gi) || []).forEach(c => assert(parseInt(c.slice(1, 3), 16) < 80, "fond d'attente trop clair : " + c));

// 2) chaque image de démarrage existe, à la taille annoncée
const liens = lire("index.html").match(/<link rel="apple-touch-startup-image"[^>]*>/g) || [];
assert(liens.length >= 10, "images de démarrage absentes");
liens.forEach(l => {
  const [, w, h, d] = /device-width:(\d+)px.*device-height:(\d+)px.*pixel-ratio:(\d)/.exec(l), b = fs.readFileSync(path.join(__dirname, "..", /href="([^"]+)"/.exec(l)[1]));
  assert.deepStrictEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [w * d, h * d], l);
});

// 3) deeplink.js, demandé tard, retenait l'écran d'ouverture : il fait partie du dernier lot, et n'est plus ajouté à la main
assert(/"deeplink\.js"/.test(lire("lots.js")), "deeplink.js absent de lots.js");

// 4) « Voir plus » : les lieux ouverts toute l'année ne sont plus comptés comme des sorties
assert(!/événements de plus · /.test(lire("home-polish.js")), "l'ancien compte est revenu");
// 5) les petites vignettes de l'accueil attendent leur photo sur le même bleu nuit
assert(/\.nv-mp\{[^}]*background:#1A1E45\}/.test(lire("nouveau/nouveau.css")), "vignettes de la rangée");
assert(/\.wz-cp-ph \{ background-color: #1A1E45; \}/.test(lire("home-v2.css")), "vignettes des souvenirs");
// 6) l'écran d'ouverture commence par une image de plus de 32 x 32 points : sans elle, Safari reste blanc jusqu'au bonhomme
const debut = lire("index.html").split('id="splash-screen"')[1].split("<svg")[0], image = /<img[^>]*src="data:image\/png;base64,([^"]+)"/.exec(debut);
assert(image, "image de départ absente"); const png = Buffer.from(image[1], "base64");
assert(png.readUInt32BE(16) * png.readUInt32BE(20) > 32 * 32, "image de départ trop petite");
// 7) iPhone : pas de content-visibility sur les cartes (Safari les montrait vides au défilement rapide)
{ const boost = (apple) => { let css = ""; const w = { CSS: { supports: () => apple }, document: { createElement: () => ({}), head: { appendChild: (s) => { css += s.textContent; } } } };
    const src = lire("perf-boost.js"); require("vm").runInNewContext(src.slice(src.indexOf("  var apple = false"), src.lastIndexOf("})();")), w); return css; };
  assert.strictEqual(boost(true), ""); assert(/content-visibility:auto/.test(boost(false))); }
// 8) changement de ville : ni nombre ni carte provisoire tant que les sorties ne sont pas arrivées
assert(/__wzEnRoute = function/.test(lire("data-loader.js")) && /!window\.__wzPremieres && !enRoute\(\) \? chipN/.test(lire("nouveau/nouveau.js")), "nombres provisoires");
console.log("cartes-blanches : OK");
