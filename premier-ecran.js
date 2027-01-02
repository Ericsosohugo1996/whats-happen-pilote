// premier-ecran.js — écrit dans index.html le bonhomme et un premier écran déjà dessiné (janvier 2027).
// Avant, un téléphone lent attendait tous les scripts avant de voir l'accueil. Maintenant il voit tout de suite l'en-tête, la recherche, les boutons et les
// deux premières sorties de sa ville ; le vrai accueil prend la place dès qu'il est prêt, et un bouton touché entre-temps s'enfonce puis s'ouvre.
//  - premier-ecran.json : le gabarit (html, règles css utiles, noms des villes), lu sur le vrai accueil par « node premier-ecran.js lire <adresse> » (playwright) ;
//    à refaire quand l'en-tête, le haut de l'accueil ou la barre du bas changent d'aspect ;
//  - nouveau/premier-ecran.js : remplit le gabarit avec data/premieres/<ville>.json et garde les touchers ;
//  - « node premier-ecran.js » : réécrit index.html entre les deux repères. À relancer après un changement de ces fichiers ou de nouveau/ouverture-3d.js (vérifié par tests/premier-ecran.test.js).
// Pour tout annuler : voir la note à côté du repère dans index.html.
"use strict";
const fs = require("fs"), path = require("path"), R = __dirname, lire = (f, e) => fs.readFileSync(path.join(R, f), e === undefined ? "utf8" : e);
const DEBUT = "<!-- premier-ecran:debut -->", FIN = "<!-- premier-ecran:fin -->";
const sansNotes = (s) => s.split("\n").filter((l) => !/^\s*\/\//.test(l)).map((l) => l.replace(/;   \/\/ .*$/, ";")).join("\n").replace(/^\/\*.*\*\/\n/gm, "");

function gabarit(g) {
  const pin = /<span class="nv-l">(<svg.*?<\/svg>)/s.exec(g.html)[1], SK = '<i class="nv-aff nv-min nv-sk"></i>';
  let h = g.html.replace(/<div class="nv-mqr">.*?<\/div><\/div><div class="nv-row">/s, '<div class="nv-mqr">' + SK + SK + '</div></div><div class="nv-row">')
    .replace(/<span class="nv-count">.*?<\/span><\/div>/s, '<span class="nv-count">Les sorties à <u></u></span></div>').replace(/<span class="nv-city">.*?<\/span>/, '<span class="nv-city"></span>')
    .replace(/<em>\d*<\/em>(?=<\/button><button type="button" data-when="(?:wz-tonight|tomorrow|wz-weekend|cal)")/g, "<em>··</em>").replace(/aria-pressed="true"/g, 'aria-pressed="false"')
    .replace(/(<div class="nv-mqh"><b>)[^<]*/, "$1À ne pas manquer").replace(' aria-live="polite"', "");
  // à quel vrai bouton correspond chaque bouton du gabarit
  let [t, b] = h.split('<section id="nv-hero">'); const k = b.indexOf("</section>"); let n = b.slice(k); b = b.slice(0, k);
  t = t.replace(/data-nv="([\w-]+)"/g, (m, x) => m + " data-q='.nv-bar [data-nv=\"" + x + "\"]'");
  b = b.replace(/data-nv="([\w-]+)"/g, (m, x) => m + " data-q='#nv-hero [data-nv=\"" + x + "\"]'").replace(/data-when="([\w-]*)"/g, (m, x) => m + " data-q='#nv-hero [data-when=\"" + x + "\"]'").replace('id="nv-q"', 'id="nv-q" data-q="#nv-q"');
  n = n.replace('id="nav-idea"', 'id="nav-idea" data-q="#nav-idea"').replace('id="nav-carnet-btn"', 'id="nav-carnet-btn" data-q="#nav-carnet-btn"').replace('class="nav-item wz-cam"', 'class="nav-item wz-cam" data-q="#wz-nav .wz-cam"');
  return { pin, html: (t + '<section id="nv-hero">' + b + n).replace(/>\s+</g, "><").replace(/<x-html[^>]*>/, "<x-html>") };
}
// première visite, aucune ville choisie : l'écran « Que fais-tu aujourd'hui ? » (rien n'y dépend d'une ville ; seul le titre suit l'heure, nouveau/premier-ecran.js)
function gabaritRien(g) {
  return g.html.replace(/<div class="wz-l-row">.*?<\/div>/s, "").replace("<summary>", "<summary data-q='#wz-local summary'>").replace(/ data-wz-moment="\w*"/, "")
    .replace(/data-nv="([\w-]+)"/g, (m, x) => m + " data-q='.nv-bar [data-nv=\"" + x + "\"]'").replace(/data-city="(\w+)"/g, (m, x) => m + " data-q='#wz-pop-cities [data-city=\"" + x + "\"]'")
    .replace(/id="(wz-locate-top|wz-sur-top|city-search-input|wz-regions-btn|propose-city-btn|nav-idea|nav-carnet-btn)"/g, (m, x) => m + ' data-q="#' + x + '"').replace('class="nav-item wz-cam"', 'class="nav-item wz-cam" data-q="#wz-nav .wz-cam"')
    .replace(/>\s+</g, "><").replace(/<x-html[^>]*>/, "<x-html>");
}
function bloc() {
  const g = JSON.parse(lire("premier-ecran.json")), G = gabarit(g), img = {};
  for (const n of ["body", "eye", "pupil", "wink", "mouth"]) img[n] = "data:image/webp;base64," + lire("nouveau/bonhomme/" + n + ".webp", null).toString("base64");
  const css = ":host{all:initial}x-html,x-body{display:block}x-html{position:absolute;inset:0;overflow:hidden}x-body{min-height:100%}.nv-count u{text-decoration:none}.nv-seg em{min-width:2ch}.wz-att{transform:scale(.95)!important;opacity:.72!important;transition:transform .08s,opacity .08s;animation:wz-att .55s .25s ease-in-out infinite alternate!important}@keyframes wz-att{to{opacity:.38}}[data-q]{touch-action:manipulation;cursor:pointer}";
  // html:has(…) : pendant que le vrai accueil se prépare derrière, il est un instant plus large que le téléphone ; le premier écran grandissait avec lui
  return "<script>window.__m3dans=" + JSON.stringify(img) + ";\n" + sansNotes(lire("nouveau/ouverture-3d.js")) + "</script>\n" +
    "<style>#wz-prem{position:fixed;inset:0;z-index:150;overflow:hidden;background:#F6F7FB}#wz-prem[hidden]{display:none}html:has(>body>#wz-prem:not([hidden])),html:has(>body>#wz-prem:not([hidden]))>body{overflow-x:hidden!important}#splash-screen{pointer-events:none}</style>\n" +
    // l'écran sans ville passe devant, ses règles à la fin : la compression retrouve les mêmes règles juste après, et la page ne grossit presque pas
    '<div id="wz-prem" hidden></div><template id="wz-prem-r">' + gabaritRien(g.rien) + "<style>" + g.rien.css + css + "x-html x-body.wz-nocity.nv #view-discover#view-discover#view-discover .locate-bar{border:0!important}x-html{overflow-y:auto;overscroll-behavior:contain}" + '</style></template><template id="wz-prem-t"><style>' + g.css + css + "</style>" + G.html + "</template>\n" +
    "<script>(function(){var NOMS=" + JSON.stringify(g.noms) + ",PIN=" + JSON.stringify(G.pin) + ";\n" + sansNotes(lire("nouveau/premier-ecran.js")) + "})();</script>\n";
}
function ecrire(html) {
  const a = html.indexOf(DEBUT), b = html.indexOf(FIN); if (a < 0 || b < a) throw new Error("repères absents de index.html");
  return html.slice(0, a + DEBUT.length) + "\n" + bloc() + html.slice(b);
}
module.exports = { ecrire, bloc };
if (require.main === module) {
  if (process.argv[2] === "lire") require("./premier-ecran-lire.js")(process.argv[3]).then((g) => fs.writeFileSync(path.join(R, "premier-ecran.json"), JSON.stringify(g, null, 1) + "\n"));
  else { const f = path.join(R, "index.html"); fs.writeFileSync(f, ecrire(lire("index.html"))); console.log("premier écran : index.html à jour"); }
}
