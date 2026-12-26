// Paris : les meilleures sorties demandées en premier (premier-paquet.js)
const fs = require("fs"), path = require("path"), assert = require("assert");
const R = path.join(__dirname, ".."), P = require("../premier-paquet.js"), lire = (f) => fs.readFileSync(path.join(R, f), "utf8");
let ko = 0; const t = (n, f) => { try { f(); console.log("ok   " + n); } catch (e) { ko++; console.log("NON  " + n + " : " + e.message); } };
const jour = (n) => new Date(Date.UTC(2027, 2, 1 + n)).toISOString().slice(0, 10);
const GENRES = ["Musique", "Soirée", "Expo", "Famille", "Marché", "Spectacles"], HEURES = ["10:00", "15:00", "19:00", "20:30", "23:00", ""];
const liste = []; for (let i = 0; i < 4000; i++) liste.push({ id: "e" + i, title: "Sortie numéro" + i + " titre" + (i * 7), place: "Salle " + (i % 90), date: jour(i % 40), time: HEURES[i % 6], category: GENRES[(i * 5 + (i % 7)) % 6], photo: "https://x.fr/" + i + ".jpg", price: i % 3 ? "12 €" : "" , description: "long texte" });
const note = P.noter(R), v = P.choisir(liste, jour, note);
t("quelques centaines de sorties, jamais une sortie inventée ni en double", () => { assert.ok(v.length > 100 && v.length < 900, v.length); assert.strictEqual(new Set(v).size, v.length); assert.ok(v.every((e) => liste.includes(e))); });
t("les premiers jours sont les mieux servis", () => { const n = (d) => v.filter((e) => e.date === jour(d)).length; assert.ok(n(0) >= 45 && n(1) >= 45 && n(20) <= 5); });
t("aucune sortie mieux notée laissée de côté", () => {
  for (const d of [0, 1, 2]) { const n = liste.filter((e) => e.date === jour(d)).map((e) => ({ e, n: note(e, "") })).filter((x) => x.n !== null).sort((a, b) => b.n - a.n), seuil = n[44].n; assert.ok(n.filter((x) => x.n > seuil).every((x) => v.includes(x.e)), jour(d)); }
});
// le chargement : premières sorties, puis petit paquet, sans doublon ni reste
t("data-loader.js retire les premières sorties quand le petit paquet arrive, et garde l'ancien chemin sans ce fichier", () => {
  const s = lire("data-loader.js"); assert.ok(/index\.vite && index\.vite\[key\]/.test(s)); assert.ok(/!premieres\.has\(e\)/.test(s)); assert.ok(/window\.__wzPremieres = ""/.test(s));
});
t("aucun compte partiel affiché pendant ce temps", () => { assert.ok(/chipN\(k\) && !window\.__wzPremieres/.test(lire("nouveau/nouveau.js"))); assert.ok(/window\.__wzPremieres\) return/.test(lire("home-count.js"))); });
t("les photos sont posées aussi sur ce fichier", () => { for (const f of ["photo-verifiee.js", "photo-du-lieu.js"]) assert.ok(lire(f).includes("(?:-vite)?"), f); });
process.exit(ko ? 1 : 0);
