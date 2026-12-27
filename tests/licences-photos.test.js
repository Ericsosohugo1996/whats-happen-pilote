// Photos officielles DATAtourisme : chaque photo garde sa licence. Écartées : droits terminés, NC, ND, tous droits réservés (déc. 2026).
const assert = require("assert");
const R = require("../tourisme-loin.js").reglesDuRobot(), { completer } = require("../tourisme-loin.js"), { droitsDe, aRelire } = require("../dt-photos.js");
const J = "2026-12-27", U = "https://cdt24.media.tourinsoft.eu/upload/";
const rep = (ann, f) => ({ hasAnnotation: ann ? [ann] : [], hasRelatedResource: [{ locator: [U + (f || "a.jpg")] }] });
const d = (ann) => R.droitsPhoto(rep(ann), J);
// l'exemple réel renvoyé par l'API le 27/12/2026
assert.strictEqual(d({ credits: ["Mairie"], isCoveredBy: "By-NC-ND 4.0", title: { "@fr": "Marche-ciboure 2017" } }), "nc-nd");
for (const l of ["CC BY-NC 4.0", "CC-BY-ND", "cc by-sa-nc", "BY-NC-SA 3.0", "https://creativecommons.org/licenses/by-nd/4.0/", { "@fr": "Pas d'utilisation commerciale" }]) assert.strictEqual(d({ isCoveredBy: l }), "nc-nd", JSON.stringify(l));
for (const l of ["Tous droits réservés", "All rights reserved"]) assert.strictEqual(d({ isCoveredBy: l }), "reserve");
for (const l of ["CC BY 4.0", "CC BY-SA 3.0", "Licence Ouverte 2.0", "", undefined]) assert.strictEqual(d({ credits: ["Bandol, Concarneau, Fernand CC"], isCoveredBy: l }), "ok", String(l));
assert.strictEqual(d({ rightsEndDate: "2026-12-26" }), "fin"); assert.strictEqual(d({ rightsEndDate: "2026-12-27" }), "ok"); assert.strictEqual(d(null), "ok");
// la première photo permise est prise, avec son crédit ; les refus sont comptés
const o = { hasMainRepresentation: [rep({ credits: ["X"], isCoveredBy: "CC BY-NC" }, "non.jpg"), rep({ credits: ["© Mathieu Prat"] }, "oui.jpg")] }, n = {}, p = R.pickPhoto(o, J, n);
assert.strictEqual(p.url, U + "oui.jpg"); assert.strictEqual(p.credit, "Mathieu Prat"); assert.deepStrictEqual(n, { "nc-nd": 1, ok: 1 });
// une photo déjà affichée est retirée si ses droits l'interdisent, et seulement elle
assert.ok(R.photoInterdite(o, U + "non.jpg", J)); assert.ok(!R.photoInterdite(o, U + "oui.jpg", J)); assert.ok(!R.photoInterdite(o, "", J)); assert.ok(!R.photoInterdite({}, U + "non.jpg", J));
const e = { title: "x", date: "2027-01-02", price: "", photo: U + "non.jpg", photoCredit: "X" }; completer(e, { hasMainRepresentation: [o.hasMainRepresentation[0]] }, R, J); assert.ok(!e.photo && !e.photoCredit);
assert.strictEqual(droitsDe(o.hasMainRepresentation), "nc-nd"); assert.ok(aRelire({ u: "x" }) && !aRelire({ v: 1, u: "x" }) && !aRelire(null) && !aRelire(undefined));
console.log("licences des photos : OK");
