// Agendas OpenAgenda lus en direct : la même sortie ne s'affiche plus deux fois (app.js, 2 janv. 2027)
"use strict";
const assert = require("assert"), fs = require("fs"), vm = require("vm"), src = fs.readFileSync(require("path").join(__dirname, "..", "app.js"), "utf8");
const bloc = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const c = { state: { openAgendaEvents: [], dataTourismeEvents: [], communityEvents: [] }, sansSerie: (l) => l, eventAliasMap: () => new Map(), out: {} };
vm.createContext(c);
vm.runInContext(bloc("const OA_NOS_FICHES", "function allEvents(){") + "function allEvents(){ return [...directsNouveaux(), ...state.dataTourismeEvents]; }\n" + bloc("const PQ_DATED", "window.__wzFindEvent") + "out.f = { directsNouveaux, findEventById, setHasEvent };", c);
const { directsNouveaux, findEventById, setHasEvent } = c.out.f, ids = () => Array.from(directsNouveaux(), (e) => e.id);
c.state.openAgendaEvents = [{ id: "oa-1", date: "2027-01-05" }, { id: "oa-2", date: "2027-01-05" }, { id: "oa-2", date: "2027-01-05" }, { id: "oa-12", date: "2027-01-06" }, { id: "paris-9" }, { id: "paris-9" }];
assert.deepEqual(ids(), ["oa-1", "oa-2", "oa-12", "paris-9", "paris-9"], "fichiers pas encore arrivés : rien ne manque, une seule fois par agenda");
c.state.dataTourismeEvents = [{ id: "oa-1-2027-01-08", date: "2027-01-08" }, { id: "oa-1-2027-01-05-h1900", date: "2027-01-05" }, { id: "tm-7", date: "2027-01-06", anciensIds: ["oa-12-2027-01-06"] }];
assert.deepEqual(ids(), ["oa-2", "paris-9", "paris-9"], "déjà dans nos fiches, même réunie à une autre");
c.state.dataTourismeEvents.push({ id: "oa-2-2027-01-05", date: "2027-01-05" });
assert.deepEqual(ids(), ["paris-9", "paris-9"], "nouvelles fiches ajoutées à la même liste");
assert.equal(findEventById("oa-1").id, "oa-1-2027-01-05-h1900", "ancien lien : la prochaine date"); assert.equal(findEventById("oa-12").id, "tm-7"); assert.equal(findEventById("oa-3"), null);
assert.ok(setHasEvent(new Set(["oa-2"]), c.state.dataTourismeEvents[3]), "ancien favori gardé"); assert.ok(!setHasEvent(new Set(["oa-20"]), c.state.dataTourismeEvents[3]));
console.log("ok");
