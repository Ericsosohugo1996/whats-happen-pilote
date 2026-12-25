// Pages « ce week-end » : les premières sorties sont d'ambiances différentes (city-pages.js)
const assert = require("assert"), { ideesWeekend, marchesApres } = require("../city-pages.js");
const t = (n, f) => { f(); console.log("ok", n); };
let i = 0; const ev = (category, date, time, place, plus) => Object.assign({ id: "oa-" + ++i, title: category + " " + i, category, date, time, place: place + ", 56000 Vannes", lat: 47.66, lng: -2.76, description: "" }, plus);
const base = [ev("Marché", "2026-12-26", "08:00", "Halles"), ev("Marché", "2026-12-26", "08:30", "Port"), ev("Musique", "2026-12-26", "20:30", "Scène"), ev("Spectacles", "2026-12-27", "15:00", "Théâtre"), ev("Famille", "2026-12-26", "14:00", "Ferme"), ev("Soirée", "2026-12-26", "23:00", "Club")];
const C = [47.65, -2.76];
t("quatre idées au plus, quatre ambiances, le concert d'abord", () => assert.deepStrictEqual(ideesWeekend(base, C, "2026-12-25", "2026-12-27").map((x) => x.e.category), ["Musique", "Spectacles", "Famille", "Soirée"]));
t("dimanche : rien de samedi", () => assert.ok(ideesWeekend(base.concat(ev("Musique", "2026-12-27", "18:00", "Église"), ev("Expo", "2026-12-27", "10:00", "Musée")), C, "2026-12-27", "2026-12-27").every((x) => x.e.date === "2026-12-27")));
t("moins de trois sorties sûres : pas de bloc", () => assert.deepStrictEqual(ideesWeekend(base.slice(2, 4), C, "2026-12-25", "2026-12-27"), []));
t("sans heure, trop loin ou jour à vérifier : jamais proposé", () => assert.deepStrictEqual(ideesWeekend(base.slice(2).map((e, k) => Object.assign({}, e, [{ time: "" }, { lat: 45 }, { __jourInconnu: true }, { time: "" }][k])), C, "2026-12-25", "2026-12-27"), []));
t("position de la ville inconnue : pas de bloc, sans erreur", () => assert.deepStrictEqual(ideesWeekend(base, null, "2026-12-25", "2026-12-27"), []));
t("au-delà de deux marchés par jour, les suivants passent après, sans en perdre", () => {
  const l = [ev("Marché", "2026-12-26", "08:00", "A"), ev("Marché", "2026-12-26", "08:00", "B"), ev("Marché", "2026-12-26", "08:00", "C"), ev("Musique", "2026-12-26", "20:00", "D"), ev("Marché", "2026-12-27", "08:00", "E")];
  assert.deepStrictEqual(marchesApres(l).map((e) => e.place[0]), ["A", "B", "D", "C", "E"]); });
