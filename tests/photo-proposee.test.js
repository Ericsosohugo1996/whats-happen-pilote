// Photo jointe à une fiche proposée (31/12/2026) : elle partait dans un dossier que le stockage refuse, et se perdait sans un mot.
// Elle reste maintenant dans la fiche en attente et n'est rangée avec les photos publiques qu'à la validation. Lancer : node tests/photo-proposee.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), app = lire("app.js"), PHOTO = "data:image/jpeg;base64,/9j/4AAQ";
const w = { document: { readyState: "complete", getElementById: () => null, querySelector: () => null } }; w.window = w; vm.runInNewContext(lire("publier-evenement.js"), w);

// plus aucun envoi vers le dossier refusé, et l'adresse publique n'est jamais posée avant la validation
["app.js", "bars-publish.js", "bars-inscription.js"].forEach((f) => { const s = lire(f); assert.ok(!/"communityEvents\/"/.test(s), f + " : dossier refusé"); assert.ok(/photoAttente/.test(s) && /photo: null,/.test(s), f); });
// seule une vraie image JPEG, assez petite pour la base, est acceptée
const sure = w.__wzPhotoFiche.sure; assert.strictEqual(sure(PHOTO), PHOTO);
['data:image/svg+xml,<svg onload="x">', PHOTO + '"><script>', "https://x/y.jpg", "", null, PHOTO + "A".repeat(700000)].forEach((t) => assert.strictEqual(sure(t), ""));

const i = app.indexOf("  function validerFiche(id){"), code = app.slice(i, app.indexOf("\n  }\n", i) + 5);
async function valider(fiche, ranger) {
  const ecrits = [], EFFACE = "EFFACE", db = { collection: (c) => ({ doc: (id) => ({ c, id, get: () => Promise.resolve({ data: () => fiche }) }) }), batch: () => { const l = []; return { set: (r, d) => l.push([r.c, d]), update: (r, d) => l.push([r.c, d]), commit: () => { ecrits.push(...l); return Promise.resolve(); } }; } };
  const f = new Function("db", "firebase", "window", code + "; return validerFiche;")(db, { firestore: { FieldValue: { delete: () => EFFACE } } }, { __wzPhotoFiche: { sure, ranger } });
  let erreur = null; await f("x").catch((e) => { erreur = e; }); return { ecrits, erreur };
}
(async () => {
  let r = await valider({ photoAttente: PHOTO, authorEmail: "a@exemple.fr" }, () => Promise.resolve("https://stockage/x.jpg"));
  assert.deepStrictEqual(r.ecrits, [["communityContacts", { authorEmail: "a@exemple.fr" }], ["communityEvents", { status: "approved", photo: "https://stockage/x.jpg", photoAttente: "EFFACE", authorEmail: "EFFACE" }]]);
  r = await valider({ photoAttente: PHOTO }, () => Promise.reject(new Error("refus"))); assert.ok(r.erreur && !r.ecrits.length, "photo non rangée : rien n'est publié, on peut recommencer");
  r = await valider({ title: "sans photo" }, () => { throw new Error("jamais appelé"); }); assert.deepStrictEqual(r.ecrits, [["communityEvents", { status: "approved" }]]);
  r = await valider({ photo: "https://ancienne/x.jpg" }, () => { throw new Error("jamais appelé"); }); assert.deepStrictEqual(r.ecrits, [["communityEvents", { status: "approved" }]], "une ancienne fiche garde sa photo");
  r = await valider({ photoAttente: "data:text/html,x" }, () => { throw new Error("jamais appelé"); }); assert.deepStrictEqual(r.ecrits, [["communityEvents", { status: "approved", photoAttente: "EFFACE" }]], "une fausse image est effacée");
  assert.strictEqual((app.match(/update\(refus\(/g) || []).length, 2, "au refus, la photo en attente est effacée"); assert.ok(!/update\(\{ status: "rejected" \}\)/.test(app));
  // validation en panne après le rangement : la photo est effacée, l'erreur remonte ; photo jamais passée par un service extérieur
  const suite = async (panne, photo) => {
    const faits = [], code = /  function validerFiche\(id\)\{[\s\S]*?\n  \}/.exec(app)[0];
    const db = { collection: () => ({ doc: () => ({ get: async () => ({ data: () => (photo ? { photoAttente: "x" } : {}) }) }) }), batch: () => ({ set() {}, update() {}, commit: async () => { if (panne) throw new Error("panne"); faits.push("validée"); } }) };
    const P = { sure: (t) => t || "", ranger: async () => { faits.push("rangée"); return "https://photo"; }, effacer: async () => { faits.push("effacée"); } };
    await new Function("db", "firebase", "window", code + "; return validerFiche;")(db, { firestore: { FieldValue: { delete: () => 0 } } }, { __wzPhotoFiche: P })("a").catch((e) => faits.push(e.message));
    return faits.join();
  };
  assert.strictEqual(await suite(true, true), "rangée,effacée,panne"); assert.strictEqual(await suite(false, true), "rangée,validée"); assert.strictEqual(await suite(true, false), "panne");
  const surprise = require("fs").readFileSync(require("path").join(__dirname, "..", "nouveau", "surprise.js"), "utf8");
  const filtre = /!(\/wsrv[^/]*\/i)\.test\(u\)/.exec(surprise)[1];
  assert.ok(new Function("return " + filtre)().test("https://firebasestorage.googleapis.com/v0/b/x/o/y")); assert.ok(!new Function("return " + filtre)().test("https://exemple.fr/a.jpg"));
  console.log("photo proposée : bon");
})().catch((e) => { console.error(e); process.exit(1); });
