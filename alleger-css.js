// alleger-css.js — allège les feuilles de style : mêmes règles, même ordre, même force, mais triées d'avance pour le téléphone (déc. 2026).
//  - enlève les commentaires et les espaces ;
//  - « X :is(.a,.b) » devient « X :where(.a):not(#_),X :where(.b):not(#_) » : la même chose exactement (même cibles, même priorité),
//    mais le navigateur sait tout de suite quels éléments regarder au lieu d'essayer la règle sur chaque élément de la page.
"use strict";
// coupe une liste sur « sep », hors parenthèses, crochets et guillemets
function couper(s, sep) {
  const l = []; let p = 0, q = "", d = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { i++; continue; }
    if (q) { if (c === q) q = ""; continue; }
    if (c === '"' || c === "'") q = c; else if (c === "(" || c === "[") p++; else if (c === ")" || c === "]") p--;
    else if (!p && c === sep) { l.push(s.slice(d, i)); d = i + 1; }
  }
  l.push(s.slice(d)); return l;
}
// fin de la parenthèse ouverte en « i »
function fermer(s, i) {
  let p = 0, q = "";
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { i++; continue; }
    if (q) { if (c === q) q = ""; continue; }
    if (c === '"' || c === "'") q = c; else if (c === "(") p++; else if (c === ")" && !--p) return i;
  }
  return -1;
}
const plusForte = (a, b) => (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) >= 0 ? a : b;
// priorité d'un sélecteur [identifiants, classes, balises] ; null si on n'est pas sûr
function force(s) {
  const f = [0, 0, 0]; let i = 0, m;
  while (i < s.length) {
    const r = s.slice(i);
    if ((m = /^#(?:[\w-]|\\.|[^\x00-\x7f])+/.exec(r))) f[0]++;
    else if ((m = /^\.(?:[\w-]|\\.|[^\x00-\x7f])+/.exec(r))) f[1]++;
    else if (r[0] === "[") { let j = 1, q = ""; for (; j < r.length; j++) { const c = r[j]; if (q) { if (c === q) q = ""; } else if (c === '"' || c === "'") q = c; else if (c === "]") break; } m = [r.slice(0, j + 1)]; f[1]++; }
    else if ((m = /^::[\w-]+/.exec(r))) { if (r[m[0].length] === "(") return null; f[2]++; }
    else if ((m = /^:(is|not|has|where)\(/.exec(r))) {
      const b = fermer(r, m[0].length - 1); if (b < 0) return null;
      if (m[1] !== "where") { let x = [0, 0, 0]; for (const y of couper(r.slice(m[0].length, b), ",")) { const g = force(y.trim()); if (!g) return null; x = plusForte(x, g); } f[0] += x[0]; f[1] += x[1]; f[2] += x[2]; }
      m = [r.slice(0, b + 1)];
    }
    else if ((m = /^:(before|after|first-line|first-letter)\b/.exec(r))) return null;
    else if ((m = /^:nth-(?:last-)?of-type\([^()]*\)|^:nth-(?:last-)?child\([^()o]*(?:odd)?\)/.exec(r))) f[1]++;
    else if ((m = /^:[\w-]+/.exec(r))) { if (r[m[0].length] === "(") return null; f[1]++; }
    else if ((m = /^(?:[a-zA-Z_][\w-]*)/.exec(r))) f[2]++;
    else if ((m = /^[*\s>+~]+/.exec(r))) { /* ne compte pas */ }
    else return null;
    i += m[0].length;
  }
  return f;
}
// début du dernier élément visé (après le dernier espace, « > », « + » ou « ~ »)
function dernier(s) {
  let p = 0, q = "", d = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { i++; continue; }
    if (q) { if (c === q) q = ""; continue; }
    if (c === '"' || c === "'") q = c; else if (c === "(" || c === "[") p++; else if (c === ")" || c === "]") p--;
    else if (!p && /[\s>+~]/.test(c)) d = i + 1;
  }
  return d;
}
function etaler(sel) {
  const s = sel.trim(), d = dernier(s), fin = s.slice(d);
  const m = /^:is\(/.exec(fin); if (!m) return [s];
  const b = fermer(fin, 3); if (b < 0) return [s];
  const suite = fin.slice(b + 1); if (/^[^:]*[#.]|^:is\(/.test(suite)) return [s];   // déjà rangé par une classe, ou cas à part
  const l = couper(fin.slice(4, b), ",").map((x) => x.trim()); if (l.length < 2 || l.some((x) => !x || /::/.test(x))) return [s];
  let max = [0, 0, 0]; for (const x of l) { const f = force(x); if (!f) return [s]; max = plusForte(max, f); }
  const cale = (max[0] || max[1] || max[2]) ? ":not(" + (max[2] ? "_" : "") + "#_".repeat(max[0]) + "._".repeat(max[1]) + ")" : "";
  if (max[2] > 1) return [s];
  return l.map((x) => s.slice(0, d) + ":where(" + x + ")" + cale + suite);
}
// css sans commentaires : reprend chaque liste de sélecteurs, y compris dans @media et @supports
function trierRegles(css) {
  let r = "", d = 0, p = 0, q = ""; const pile = [];
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === "\\") { i++; continue; }
    if (q) { if (c === q) q = ""; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === "(") p++; else if (c === ")") p--;
    if (p) continue;
    if (c === "{") {
      const t = css.slice(d, i), at = /^\s*@/.test(t), dans = pile[pile.length - 1];
      if (at) { r += t; pile.push(/^\s*@(media|supports|layer|container)/.test(t) ? "g" : "x"); }
      else if (dans === "x" || dans === "r") { r += t; pile.push("x"); }
      else { r += couper(t, ",").flatMap(etaler).join(","); pile.push("r"); }
      r += c; d = i + 1;
    } else if (c === "}") { r += css.slice(d, i + 1); d = i + 1; pile.pop(); }
    else if (c === ";" && pile[pile.length - 1] !== "r" && pile[pile.length - 1] !== "x") { r += css.slice(d, i + 1); d = i + 1; }
  }
  return r + css.slice(d);
}
function allegerCss(css, esbuild) { return trierRegles(esbuild.transformSync(css, { loader: "css", minifyWhitespace: true, charset: "utf8", legalComments: "none" }).code); }
module.exports = { allegerCss, trierRegles, etaler, force };
