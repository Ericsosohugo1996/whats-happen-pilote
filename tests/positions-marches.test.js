// Marchés et lieux « À voir » écrits dans app.js : une vraie position près de la ville, ou la mention « approx » (la fiche ne donne alors ni distance ni temps).
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const s = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const bout = (a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j + b.length); };
const ctx = vm.createContext({});
vm.runInContext([bout("const CITIES = {", "\n};").replace(/region: ?R_\w+/g, 'region: ""').replace(/\bR_\w+/g, '""'), bout("const LANDMARK_INFO = {", "\n};"), bout("const CITY_INFO = {", "\n};"), bout("const CITY_MARKETS = {", "\n};"),
  bout("function buildPlaceEvents(", "const PLACE_EVENTS = buildPlaceEvents();"), bout("function buildMarketEvents(", "const MARKET_EVENTS = buildMarketEvents();")].join("\n"), ctx);
const { C, L, I, M } = JSON.parse(vm.runInContext("JSON.stringify({C:CITIES,L:LANDMARK_INFO,I:CITY_INFO,M:{l:PLACE_EVENTS,m:MARKET_EVENTS}})", ctx));
const km = (e, c) => Math.hypot((e.lat - c.lat) * 111, (e.lng - c.lng) * 111 * Math.cos(c.lat * Math.PI / 180));
for (const e of M.l.concat(M.m)) { assert.ok(isFinite(e.lat) && isFinite(e.lng), e.id); assert.ok(km(e, C[e.city]) < 12, e.id + " trop loin de la ville"); }
assert.ok(M.m.filter((e) => !e.approx).length >= 196, "marchés placés"); assert.ok(M.l.filter((e) => !e.approx).length >= 54, "lieux placés");
for (const k in I) if (I[k].tagsPos) assert.strictEqual(I[k].tagsPos.length, I[k].tags.length, k + " : une position ou null par lieu");
// même nom dans deux villes : chacune son texte ; et plus de clé écrite deux fois dans LANDMARK_INFO
const d = (c, t) => M.l.find((e) => e.city === c && e.title === t).description;
assert.ok(/Louis XIV/.test(d("montpellier", "Arc de Triomphe")) && /Napoléon/.test(d("paris", "Arc de Triomphe")) && /1135/.test(d("sens", "Cathédrale Saint-Étienne")) && /Chagall/.test(d("metz", "Cathédrale Saint-Étienne")));
assert.strictEqual((bout("const LANDMARK_INFO = {", "\n};").match(/^\s*(?:"[^"]+"|[\p{L}]+):\s*\{/gmu) || []).length, Object.keys(L).length, "nom écrit deux fois");
assert.ok(s.includes("ev.distance != null && !ev.approx"), "la carte ne donne pas de distance fausse");
console.log("positions-marches : OK (" + M.m.length + " marchés, " + M.l.length + " lieux)");
