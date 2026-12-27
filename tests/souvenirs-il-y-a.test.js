// « Il y a un an » dans « Mon carnet » (souvenirs.js), et l'accord demandé avant d'envoyer des souvenirs au service qui écrit le récit
// Lancer :  node tests/souvenirs-il-y-a.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "souvenirs.js"), "utf8");
const a = src.indexOf("  function ilYA("), b = src.indexOf("  // « Surprends-moi » depuis le carnet");
assert.ok(a > 0 && b > a, "ilYA introuvable dans souvenirs.js");
const ctx = {}; vm.createContext(ctx); vm.runInContext(src.slice(a, b) + "\nthis.f = ilYA;", ctx);
const le = (y, m, j, h) => new Date(y, m - 1, j, h === undefined ? 15 : h).getTime(), s = (id, t, photoUrl) => ({ id, createdAt: t, photoUrl });
const f = (l, t) => { const r = ctx.f(l, t); return r ? r.texte + " " + r.s.id : ""; }, auj = le(2026, 12, 27);
assert.strictEqual(f([], auj), "");
assert.strictEqual(f([s("recent", le(2026, 12, 20))], auj), "", "un souvenir récent n'est pas un anniversaire");
assert.strictEqual(f([s("a", le(2025, 12, 29, 1))], auj), "Il y a un an a");
assert.strictEqual(f([s("a", le(2025, 12, 31))], auj), "", "au-delà de 3 jours, ce n'est plus « il y a un an »");
assert.strictEqual(f([s("a", le(2025, 12, 27)), s("b", le(2025, 12, 26), "p")], auj), "Il y a un an b", "avec photo de préférence");
assert.strictEqual(f([s("vieux", le(2023, 12, 27)), s("mois", le(2026, 11, 27))], auj), "Il y a 3 ans vieux");
assert.strictEqual(f([s("six", le(2026, 6, 27)), s("mois", le(2026, 11, 27))], auj), "Il y a six mois six");
assert.strictEqual(f([s("fevrier", le(2026, 2, 28))], le(2026, 3, 31)), "Il y a un mois fevrier", "31 mars : le dernier jour de février, pas le 3 mars");
const envoi = src.indexOf("workers.dev/enrich"), accord = src.indexOf('localStorage.getItem("wz-recit") === "oui"');
assert.ok(accord > 0 && accord < envoi && /if \(!accord && !aiBtn\.dataset\.oui\)[\s\S]*?return;/.test(src.slice(accord, envoi)), "rien ne part vers le service du récit sans un oui");
assert.ok(/Raconte-moi mon voyage/.test(fs.readFileSync(path.join(__dirname, "..", "confidentialite.html"), "utf8")), "la page Confidentialité le dit");
console.log("« Il y a un an » et accord avant le récit : tests réussis");
