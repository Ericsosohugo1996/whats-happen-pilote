// Tests automatiques de l'étape des photos de bars-sympa.js (robot « Bars à ne pas manquer »).
// Travaille sur une COPIE des vrais fichiers de data/bars-plus/ (fichiers « _ » compris), sans réseau.
// Lancer :  node tests/bars-sympa.test.js
"use strict";
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { ajouterPhotos } = require("../bars-sympa.js");

const SRC = path.join(__dirname, "..", "data", "bars-plus");

function copie() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bars-plus-"));
  for (const f of fs.readdirSync(SRC)) fs.copyFileSync(path.join(SRC, f), path.join(dir, f));
  return dir;
}
const lire = (dir, f) => fs.readFileSync(path.join(dir, f), "utf8");
// un vrai bar avec un identifiant Wikidata mais sans photo, pris dans les vrais fichiers
function unBarSansPhoto(dir) {
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json") && !x.startsWith("_"))) {
    const rows = JSON.parse(lire(dir, f));
    const b = Array.isArray(rows) && rows.find((r) => r.wikidata && !r.photo);
    if (b) return { fichier: f, wikidata: b.wikidata };
  }
  throw new Error("aucun bar sans photo dans les données");
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("vrais fichiers (avec _dt-bars-cache.json et _photos-cache.json) : l'étape des photos ne plante pas et ajoute la photo", () => {
  const dir = copie();
  assert.ok(fs.existsSync(path.join(dir, "_dt-bars-cache.json")) && fs.existsSync(path.join(dir, "_photos-cache.json")), "les deux fichiers de cache doivent être dans la copie");
  const b = unBarSansPhoto(dir);
  const photo = "https://commons.wikimedia.org/wiki/Special:FilePath/Test.jpg";
  ajouterPhotos(dir, { [b.wikidata]: photo });
  const bar = JSON.parse(lire(dir, b.fichier)).find((r) => r.wikidata === b.wikidata);
  assert.strictEqual(bar.photo, photo);
});

test("les fichiers dont le nom commence par « _ » ne sont ni lus comme des listes ni modifiés", () => {
  const dir = copie();
  const avant = {};
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith("_"))) avant[f] = lire(dir, f);
  // on donne une photo pour tous les identifiants Wikidata présents, y compris dans les fichiers « _ »
  const imgs = {};
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    JSON.stringify(JSON.parse(lire(dir, f)), (k, v) => { if (k === "wikidata" && typeof v === "string") imgs[v] = "https://exemple/" + v; return v; });
  }
  ajouterPhotos(dir, imgs);
  for (const f in avant) assert.strictEqual(lire(dir, f), avant[f], f + " a été modifié");
});

test("par sécurité : un fichier JSON qui n'est pas un tableau (sans « _ ») est ignoré, sans plantage ni modification", () => {
  const dir = copie();
  const contenu = JSON.stringify({ v: 1, note: "pas une liste" });
  fs.writeFileSync(path.join(dir, "zz-objet.json"), contenu);
  ajouterPhotos(dir, {});
  assert.strictEqual(lire(dir, "zz-objet.json"), contenu);
});

let ko = 0;
for (const t of tests) {
  try { t.fn(); console.log("OK      " + t.name); }
  catch (e) { ko++; console.log("ÉCHEC   " + t.name + "\n        " + String(e.message).split("\n").join("\n        ")); }
}
console.log("\n" + (tests.length - ko) + "/" + tests.length + " tests réussis");
process.exitCode = ko ? 1 : 0;
