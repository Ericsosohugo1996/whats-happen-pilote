// Connexion : une case vide se voit, et le message dit quoi faire. Lancer : node tests/connexion-claire.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), vm = require("vm"), lire = (f) => fs.readFileSync(__dirname + "/../" + f, "utf8"), app = lire("app.js");
const a = app.indexOf("function showAccountError("), b = app.indexOf("function closeAccountModalAndResume(", a), el = { style: {} }, vu = [];
const w = { document: { getElementById: (id) => id === "account-error" ? el : { focus: () => vu.push(id) } } }; vm.createContext(w); vm.runInContext(app.slice(a, b), w);
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok -", nom); };
test("plus de points d'exemple qui ressemblent à un mot de passe", () => { const c = /<input[^>]*id="account-password"[^>]*>/.exec(lire("index.html"))[0]; assert(!/•|\*{3}/.test(c)); assert(/autocomplete="current-password"/.test(c)); });
test("case vide : la bonne case est nommée et reçoit le curseur", () => {
  assert(w.champManquant("x@example.com", "") && /« Mot de passe » : elle est vide/.test(el.textContent)); assert(w.champManquant("x@example.com", "", true) && /Choisis un mot de passe/.test(el.textContent)); assert(w.champManquant("", "") && /« Email »/.test(el.textContent));
  assert.deepStrictEqual(vu, ["account-password", "account-password", "account-email"]); assert.strictEqual(w.champManquant("x@example.com", "abcdef"), false);
});
test("une erreur est rouge, même juste après « Email envoyé »", () => { w.showAccountError("✓", true); assert.strictEqual(el.style.color, "#2e7d32"); w.showAccountError("non"); assert.strictEqual(el.style.color, "#c0392b"); assert(/✓ Email envoyé !.*, true\);/.test(app)); });
test("compte créé avec Google : la sortie est indiquée", () => { for (const c of ["auth/invalid-credential", "auth/email-already-in-use"]) assert(/Continuer avec Google/.test(w.translateAuthError({ code: c }))); });
console.log(n + " tests réussis");
