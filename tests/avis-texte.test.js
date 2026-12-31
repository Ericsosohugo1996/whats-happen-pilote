"use strict";
const { test } = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const { garder } = require("../avis-texte.js");
const debut = "Voyagez dans le temps et perdez-vous dans les dédales du célèbre cimetière.";
test("l'avertissement est gardé à part, le texte de l'organisateur jamais", () => {
  const l = [{ id: "a", texte: "paris/01", description: "Parc fermé le 1er janvier.\n\nDates à vérifier.\n\n" + debut }, { id: "b", texte: "paris/01", description: debut, avis: "ancien" }, { id: "c", description: "Complet\n\n" + debut }];
  assert.strictEqual(garder(l, l.map((e) => ({ id: e.id, description: debut }))), 1);
  assert.deepStrictEqual(l.map((e) => e.avis), ["Parc fermé le 1er janvier.\n\nDates à vérifier.", undefined, undefined]);
});
test("la fiche remet l'avertissement devant le texte entier", () => assert.match(fs.readFileSync(path.join(__dirname, "..", "fiche-texte.js"), "utf8"), /ev\.avis \? ev\.avis \+ "\\n\\n" : ""\) \+ COMPLETS\[ev\.id\]/));
