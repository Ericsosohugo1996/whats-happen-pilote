// Une photo de Wikimedia en taille d'origine est demandée en taille réduite (l'original est refusé) ; les autres adresses ne bougent pas
const assert = require("assert"), fs = require("fs"), s = fs.readFileSync(__dirname + "/../data-loader.js", "utf8");
const reduite = new Function(s.slice(s.indexOf("function reduite(u)"), s.indexOf("window.__wzPhotoReduite")) + "return reduite;")();
const C = "https://upload.wikimedia.org/wikipedia/commons/", T = "https://thumb.wikimedia.org/wikipedia/commons/thumb/";
assert.strictEqual(reduite(C + "6/6c/Museehebre_rochefort.png"), T + "6/6c/Museehebre_rochefort.png/500px-Museehebre_rochefort.png");
assert.strictEqual(reduite(C + "b/b4/Ch%C3%A2teau_Bor%C3%A9ly.JPG?utm_source=x"), T + "b/b4/Ch%C3%A2teau_Bor%C3%A9ly.JPG/500px-Ch%C3%A2teau_Bor%C3%A9ly.JPG");
for (const u of ["", T + "6/6c/a.png/960px-a.png", C + "thumb/6/6c/a.png/960px-a.png", C + "6/6c/plan.svg", "https://exemple.fr/a.jpg", "photo-paris-bar.jpg"]) assert.strictEqual(reduite(u), "", u);
assert(/if \(r\) c\.push\(prox\(r, w\), r\);\s+c\.push\(prox\(u, w\), u,/.test(s), "la taille réduite passe avant l'original, qui reste en secours");
console.log("photo-taille-reduite : tout est bon");
