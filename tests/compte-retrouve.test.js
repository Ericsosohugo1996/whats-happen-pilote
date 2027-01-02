// « Mon compte » pendant que Firebase retrouve la session (31/12/2026). Lancer :  node tests/compte-retrouve.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), a = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const h = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8"); assert(/id="account-cherche" class="hidden"/.test(h));
const d = a.indexOf("let compteAttente"), code = a.slice(d, a.indexOf('// ---- "Mon profil"', d)), depart = /try \{ if \(localStorage\.getItem\("wz_compte"\)\)[^\n]+/.exec(a)[0];
function telephone(memoire) {
  const E = {}, el = (i) => E[i] || (E[i] = (() => { const c = new Set(i === "account-cherche" || i === "account-logged-in" ? ["hidden"] : []); return { classList: { add: (x) => c.add(x), remove: (x) => c.delete(x), toggle: (x, o) => (o ? c.add(x) : c.delete(x)), contains: (x) => c.has(x) } }; })());
  const w = { document: { getElementById: (i) => (/moderation|validations/.test(i) ? null : el(i)) }, localStorage: { getItem: (k) => memoire[k] || null, setItem: (k, v) => { memoire[k] = v; }, removeItem: (k) => { delete memoire[k]; } }, renderProfileStats() {}, setTimeout: (f, ms) => { w.tard = [f, ms]; return 1; }, clearTimeout() { w.tard = null; } };
  vm.createContext(w); vm.runInContext(code, w); vm.runInContext(depart, w);
  w.vu = () => ["account-cherche", "account-logged-out", "account-logged-in"].filter((i) => !el(i).classList.contains("hidden")).map((i) => i.slice(8)).join(); return w;
}
const compte = { email: "a@b.fr", isAnonymous: false }, sans = { isAnonymous: true };
let m = {}, t = telephone(m); assert.strictEqual(t.vu(), "logged-out", "jamais connecté : le formulaire tout de suite");
t.renderAccountState(compte); assert.strictEqual(t.vu(), "logged-in"); assert.deepStrictEqual(m, { wz_compte: "1" }, "aucune donnée personnelle gardée");
t = telephone(m); assert.strictEqual(t.vu(), "cherche", "déjà connecté : pas de formulaire en attendant"); t.renderAccountState(compte); assert.strictEqual(t.vu(), "logged-in"); assert.strictEqual(t.tard, null);
t = telephone(m); assert.strictEqual(t.tard[1], 12000); t.tard[0](); assert.strictEqual(t.vu(), "logged-out", "réseau perdu : le formulaire revient");
t.renderAccountState(null); assert.strictEqual(t.vu(), "logged-out"); t.renderAccountState(sans); assert.deepStrictEqual(m, {}, "déconnecté : oublié"); assert.strictEqual(telephone(m).vu(), "logged-out");
console.log("5 situations bonnes");
