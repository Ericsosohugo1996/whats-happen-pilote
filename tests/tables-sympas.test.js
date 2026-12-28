// « Cafés & tables sympas » (adresses.html) : la ville regardée d'abord, Plans sur iPhone (jamais l'App Store) ; « pizza » tout court donne des tables. Lancer : node tests/tables-sympas.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const js = /<script>([\s\S]*?)<\/script>/.exec(lire("adresses.html"))[1];
const P = [{ id: "1", t: "Aux Prés & Co", c: "Nice", la: 43.7, lo: 7.26, e: [] }, { id: "2", t: "Zinc", c: "Paris", la: 48.85, lo: 2.35, e: ["diner"] }, { id: "3", t: "Loin", c: "Toulouse", la: 43.6, lo: 1.44, e: [] }];
const IP = (v) => "Mozilla/5.0 (iPhone; CPU iPhone OS " + v + " like Mac OS X) AppleWebKit/605.1.15 Version/18.6 Mobile Safari/604.1";
async function page(ua, ville) {
  const el = {}, get = (id) => el[id] || (el[id] = { innerHTML: "", textContent: "", addEventListener() {} });
  vm.runInNewContext(js, { document: { getElementById: get, addEventListener() {} }, navigator: { userAgent: ua, maxTouchPoints: 0, geolocation: {} }, sessionStorage: { getItem: () => ville ? JSON.stringify(ville) : null }, fetch: (u) => Promise.resolve({ ok: true, json: () => u.includes("paris") ? P.map((x) => ({ ...x })) : [] }), history: {}, location: {}, Promise });
  await new Promise((r) => setTimeout(r, 5));
  return { noms: [...el.list.innerHTML.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]), liens: [...el.list.innerHTML.matchAll(/class="go" data-id="\d+" href="(.*?)"/g)].map((m) => m[1]), villes: [...el.cities.innerHTML.matchAll(/class="chip( on)?" data-c="(.*?)"/g)].map((m) => m[2] + (m[1] ? "*" : "")) };
}
(async () => {
  let r = await page(IP("18_6"), { n: "Paris", la: 48.85, lo: 2.35 });
  assert.deepStrictEqual(r.noms, ["Zinc"]); assert.deepStrictEqual(r.villes.slice(0, 3), ["Paris*", "all", "near"]);
  assert.deepStrictEqual(r.liens, ["https://maps.apple.com/place?coordinate=48.85,2.35&name=Zinc"]);
  r = await page(IP("16_7")); assert.strictEqual(r.liens[0], "https://maps.apple.com/?ll=43.7,7.26&q=Aux%20Pr%C3%A9s%20%26%20Co"); assert.strictEqual(r.villes[0], "all*", "ouverte directement : toute la France");
  r = await page("Mozilla/5.0 (Linux; Android 14)", { n: "Rodez", la: 44.35, lo: 2.57 });
  assert.deepStrictEqual(r.noms, ["Loin", "Aux Prés &amp; Co", "Zinc"], "aucune adresse à Rodez : les plus proches d'abord"); assert.ok(r.liens.every((l) => l.startsWith("https://www.google.com/maps/")));
  assert.ok(/pagehide[\s\S]*wz-adr-ville/.test(lire("bonnes-adresses-home.js")));
  const re = new RegExp(/!lieu && \/(\^\(creperie.*?\$)\/\.test\(r\.reste\)/.exec(lire("idea.js"))[1]);
  for (const m of ["pizza", "pizzas", "burger", "crepes", "tapas", "pizzeria"]) assert.ok(re.test(m), m); assert.ok(!re.test("pizza party") && !re.test("galette"));
  console.log("tables sympas : OK");
})().catch((e) => { console.error(e); process.exit(1); });
