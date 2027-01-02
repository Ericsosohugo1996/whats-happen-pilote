// lien vers une sortie (?ev=…&v=…) : la fiche d'abord, ni l'accueil ni les fichiers des autres écrans ne passent avant elle (janvier 2027)
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const balise = /<script id="wz-ville">([\s\S]*?)<\/script>\n/.exec(lire("index.html"))[1].replace("<\\/script>", "FIN");
const ouvrir = (search) => { const w = { fetch: 1 }, demandes = []; vm.runInNewContext(balise, { window: w, fetch: (u) => { demandes.push(u); return Promise.resolve({ ok: false }); }, URLSearchParams, location: { search, hash: "" }, localStorage: { getItem: () => null }, document: { write() {} } }); return [w.__wzLienAttendu, demandes.join()]; };
assert.deepStrictEqual(ouvrir("?ev=dt-1&v=limoges&d=2027-01-30"), [true, "/data/index.json"]);
["?ville=limoges", "", "?ev=dt-1"].forEach((q) => assert.deepStrictEqual(ouvrir(q), [undefined, ""], q));
// l'accueil n'est pas dessiné avant la fiche, mais il l'est toujours : fiche ouverte, ville inconnue, sortie qui tarde, scripts absents
const lien = lire("share-event.js");
assert(/function renderDiscover\(\)\{\n  if \(window\.__wzLienAttendu\) return;/.test(lire("app.js")));
assert(/if \(!ouverte\) setTimeout\(derriere, 0\);/.test(lien) && /classList\.contains\("wz-boot"\) \|\| \+\+n > 30\) setTimeout\(derriere, 600\)/.test(lien) && /addEventListener\("pointerdown", function \(\) \{ setTimeout\(derriere/.test(lien));   // une fois le voile parti, pas avant
assert(/if \(!done\) \{ window\.__wzLienAttendu = false; try \{ renderDiscover\(\);/.test(lien) && /!CITIES\[vKey\] \? 0 : Math\.max\(0, 11000/.test(lien));
// les autres fichiers partent une fois la fiche affichée, au premier toucher, ou après 12 s
const pt = lire("plus-tard.js"); assert(/if \(fiche\) \{\n    document\.addEventListener\("pointerdown", charger/.test(pt) && /\+\+tours > 60\) return charger\(\)/.test(pt));
console.log("fiche par un lien : bon");
