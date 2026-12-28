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
console.log("cartes-blanches : OK");
