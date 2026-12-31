// Essai en lecture seule : mesure ce que les prix écrits par les offices apportent, et en montre un échantillon. N'enregistre rien.
"use strict";
const fs = require("fs"), { execSync } = require("child_process");
const lire = () => { const m = new Map(); for (const d of ["data/events", "data/events-loin"]) for (const f of fs.readdirSync(d)) { let j; try { j = JSON.parse(fs.readFileSync(d + "/" + f)); } catch (e) { continue; } if (Array.isArray(j)) for (const e of j) if (!e.isPlace && (!m.has(e.id) || f.indexOf(".soon") < 0)) m.set(e.id, e); } return m; };
const split = () => execSync("node split-data.js", { maxBuffer: 1e9 }).toString();
const sans = (p) => /^(Voir sur place)?$/.test(String(p || ""));
const vrai = fs.readFileSync("prix-officiels.json", "utf8"), git = (f) => execSync("git show HEAD:" + f, { maxBuffer: 1e9 });
fs.writeFileSync("prix-officiels.json", "{}"); fs.writeFileSync("tourisme-loin.json", git("tourisme-loin.json")); split(); const A = lire();
fs.writeFileSync("prix-officiels.json", vrai); console.log(split().split("\n").filter((l) => /prix|doublon/.test(l) && l.length < 300).join("\n")); const B = lire();
const jan = (e) => (e.dateFin || e.date) >= "2027-01-01" && e.date <= "2027-01-31";
const n = { avant: 0, sansAvant: 0, apres: 0, sansApres: 0 }, c = {}, ex = [];
for (const e of A.values()) if (jan(e)) { n.avant++; if (sans(e.price)) n.sansAvant++; } for (const e of B.values()) if (jan(e)) { n.apres++; if (sans(e.price)) n.sansApres++; }
for (const [id, e] of B) { const a = A.get(id); if (!a || a.price === e.price) continue; const k = sans(a.price) ? "complété" : "CHANGÉ"; c[k] = (c[k] || 0) + 1; ex.push([k, id, e.title.slice(0, 50), e.category, a.price + " => " + e.price, String(e.description || "").replace(/\s+/g, " ").slice(0, 110)].join(" | ")); }
console.log("MESURE", JSON.stringify(n), JSON.stringify(c), "retirées", [...A.keys()].filter((k) => !B.has(k)).length);
const g = ex.filter((l) => / => Gratuit \|/.test(l)), a = ex.filter((l) => !/ => Gratuit \|/.test(l)), un = (l, m) => l.filter((_, i) => i % Math.max(1, Math.ceil(l.length / m)) === 0);
console.log("NOMBRES gratuits", g.length, "autres", a.length); console.log("GRATUITS\n" + un(g, 110).join("\n")); console.log("AUTRES\n" + un(a, 130).join("\n")); console.log("CHANGÉS\n" + ex.filter((l) => /^CH/.test(l)).slice(0, 40).join("\n"));
