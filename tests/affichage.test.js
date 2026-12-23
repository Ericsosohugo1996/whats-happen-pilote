// Affichage : rien d'oublié, nombre annoncé = liste, lieux après les sorties, nom du lieu lisible
const assert = require("assert"), path = require("path");
const { controle } = require("../controle-affichage.js"), { lieu } = require("../recurrence.js");
const D = path.join(__dirname, ".."), base = { lat: 47.47, lng: -0.55, city: "angers", source: "x", place: "Salle, Angers" };
const S = [
  { id: "expo", title: "Exposition kimono", category: "Expo", date: "2026-12-23", time: "10:00", dateDebut: "2026-11-01", dateFin: "2027-02-01", horaires: { debut: "10:00", fin: "18:00" } },
  { id: "finie", title: "Conte du matin", category: "Famille", date: "2026-12-23", time: "10:00" },
  { id: "finieheure", title: "Atelier bougie", category: "Famille", date: "2026-12-23", time: "13:00", horaires: { debut: "13:00", fin: "14:00" } },
  { id: "divers", title: "Quelque chose", category: "Divers", date: "2026-12-23", time: "16:00" },
  { id: "soir", title: "Aladin", category: "Spectacles", date: "2026-12-23", time: "18:00" },
  { id: "nuit", title: "Club", category: "Soirée", date: "2026-12-23", time: "14:00", horaires: { debut: "14:00", fin: "02:00" } },
  { id: "demain", title: "Concert", category: "Musique", date: "2026-12-24", time: "20:00" },
  { id: "samedi", title: "Match", category: "Sport", date: "2026-12-26", time: "20:00" },
].map((e) => Object.assign({}, base, e));
const t = (n, f) => { try { f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
const lire = (h) => Object.fromEntries(controle(D, S, "2026-12-23T" + h + ":00").map((r) => [r.periode, r]));
t("14 h 30 : l'expo ouverte et « Divers » sont là, ce qui est fini n'y est plus", () => { const r = lire("14:30").today; assert.deepStrictEqual([r.manque.length, r.trop.length, r.liste], [0, 0, 4]); });
t("22 h 19 : l'expo a fermé, la soirée continue, Aladin est passé", () => { const r = lire("22:19").today; assert.strictEqual(r.liste, 1); assert.strictEqual(r.annonce, 1); });
t("demain, week-end et toutes les dates : l'expo longue est comptée", () => { const r = lire("22:19"); assert.strictEqual(r.tomorrow.liste, 2); assert.strictEqual(r["wz-weekend"].liste, 2); assert.strictEqual(r.toutes.liste, 4); });
t("toutes les périodes, trois heures : rien d'oublié, nombre annoncé = liste, aucune sortie derrière les lieux", () => { for (const h of ["09:00", "14:30", "22:19"]) for (const r of Object.values(lire(h))) assert.deepStrictEqual([r.manque.length, r.trop.length, r.annonce, r.apresLieux], [0, 0, r.liste, 0], h + " " + r.periode); });
t("nom du lieu", () => { for (const [a, b] of [["2, Rue de la Poissonnerie, Angers", "2 Rue de la Poissonnerie"], ["21, bis Mirabeau, Tours", "21 bis Mirabeau"], ["49000, Le Quai", "Le Quai"], ["32 bis, Rue Lenepveu", "32 bis Rue Lenepveu"], ["M.A.CH, Le Mans", "M.A.CH"], ["V02, Vichy", "V02"], ["104, Paris", "104 Paris"], ["Le Zénith, 5 rue X", "Le Zénith"], ["", ""], ["12", "12"]]) assert.strictEqual(lieu(a), b); });
