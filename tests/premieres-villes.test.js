// Hors de Paris : premières cartes choisies à l'avance (premieres-villes.js). Aucun accès réseau. Lancer :  node tests/premieres-villes.test.js
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), R = path.join(__dirname, ".."), P = require("../premieres-villes.js");
let n = 0; const test = (nom, f) => { f(); n++; console.log("ok -", nom); }, lire = (f) => fs.readFileSync(path.join(R, f), "utf8");
const J = "2027-02-13", J2 = "2027-02-14";   // un samedi, un dimanche
const mots = ["Carmen", "Hamlet", "Tosca", "Aladin", "Zadig", "Ondine", "Phèdre", "Cyrano", "Figaro", "Manon", "Norma", "Otello"];
const e = (i, x) => Object.assign({ id: "a" + i, city: "lyon", category: ["Musique", "Spectacles", "Expo", "Sport"][i % 4], title: mots[i % 12] + " " + "abcdefghijkl"[i % 12].repeat(6) + Math.floor(i / 12), date: J, time: "20:30", place: "Salle " + i + ", Lyon", lat: 45.7 + i / 50, lng: 4.8, price: "10 €", source: "openagenda", link: "https://x.fr/" + i, photo: "https://x.fr/" + i + ".jpg", description: "Une belle sortie à voir en ville, avec une vraie description complète." }, x);
const dos = fs.mkdtempSync(path.join(os.tmpdir(), "pv-"));
for (const f of fs.readdirSync(R)) if (f.endsWith(".js") || f === "nouveau" || f === "photos-local") fs.symlinkSync(path.join(R, f), path.join(dos, f));
fs.mkdirSync(path.join(dos, "data", "events"), { recursive: true });
const poser = (v, l) => fs.writeFileSync(path.join(dos, "data", "events", v + ".json"), JSON.stringify(l));
const loin = (k) => Array.from({ length: 60 }, (_, i) => e(i + 100, { id: "z" + k + i, date: "2027-03-20" }));
const a = (r, v, j, h) => { let c; r[v].j[j].forEach((x) => { if (x[0] <= h) c = x; }); return { p: c[2], ids: c[1].map((i) => r[v].e[i].id) }; };

test("même moment que l'accueil : le premier qui a 6 sorties", () => {
  assert.strictEqual(P.moment({ "wz-tonight": 6, today: 9, tomorrow: 9, "wz-weekend": 9 }), "wz-tonight"); assert.strictEqual(P.moment({ "wz-tonight": 5, today: 6, tomorrow: 9, "wz-weekend": 9 }), "today");
  assert.strictEqual(P.moment({ "wz-tonight": 5, today: 5, tomorrow: 5, "wz-weekend": 7 }), "wz-weekend"); assert.strictEqual(P.moment({ "wz-tonight": 5, today: 5, tomorrow: 5, "wz-weekend": 5 }), "wz-tonight");
  assert.strictEqual(P.moment({ "wz-tonight": 2, today: 5, tomorrow: 5, "wz-weekend": 5 }), "wz-weekend"); assert.strictEqual(P.moment({ "wz-tonight": 2, today: 5, tomorrow: 5, "wz-weekend": 2 }), "");
  const s = lire("nouveau/nouveau.js"), f = s.slice(s.indexOf("function openOnTonight"), s.indexOf('document.addEventListener("pointerdown"', s.indexOf("function openOnTonight")));
  assert(/chipN\("wz-tonight"\) >= 6/.test(f) && /\["today", "tomorrow", "wz-weekend"\]\.filter\(function \(x\) \{ return chipN\(x\) >= 6; \}\)/.test(f), "règle changée dans nouveau.js : changer aussi moment()");
});
test("un soir fourni, puis un lendemain calme", () => {
  poser("lyon", Array.from({ length: 12 }, (_, i) => e(i)).concat(loin("l")));
  const r = P.fabriquer(dos, ["lyon"], [J, J2]), x = a(r, "lyon", J, "15:00"); assert.strictEqual(x.p, "wz-tonight"); assert(x.ids.length >= 4 && x.ids.every((i) => /^a/.test(i))); assert.deepStrictEqual(a(r, "lyon", J2, "15:00"), { p: "", ids: [] });
  const c = r.lyon.e[0]; assert(c.photo && c.title && c.distance >= 0 && c.date === J); assert(JSON.stringify(r.lyon).length < 9000);
});
test("annulée, annonce en série, déjà passée : jamais", () => {
  poser("lyon", Array.from({ length: 9 }, (_, i) => e(i)).concat([e(9, { title: "ANNULÉ : Grand concert" }), e(10, { link: "https://openagenda.com/randodate/events/x" }), e(11, { date: "2027-02-10" })], loin("l")));
  const r = P.fabriquer(dos, ["lyon"], [J]); const t = r.lyon.e.map((x) => x.id); for (const i of ["a9", "a10", "a11"]) assert(!t.includes(i), i);
});
test("deux villes de même taille : chacune garde ses doublons à elle", () => {
  const d = (x) => Array.from({ length: 10 }, (_, i) => e(i)).concat(x, loin("l"));
  poser("lyon", d([e(20, { title: "Booder", source: "ticketmaster", id: "b1" }), e(20, { title: "Booder - Ah l'École", id: "b2", link: "", description: "" })])); poser("nantes", d([e(21, { id: "b1", city: "nantes" }), e(22, { id: "b2", city: "nantes" })]).map((x) => Object.assign({}, x, { city: "nantes" })));
  const w = P.horloge(dos, J + "T15:00:00"), L = (v) => P.duJour(w, JSON.parse(fs.readFileSync(path.join(dos, "data/events", v + ".json"), "utf8"))).map((x) => x.id);
  assert.strictEqual(L("lyon").filter((i) => /^b/.test(i)).length, 1); assert.strictEqual(L("nantes").filter((i) => /^b/.test(i)).length, 2);
});
test("petite ville : ses propres cartes, jamais celles des voisines", () => {
  poser("gap", Array.from({ length: 12 }, (_, i) => e(i, { city: "gap" }))); const r = P.fabriquer(dos, ["gap"], [J]), x = a(r, "gap", J, "15:00"); assert.strictEqual(x.p, "wz-tonight"); assert(x.ids.length >= 4 && r.gap.e.every((c) => c.city === "gap"));
});
test("une seule sortie à montrer : les plus belles à venir, et seulement celles du premier fichier reçu", () => {
  const sans = (i) => e(i, { city: "digne", photo: "" }), plus = [40, 41, 42].map((i) => e(i, { city: "digne", date: "2027-02-18" })), l = [e(0, { city: "digne" })].concat([1, 2, 3, 4, 5, 6].map(sans), plus);
  poser("digne", l); let r = P.fabriquer(dos, ["digne"], [J]).digne, c = r.j[J].filter((x) => x[0] <= "15:00").pop(); assert.strictEqual(c[3], 1); assert.strictEqual(r.e[c[1][0]].id, "a0", "celle du jour d'abord"); assert.strictEqual(c[1].length, 4);
  poser("digne.soon", l.slice(0, 9)); r = P.fabriquer(dos, ["digne"], [J]).digne; assert(!r.e.some((x) => x.id === "a42")); fs.unlinkSync(path.join(dos, "data", "events", "digne.soon.json"));
  assert(/b: ici\[3\]/.test(lire("data-loader.js")) && /e\.date > jour \|\|/.test(lire("data-loader.js")), "une sortie d'un autre jour n'est pas « déjà commencée »");
  assert(/__wzTete\.b && " bientôt"/.test(lire("nouveau/nouveau.js")) && /ici\[3\]\?" bientôt"/.test(lire("nouveau/premier-ecran.js")));
});
test("branché : robot, téléphone, même moment partout", () => {
  const d = lire("data-loader.js"), s = lire("nouveau/nouveau.js");
  assert(/premieres-villes\.js/.test(lire("split-data.js")) && /- premieres-villes\.js/.test(lire(".github/workflows/split-data.yml")));
  assert(/"\/data\/premieres\/" \+ vt \+ "\.json"/.test(d) && /p: ici\[2\] \|\| "wz-tonight"/.test(d) && /\^\[a-z0-9\]\+\$/.test(d));
  assert(/p !== t\.p && \(p \|\| opened\)/.test(s) && /var k = deja \|\|/.test(s) && /t\.vu && opened && t\.ville !== "paris"/.test(s));
  const C = P.coords(R); assert(C.lyon && C.limoges && C.paris && Object.keys(C).length > 100);
});
fs.rmSync(dos, { recursive: true }); console.log(n + " tests réussis");
