// « Surprends-moi » et « Une idée ? » touchés dès le premier écran : leurs fichiers partent au toucher, sans attendre la première photo (janvier 2027)
const assert = require("assert"), fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const source = lire("nouveau/premier-ecran.js"), ligne = source.split("\n").find((l) => l.includes("window.__wzTouche="));
const regle = new RegExp(/if\(\/([^/]+)\/\.test\(q\)\)/.exec(ligne)[1]);
["[data-nv=surprise]", "#wz-sur-top", "#nav-idea"].forEach((q) => assert(regle.test(q), q));
["#nv-q", "#nav-carnet-btn", "#wz-nav .wz-cam", "[data-nv=city]"].forEach((q) => assert(!regle.test(q), q));
["nouveau/surprise", "idea"].forEach((f) => { assert(ligne.includes(`"${f}"`)); assert(fs.existsSync(path.join(__dirname, "..", "min", f + ".js"))); });
assert(lire("index.html").includes("surprise|idea|sur-top"), "lancer node premier-ecran.js");
assert(/__wzApresPhoto&&!window\.__wzTouche&&/.test(lire("home-v2.js")));
console.log("surprise touchée tôt : bon");
