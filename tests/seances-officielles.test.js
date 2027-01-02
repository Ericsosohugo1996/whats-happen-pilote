// Spectacles dont l'heure change selon le jour (seances() de vu-organisateur.js)
"use strict";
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
