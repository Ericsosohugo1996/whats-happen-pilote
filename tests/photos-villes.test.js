// Photos libres des villes, des communes et des salles : chaque photo a son auteur, sa licence libre et sa page
const assert = require("assert"), fs = require("fs"), path = require("path");
const lire = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const LIBRE = /^(CC0|CC BY(-SA)? \d|Public domain|Attribution)/, SANS_AUTEUR = /^(CC0|Public domain)/;
const IMAGE = /^https:\/\/(upload|thumb)\.wikimedia\.org\/wikipedia\/commons\//, PAGE = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/;
const t = (n, f) => { try { f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
const villes = lire("photos-villes.json"), app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
t("une photo libre et créditée par ville", () => Object.entries(villes).forEach(([k, v]) => { assert.ok(v.n && IMAGE.test(v.u) && PAGE.test(v.p) && LIBRE.test(v.l), k); assert.ok(v.a || SANS_AUTEUR.test(v.l), k + " : auteur manquant"); }));
t("chaque clé est une ville de l'appli", () => Object.keys(villes).forEach((k) => assert.ok(new RegExp("^\\s*" + k + ":\\s*\\{\\s*name:", "m").test(app), k)));
t("salles : position, rayon court, auteur et licence", () => Object.entries(lire("photos-lieux-plus.json").salles).forEach(([k, l]) => l.forEach((s) => {
  assert.ok(isFinite(s.lat) && isFinite(s.lng) && /^https:/.test(s.u) && s.c, k + " " + s.m); assert.ok((s.r || 60) <= 500, k + " " + s.m + " : rayon " + s.r);
  if ((s.r || 60) > 120) assert.ok(/ /.test(s.m || ""), k + " " + s.m + " : nom trop court pour un grand rayon");
})));
