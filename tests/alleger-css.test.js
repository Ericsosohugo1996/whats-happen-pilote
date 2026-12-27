// Feuilles de style allégées : mêmes cibles, même priorité, rien d'oublié. Lancer : node tests/alleger-css.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const { trierRegles, etaler, force } = require("../alleger-css.js");
let n = 0; const t = (nom, f) => { f(); n++; };

t("une liste devient des règles rangées, à priorité égale", () => {
  const l = etaler("body.nv:not(#_#_#_) :is(.a,#b,[x*=\"c,d\"]):hover");
  assert.deepStrictEqual(l, ["body.nv:not(#_#_#_) :where(.a):not(#_):hover", "body.nv:not(#_#_#_) :where(#b):not(#_):hover", "body.nv:not(#_#_#_) :where([x*=\"c,d\"]):not(#_):hover"]);
  l.forEach((x) => assert.deepStrictEqual(force(x), [4, 2, 1]));
  assert.deepStrictEqual(force("body.nv:not(#_#_#_) :is(.a,#b,[x*=\"c,d\"]):hover"), [4, 2, 1]);
});
t("dans le doute, on ne touche à rien", () => {
  for (const s of [".x:is(.a,.b)", ":is(.a,.b).x", ":is(.a)", "a :is(.b,::before)", ":is(.a,:nth-child(2 of .b))", ":is(.a,.b) .c"]) assert.deepStrictEqual(etaler(s), [s]);
});
t("les blocs @media, @keyframes et les textes entre guillemets sont gardés", () => {
  assert.strictEqual(trierRegles("@media (min-width:9px){a :is(b,i){color:red}}@keyframes z{0%{top:0}to{top:1px}}q::before{content:\"}:is(a,b){\"}"),
    "@media (min-width:9px){a :where(b):not(_),a :where(i):not(_){color:red}}@keyframes z{0%{top:0}to{top:1px}}q::before{content:\"}:is(a,b){\"}");
  assert.strictEqual(trierRegles("@font-face{font-family:x;src:url(a)}a{b:c}"), "@font-face{font-family:x;src:url(a)}a{b:c}");
});
t("l'accueil ne demande que des feuilles fabriquées, et chacune a son original", () => {
  const r = path.join(__dirname, ".."), l = require("../alleger.js").listeCss(r);
  assert.ok(l.length >= 9);
  l.forEach((f) => { assert.ok(fs.existsSync(path.join(r, f)), f); assert.ok(fs.existsSync(path.join(r, "min", f)), "min/" + f + " manque (node alleger.js)"); });
});
console.log(n + " tests réussis");
