// Photos de Wikipédia : auteur et licence écrits ; sans droit vérifié, la photo n'est plus montrée.
const assert = require("assert"), fs = require("fs"), path = require("path");
const { completer, credit, fichier } = require("../credits-wikimedia.js");
const t = (n, f) => { f(); console.log("ok -", n); };
const U = (f, w) => "https://thumb.wikimedia.org/wikipedia/" + (w || "commons") + "/thumb/a/ab/" + f + "/960px-" + f + "?utm_source=x";
const C = { "Théâtre A.jpg": { a: "Jeanne", l: "CC BY-SA 4.0" }, "Sans.jpg": { a: "", l: "CC BY 3.0" }, "Zero.jpg": { a: "", l: "CC0" }, "Nc.jpg": { a: "Jean", l: "CC BY-NC 2.0" }, "Parti.jpg": { ko: 1 } };
const voir = (o) => { const e = Object.assign({ photoCredit: "Photo du lieu · Wikipédia", photoVenue: true }, o); completer([e], C); return e; };
t("nom du fichier lu dans l'adresse", () => { assert.strictEqual(fichier(U("Th%C3%A9%C3%A2tre_A.jpg")), "Théâtre A.jpg"); assert.strictEqual(fichier(U("X.jpg", "fr")), ""); });
t("auteur et licence écrits", () => assert.strictEqual(voir({ photo: U("Th%C3%A9%C3%A2tre_A.jpg") }).photoCredit, "Photo du lieu : Jeanne, CC BY-SA 4.0 · Wikimedia Commons"));
t("photo d'artiste : dite « de l'artiste »", () => assert.match(voir({ photo: U("Th%C3%A9%C3%A2tre_A.jpg"), photoVenue: undefined, photoArtist: true }).photoCredit, /^Photo de l'artiste : Jeanne/));
for (const f of ["Sans.jpg", "Nc.jpg", "Parti.jpg", "Jamais_vue.jpg"]) t("retirée : " + f, () => { const e = voir({ photo: U(f) }); assert.ok(!("photo" in e) && !e.photoVenue && !e.photoCredit); });
t("fichier gardé par Wikipédia seulement : retiré", () => assert.ok(!voir({ photo: U("Zero.jpg", "fr") }).photo));
t("CC0 sans auteur : gardée", () => assert.strictEqual(voir({ photo: U("Zero.jpg") }).photoCredit, "Photo du lieu : CC0 · Wikimedia Commons"));
t("crédit déjà complet, autre source, illustration : intacts", () => {
  for (const e of [{ photo: U("Parti.jpg"), photoCredit: "Photo : Paul, CC BY 2.0" }, { photo: "https://x.fr/a.jpg", photoCredit: "Image : x.fr" }, { photo: U("Parti.jpg"), photoCredit: "Illustration", photoGeneric: true }]) {
    const c = JSON.stringify(e); completer([e], C); assert.strictEqual(JSON.stringify(e), c);
  }
});
t("auteur supposé par Commons : son nom seulement", () => assert.strictEqual(credit({ a: "No machine-readable author provided. Zoe~commonswiki assumed (based o", l: "CC BY-SA 3.0" }), "Zoe, CC BY-SA 3.0"));
t("sans fichier de crédits : rien ne change", () => { const e = { photo: U("Parti.jpg") }; completer([e], {}); assert.ok(e.photo); });
t("photos-credits.json : aucun crédit sans licence libre", () => {
  const J = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "photos-credits.json"), "utf8"));
  assert.ok(Object.keys(J).length > 1000);
  for (const c of Object.values(J)) assert.ok(!/<|\bNC\b|\bND\b/.test(credit(c)), credit(c));
});
t("photos relues et refusées : motif écrit, et split-data.js les écarte", () => {
  const R = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "photos-refusees-salles.json"), "utf8")), S = fs.readFileSync(path.join(__dirname, "..", "split-data.js"), "utf8");
  for (const m of [...Object.values(R.salles), ...Object.values(R.artistes)]) assert.ok(m.length > 5);
  assert.ok(R.salles["alencon|alencon"] && R.artistes.opera && /refusees\.salles\[k\]/.test(S) && /refusees\.artistes\[k\]/.test(S));
});
