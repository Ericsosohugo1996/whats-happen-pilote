// Lien vers une ville, ou visiteur qui revient dans la sienne : le haut de l'accueil tout de suite. Le bonhomme accueille la première visite.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), html = lire("index.html");
const m = html.match(/<script>window\.__wzDirect=([\s\S]*?)<\/script>/); assert.ok(m);
const direct = (search, garde, hash) => vm.runInNewContext(m[1], { location: { search, hash: hash || "" }, JSON, localStorage: { getItem: (k) => { if (garde === null) throw new Error("refusé"); return (garde || {})[k] || null; } } });
const ancien = { wz_ouverture_vue: "1", wz_last_open_v1: '{"city":"rodez"}' };
assert.strictEqual(direct(""), false, "première visite : le bonhomme");
assert.strictEqual(direct("", null), false, "mémoire refusée : le bonhomme");
assert.strictEqual(direct("", ancien), true, "il revient dans sa ville");
assert.strictEqual(direct("", { wz_ouverture_vue: "1" }), false, "pas encore de ville : le bonhomme");
assert.strictEqual(direct("?ville=lyon&page=accueil"), true, "lien vers une ville");
assert.strictEqual(direct("?ev=oa-1&v=lyon", ancien), false, "lien vers une sortie : la fiche, comme avant");
assert.strictEqual(direct("?intro=1", ancien), false, "revoir l'ouverture");
// même slogan que l'accueil, et les images du bonhomme ne partent que s'il joue
const N = lire("nouveau/nouveau.js"); for (const t of ["Si j’avais su,<br><span>j’y serais allé.</span>", "Toutes les sorties près de chez toi.", "Chargement des sorties…"]) assert.ok(html.includes(t) && N.includes(t), t);
assert.ok(html.includes("<script>if(!window.__wzDirect)(function(){var n=new Date()"));
assert.ok(!/<button|<input|<a /.test(html.slice(html.indexOf('<div id="wz-debut"'), html.indexOf("<script>if(window.__wzDirect)"))), "aucun faux bouton");
const O = lire("nouveau/ouverture-3d.js"); assert.ok(O.includes("if (debut) { done = true; return; }") && O.includes("veil = debut ||"));
console.log("ouverture directe : OK");
