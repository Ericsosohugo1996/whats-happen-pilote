const test = require("node:test"), assert = require("node:assert");
const { dates, complets, details, doublons } = require("../vu-organisateur.js"), table = require("../vu-organisateur.json");
const { fiabiliser } = require("../fiabilite.js");
test("chaque ligne de la table a sa page officielle et le jour où on l'a lue", () => {
  for (const x of table) { assert.ok(x.id && /^https:\/\//.test(x.preuve) && /^\d{4}-\d\d-\d\d$/.test(x.vu) && /^\d{4}-\d\d-\d\d$/.test(x.date), JSON.stringify(x)); assert.ok(x.nouvelleDate || x.complet || x.prix || x.heure || x.note || x.periodes || x.reportee || x.doublonDe || x.nouveauTitre || x.lieu || x.lienPerime || x.jours); }
});
test("la date fausse est corrigée, et plus touchée si la source l'a changée", () => {
  const T = [{ id: "a", date: "2027-01-09", nouvelleDate: "2028-01-09" }], l = [{ id: "a", date: "2027-01-09" }, { id: "a", date: "2027-02-01" }, { id: "b", date: "2027-01-09" }];
  assert.equal(dates(l, T), 1); assert.deepEqual(l.map((e) => e.date), ["2028-01-09", "2027-02-01", "2027-01-09"]);
});
test("bal de minuit : rangé au soir du 31, et le texte dit l'heure", () => {
  const l = [{ id: "r", date: "2027-01-01", description: "Bal gratuit" }];
  dates(l, [{ id: "r", date: "2027-01-01", nouvelleDate: "2026-12-31", note: "De minuit à 5 h." }]);
  assert.equal(l[0].date, "2026-12-31"); assert.equal(l[0].description, "De minuit à 5 h.\n\nBal gratuit");
});
test("complet : table ou texte qui commence par COMPLET, jamais autrement", () => {
  const l = [{ id: "z", date: "2026-12-31", title: "Zack" }, { id: "1", date: "d", title: "La Fuvelaine", description: "COMPLET! Après les fêtes" }, { id: "2", date: "d", title: "Stage", description: "Complet et varié" },
    { id: "3", date: "d", title: "Contes", description: "COMPLET 11h, places à 14h" }, { id: "4", date: "d", title: "Bal - COMPLET", description: "COMPLET" }, { id: "5", date: "d", dateFin: "e", title: "Visites", description: "COMPLET" }];
  assert.equal(complets(l, [{ id: "z", date: "2026-12-31", complet: true }]), 2);
  assert.deepEqual(l.map((e) => e.title), ["COMPLET - Zack", "COMPLET - La Fuvelaine", "Stage", "Contes", "Bal - COMPLET", "Visites"]);
});
test("jour de la semaine d'une autre année : la fiche le dit", () => {
  const f = (o) => { const e = Object.assign({ id: "x", source: "datatourisme", city: "macon", category: "Divers", title: "Après midi jeux", date: "2026-12-30", time: "14:30" }, o); const r = fiabiliser([e], { fq: (s) => String(s || "").toLowerCase(), rememberOldId() {} }).items[0]; return r.description; };
  assert.match(f({ description: "Venez jouer samedi 30 décembre de 14h30 à 18h30" }), /^Date à vérifier : l'organisateur écrit « samedi 30 décembre », mais en 2026 le 30 décembre est un mercredi\./);
  assert.doesNotMatch(f({ description: "Venez jouer mercredi 30 décembre" }), /vérifier/);
  assert.doesNotMatch(f({ description: "Match vendredi 30 décembre 2026 à 18h" }), /vérifier/);
  assert.doesNotMatch(f({ source: "shotgun", description: "samedi 30 décembre" }), /vérifier/);
});
test("prix, heure et précision : seulement aux dates de la ligne", () => {
  const T = [{ id: "a", date: "2027-01-07", jusqua: "2027-04-15", prix: "Dès 24 €" }, { id: "b", date: "2027-01-08", heure: "09:00", fin: "13:00", note: "Départ à 9 h." }];
  const l = [{ id: "a", date: "2027-02-25", price: "Dès 20 €" }, { id: "a", date: "2027-05-01", price: "Dès 20 €" }, { id: "b", date: "2027-01-08", time: "14:00", horaires: { debut: "14:00", fin: "17:30" }, description: "Truffe" }];
  assert.equal(details(l, T), 2); assert.deepEqual([l[0].price, l[1].price, l[2].time, l[2].horaires.fin, l[2].description], ["Dès 24 €", "Dès 20 €", "09:00", "13:00", "Départ à 9 h.\n\nTruffe"]);
});
test("dates exactes d'une série : remplacent celles de la source", () => {
  const l = [{ id: "a", date: "2027-01-06", dateFin: "2027-01-13", periodes: [["2027-01-06", "2027-01-06"], ["2027-01-13", "2027-01-13"]] }], p = [["2027-01-06", "2027-01-06"], ["2027-01-20", "2027-01-20"]];
  assert.equal(details(l, [{ id: "a", date: "2027-01-06", periodes: p }]), 1); assert.deepEqual([l[0].periodes, l[0].dateFin, l[0].date], [p, "2027-01-20", "2027-01-06"]);
  const m = [{ id: "b", date: "2027-01-03", dateFin: "2027-07-04", jours: [0] }]; details(m, [{ id: "b", date: "2026-12-30", jusqua: "2027-07-04", periodes: [["2027-01-10", "2027-07-04"]] }]); assert.equal(m[0].date, "2027-01-10");
});
test("doublon : retiré seulement si la fiche gardée est là, le même jour", () => {
  const T = [{ id: "a", date: "2026-12-31", doublonDe: "b" }], vus = [], f = (l) => doublons(l, T, (g, e) => vus.push(g.id + "<" + e.id)).map((e) => e.id).join();
  assert.equal(f([{ id: "a", date: "2026-12-31" }, { id: "b", date: "2026-12-31" }]), "b"); assert.deepEqual(vus, ["b<a"]);
  assert.equal(f([{ id: "a", date: "2026-12-31" }]), "a"); assert.equal(f([{ id: "a", date: "2026-12-31" }, { id: "b", date: "2027-01-02" }]), "a,b");
});
test("sortie reportée sans nouvelle date : plus annoncée au jour faux ; elle revient si la source change la date", () => {
  const { doublons } = require("../vu-organisateur.js"), t = [{ id: "a", date: "2027-01-05", reportee: true }];
  assert.strictEqual(doublons([{ id: "a", date: "2027-01-05" }], t, () => {}).length, 0);
  assert.strictEqual(doublons([{ id: "a", date: "2027-03-02" }], t, () => {}).length, 1);
});
test("sortie reportée : nouvelle date et nouvelle heure ; heure vide si elle n'est pas annoncée", () => {
  const { dates } = require("../vu-organisateur.js"), l = [{ id: "a", date: "2027-01-01", time: "17:30", horaires: { debut: "17:30", fin: "20:00" }, description: "Bal" }, { id: "b", date: "2027-01-01", time: "13:00" }];
  assert.strictEqual(dates(l, [{ id: "a", date: "2027-01-01", nouvelleDate: "2027-01-03", heure: "15:30", note: "Reporté." }, { id: "b", date: "2027-01-01", nouvelleDate: "2027-01-10", heure: "" }]), 2);
  assert.deepStrictEqual([l[0].date, l[0].time, l[0].horaires, l[0].description, l[1].date, l[1].time], ["2027-01-03", "15:30", { debut: "15:30" }, "Reporté.\n\nBal", "2027-01-10", ""]);
});
test("série d'OpenAgenda : la ligne suit l'identifiant, dont la date change chaque matin", () => {
  const T = [{ id: "oa-1-*-h1900", date: "2027-01-07", jusqua: "2027-01-16", note: "Complet du 8 au 16." }], l = [{ id: "oa-1-2026-12-31-h1900", date: "2027-01-07" }, { id: "oa-1-2027-01-08-h1900", date: "2027-01-08" }, { id: "oa-1-2026-12-31-h1800", date: "2027-01-07" }, { id: "oa-12-2026-12-31-h1900", date: "2027-01-07" }];
  assert.strictEqual(details(l, T), 2);
});
test("titre recopié d'un autre spectacle : corrigé ce jour-là seulement", () => {
  const l = [{ id: "a", date: "2027-01-22", title: "Les bouffons" }, { id: "a", date: "2027-01-23", title: "Les bouffons" }];
  assert.strictEqual(details(l, [{ id: "a", date: "2027-01-22", nouveauTitre: "Peau de cigale" }]), 1);
  assert.deepStrictEqual(l.map((e) => e.title), ["Peau de cigale", "Les bouffons"]);
});
test("lieu corrigé et lien périmé retiré : seulement à la date de la ligne", () => {
  const l = [{ id: "a", date: "2027-01-10", place: "Bègles", lat: 1, lng: 1, link: "x" }, { id: "a", date: "2027-01-11", place: "Bègles", link: "x" }];
  assert.strictEqual(details(l, [{ id: "a", date: "2027-01-10", lieu: "Bordeaux", lat: 2, lng: 3, lienPerime: true }]), 1);
  assert.deepStrictEqual(l, [{ id: "a", date: "2027-01-10", place: "Bordeaux", lat: 2, lng: 3 }, { id: "a", date: "2027-01-11", place: "Bègles", link: "x" }]);
});
test("un lieu corrigé vient avec sa position", () => { for (const x of table) if (x.lieu) assert.ok(isFinite(x.lat) && isFinite(x.lng), x.id); });
test("lien coupé par des points de suspension : retiré, les autres gardés", () => {
  const l = [{ link: "https://www.helloasso.com/.../bain" }, { link: "https://a.fr/501970-q..." }, { link: "https://lamaisondutheatre.com/fiche_517_Valse+avec+W....htm" }, {}];
  assert.strictEqual(require("../vu-organisateur.js").liensCoupes(l), 2); assert.ok(l[2].link && !l[0].link && !l[1].link);
});

test("« jours » : la source a saisi le jour de fermeture (lundi), la table remet les jours d'ouverture", () => {
  const { details } = require("../vu-organisateur.js");
  const e = { id: "dt-x", title: "Vacances au musée", date: "2027-02-22", dateFin: "2027-03-07", jours: [1] };
  details([e], [{ id: "dt-x", date: "2027-02-22", jusqua: "2027-03-07", jours: [0, 2, 3, 4, 5, 6] }]);
  assert.deepStrictEqual(e.jours, [0, 2, 3, 4, 5, 6]);
});
test("doublon d'une fiche elle-même réunie à une autre : on suit l'ancien identifiant, sans jamais se retirer soi-même", () => {
  const T = [{ id: "a", date: "2027-01-30", doublonDe: "b" }], ids = (l) => require("../vu-organisateur.js").doublons(l, T, () => {}).map((e) => e.id).join();
  assert.strictEqual(ids([{ id: "a", date: "2027-01-30" }, { id: "c", date: "2027-01-30", anciensIds: ["b"] }]), "c");
  assert.strictEqual(ids([{ id: "a", date: "2027-01-30", anciensIds: ["b"] }]), "a");
});
test("sortie d'un seul jour, passée, que la source étale sur un an : retirée chaque jour jusqu'à « jusqua », sans toucher l'édition suivante", () => {
  const T = [{ id: "a", date: "2026-12-31", jusqua: "2027-12-19", reportee: true }], reste = (date) => require("../vu-organisateur.js").doublons([{ id: "a", date }], T, () => {}).length;
  assert.strictEqual(reste("2027-01-02"), 0);
  assert.strictEqual(reste("2027-06-15"), 0);
  assert.strictEqual(reste("2027-12-20"), 1);
});
{ // une heure par jour de séance : une fiche par heure, jamais un jour sans séance (2 janv. 2027)
  const assert = require("assert"), { seances } = require("../vu-organisateur.js"), { joursDe } = require("../representations.js");
  const S = [["20:30", ["2027-01-02", "2027-01-04", "2027-01-05"]], ["15:00", ["2027-01-03", "2027-01-10"]]], table = [{ id: "pq-9", date: "2026-12-31", jusqua: "2027-01-10", seances: S }];
  const F = (d) => [{ id: "pq-8", date: d }, { id: "pq-9", title: "COMPLET - Danse", date: d, dateDebut: "2026-12-29", dateFin: "2027-01-10", dateEnd: "2027-01-10", time: "" }];
  const a = F("2027-01-02"); assert.equal(seances(a, table, "2027-01-02"), 1);
  assert.deepEqual(a.map((e) => e.id), ["pq-8", "pq-9", "pq-9-h1500"]); assert.deepEqual(joursDe(a[1]), S[0][1]); assert.deepEqual(joursDe(a[2]), S[1][1]);
  assert.equal(a[1].time, "20:30"); assert.equal(a[2].time, "15:00"); assert.ok(a[2].title.startsWith("COMPLET"));
  const b = F("2027-01-06"); seances(b, table, "2027-01-06");
  assert.deepEqual(b.map((e) => [e.id, e.date, e.dateFin]), [["pq-8", "2027-01-06", undefined], ["pq-9", "2027-01-10", undefined]], "semaine finie : il reste le dimanche"); assert.deepEqual(b[1].anciensIds, ["pq-9-h1500"]);
  const c = F("2027-01-11"); assert.equal(seances(c, table, "2027-01-11"), 0, "après la fin, la ligne ne sert plus"); assert.equal(c.length, 2);
}
