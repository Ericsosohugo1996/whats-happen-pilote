// Les listes de photos d'une ville servent à photo-verifiee.js et à photo-du-lieu.js : chacune ne doit être demandée qu'une fois.
// Lancer : node tests/listes-photos.test.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

(async () => {
  const demandes = [];
  const ID = "x1", photo = { file: "File:Salle.jpg", u: "https://upload.wikimedia.org/salle.jpg", titre: "Salle Test", lat: 48.85, lng: 2.35, auteur: "A", licence: "CC BY 4.0" };
  const REPONSES = {
    "/data/photos-verifiees/paris.json": { items: { [ID]: photo } },
    "/photos-controlees/paris.json": { valide: { [ID]: photo.file } },
    "/data/events/paris.soon.json": [{ id: "e1", city: "paris", title: "Concert", place: "Salle Test, Paris", date: "2026-12-25", lat: 48.85, lng: 2.35, category: "Musique" }],
  };
  const w = {
    location: { href: "https://whazup.fr/", origin: "https://whazup.fr" }, URL, console, Promise, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, addEventListener() {},
    document: { readyState: "loading", addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {} }), head: { appendChild() {} }, documentElement: {} },
    fetch: (u) => { demandes.push(u); const d = REPONSES[u]; return Promise.resolve({ ok: !!d, json: () => Promise.resolve(d ? JSON.parse(JSON.stringify(d)) : null) }); },
  };
  w.window = w; vm.createContext(w);
  ["photo-regles.js", "photo-verifiee.js", "photo-du-lieu.js"].forEach((f) => vm.runInContext(lire(f), w, { filename: f }));

  const liste = await (await w.fetch("/data/events/paris.soon.json")).json();
  for (const u of ["/data/photos-verifiees/paris.json", "/photos-controlees/paris.json"])
    assert.strictEqual(demandes.filter((x) => x === u).length, 1, u + " demandée " + demandes.filter((x) => x === u).length + " fois");
  assert.strictEqual(liste[0].photo, photo.u, "la photo contrôlée du lieu est toujours posée sur la sortie");
  console.log("ok : listes de photos demandées une seule fois, photo du lieu posée");
})().catch((e) => { console.error(e.message); process.exit(1); });
