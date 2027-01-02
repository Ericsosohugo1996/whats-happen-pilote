// Outre-mer : « Aujourd'hui » est le jour du territoire, pas celui de Paris ; en métropole et ailleurs, rien ne change. Lancer : node tests/heure-outre-mer.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), { execFileSync } = require("child_process");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8"), i = src.indexOf("var __parisFmt = null"), j = src.indexOf("window.__wzParisIso = parisIsoDate;", i);
assert.ok(i > 0 && j > i, "repère introuvable dans app.js");
if (process.argv[2]) {   // dans le fuseau demandé (variable TZ)
  const t = Date.parse(process.argv[2]); class D extends Date { constructor(...x) { if (x.length) super(...x); else super(t); } static now() { return t; } }
  const w = { window: {}, Date: D, Intl }; vm.createContext(w); vm.runInContext(src.slice(i, j) + "\nthis.r = [window.__wzFuseau, parisIsoDate(0), parisIsoDate(1)].join(' ');", w); console.log(w.r);
} else {
  const dans = (TZ, t) => execFileSync(process.execPath, [__filename, t], { env: { ...process.env, TZ }, encoding: "utf8" }).trim().split(" ").slice(1).join(" ");
  // mardi 5 janvier, 20 h 30 en Martinique = mercredi 6, 1 h 30 à Paris
  for (const z of ["America/Martinique", "America/Guadeloupe", "America/Puerto_Rico", "America/Cayenne"]) assert.strictEqual(dans(z, "2027-01-06T00:30:00Z"), "2027-01-05 2027-01-06", z);
  assert.strictEqual(dans("Indian/Reunion", "2027-01-05T21:30:00Z"), "2027-01-06 2027-01-07", "1 h 30 à La Réunion, encore la veille à Paris");
  for (const z of ["Europe/Paris", "UTC", "America/New_York", "Asia/Tokyo"]) assert.strictEqual(dans(z, "2027-01-06T00:30:00Z"), "2027-01-06 2027-01-07", z + " : date de Paris, comme avant");
  for (const f of ["nouveau/selection.js", "nouveau/fiche.js", "nouveau/recherche.js"]) assert.ok(!/[^|] "Europe\/Paris"/.test(fs.readFileSync(path.join(__dirname, "..", f), "utf8")), f + " : même fuseau que la date");
  console.log("Heure de l'outre-mer : tests réussis");
}
