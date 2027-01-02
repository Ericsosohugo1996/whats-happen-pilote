// Pages Noël et Halloween gardées toute l'année (pages-saison.js)
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const S = require("../pages-saison.js");
const t = (n, f) => { f(); console.log("ok", n); };
const souvenir = (nom, cle) => ({ nom, cle, y: 2026, n: 9, l: [["Marché <1>", "Place A"], ["Crèche vivante", "Église"]] });
const faire = (today, { live = [], faites = [], fetes = { noel: { aville: souvenir("Aville", "zz1") }, halloween: {} } } = {}) => {
  const pages = {}, r = S.completer({ m: fetes, faites: new Set(faites), ents: [{ slug: "aville", kind: "ville" }], cities: { zz1: "Aville", zz2: "Bville" }, coords: { zz1: [48, 2], zz2: [48, 3] }, today,
    liveDe: () => live, autrement: () => ({ haut: "<haut>", bas: "<bas>" }), nouvelAn: () => ({ n: 7, href: "/sorties/aville/nouvel-an/" }), inscription: () => "<mail>",
    outils: { esc: (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;"), km: () => 10, shortDate: (d) => d, itemsHtml: (l) => "<items " + l.length + ">", ldList: () => ({}), SITE: "https://x", OUT: "sorties",
      shell: (o) => "<title>" + o.title + "</title><desc>" + o.desc + "</desc>" + o.canonical + o.body, write: (rel, h) => { pages[rel] = h; } } });
  return { pages, r };
};
t("saisons : bornes de Noël et d'Halloween", () => {
  assert.deepStrictEqual(["2026-10-31", "2026-11-01", "2026-12-26", "2026-12-27", "2027-01-31", "2027-02-01"].map((d) => S.phase("noel", d)), ["attente", "saison", "saison", "suite", "suite", "attente"]);
  assert.deepStrictEqual(["2026-10-09", "2026-10-10", "2026-11-01", "2026-11-02"].map((d) => S.phase("halloween", d)), ["attente", "saison", "saison", "attente"]);
  assert.strictEqual(S.finSuite("noel", "2026-12-28"), "2027-01-31"); assert.strictEqual(S.finSuite("noel", "2027-01-05"), "2027-01-31"); assert.strictEqual(S.finSuite("noel", "2027-02-01"), ""); });
t("27 décembre : la page dit que Noël est passé, montre ce qui continue et le 31 décembre", () => {
  const h = faire("2026-12-27", { live: [{ title: "Crèche vivante", date: "2026-12-27", dateFin: "2027-01-03" }] }).pages["aville/noel"];
  assert.ok(h.includes("<strong>Noël 2026 est passé.</strong> 1 sortie de Noël continue à Aville") && h.includes("<items 1>") && h.includes("7 soirées à Aville") && h.includes("https://x/sorties/aville/noel/"), h);
  assert.strictEqual(h.split("Crèche vivante").length, 1, "une sortie encore ouverte n'est pas rangée dans le passé"); assert.ok(h.includes("Marché &lt;1>")); });
t("été : passé, sorties du moment, liste datée, aucune promesse de date ni soirée du 31", () => {
  const { pages, r } = faire("2027-07-14"), h = pages["aville/noel"];
  assert.ok(h.includes("l’édition 2026 est passée") && h.includes("<haut>") && h.includes("<bas>") && h.includes("Noël 2026, pour mémoire") && !h.includes("7 soirées") && !h.includes("2027"), h);
  assert.deepStrictEqual(r.urls, [{ u: "https://x/sorties/aville/noel/", p: "0.4" }]); });
t("page normale déjà écrite aujourd'hui : on n'y touche pas", () => assert.deepStrictEqual(faire("2026-12-20", { faites: ["aville/noel"] }).pages, {}));
t("saison, trop peu de sorties : la page le dit sans parler de fête passée", () => {
  const h = faire("2026-12-20").pages["aville/noel"]; assert.ok(h.includes("Aucune sortie de Noël annoncée à Aville en ce moment, à notre connaissance") && !h.includes("est passé")); });
t("souvenir abîmé ou ville retirée du site : ignoré", () => assert.deepStrictEqual(faire("2027-07-14", { fetes: { noel: { a: { nom: "A", cle: "zz1" }, b: souvenir("B", "zz9") }, halloween: {} } }).pages, {}));
t("mémoire : on ajoute les titres de l'année, on repart de zéro l'année suivante, et on relit ce qu'on a écrit", () => {
  const m = { noel: {}, halloween: {} }, E = { slug: "aville", name: "Aville", key: "zz1" }, ev = (x) => ({ title: x, place: "Salle" }), lieu = (x) => x;
  S.retenir(m, "noel", E, [ev("Un"), ev("Deux")], "2026-12-01", lieu); S.retenir(m, "noel", E, [ev("Deux"), ev("Trois")], "2026-12-20", lieu);
  assert.deepStrictEqual(m.noel.aville.l.map((x) => x[0]), ["Un", "Deux", "Trois"]);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "ps-")); S.ecrire(d, m); assert.deepStrictEqual(S.lire(d).noel.aville, m.noel.aville); fs.rmSync(d, { recursive: true });
  S.retenir(m, "noel", E, [ev("Neuf")], "2027-11-20", lieu); assert.deepStrictEqual([m.noel.aville.y, m.noel.aville.l.map((x) => x[0])], [2027, ["Neuf"]]); });
t("relevé de l'automne 2026 : chaque ville a une adresse, un nom et au moins un titre", () => {
  const m = S.lire("/inexistant"); assert.ok(Object.keys(m.noel).length >= 110 && Object.keys(m.halloween).length >= 95);
  for (const f of Object.values(m)) for (const [k, s] of Object.entries(f)) assert.ok(/^[a-z0-9-]+$/.test(k) && s.nom && s.cle && s.y === 2026 && s.l.length, k); });
t("fêtes de l'hiver : en saison seulement, reconnues au titre, sans stages ni faux amis", () => {
  assert.deepStrictEqual(S.hiver("2026-12-28").map((x) => x.slug), []); assert.deepStrictEqual(S.hiver("2027-01-16").map((x) => x.slug), ["nuits-de-la-lecture", "carnaval", "saint-valentin", "vacances-d-hiver"]); assert.strictEqual(S.hiver("2027-01-03")[1].long, "2027-04-15");
  const oui = (f, x) => assert.ok(S.estDe(f, { title: x }), x), non = (f, x) => assert.ok(!S.estDe(f, { title: x }), x);
  oui("nuits-de-la-lecture", "Nuit de la Lecture à Brives"); oui("carnaval", "Carnaval de Nice"); oui("saint-valentin", "Concert de la St Valentin"); oui("saint-valentin", "Saint Valentin");
  non("carnaval", "Mon petit Carnavalet"); non("carnaval", "Stages & Ateliers – Préparation au Carnaval"); non("saint-valentin", "Nto + Valentine Groove"); });
t("Saint-Valentin passée : accord correct, et la page reste", () => { const h = faire("2027-03-02", { fetes: { "saint-valentin": { aville: Object.assign(souvenir("Aville", "zz1"), { y: 2027 }) } } }).pages["aville/saint-valentin"]; assert.ok(h.includes("<strong>La Saint-Valentin 2027 est passée.</strong>"), h); });
