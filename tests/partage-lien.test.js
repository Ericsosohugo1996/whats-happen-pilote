// Partage d'une sortie depuis l'appli : le lien est dans le texte, sinon WhatsApp ne montre pas l'affiche sur iPhone.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), vm = require("vm");
const demain = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
function monde(ev, avecPartage) {
  const recu = [], copie = [], el = () => ({ style: {}, classList: { contains: () => false } });
  const ctx = {
    console, URL, URLSearchParams, setTimeout: () => 0, clearTimeout() {}, location: { search: "" }, formatDate: (d) => "le " + d,
    document: { addEventListener() {}, getElementById: () => null, querySelector: () => null, createElement: el, body: { appendChild() {} }, head: { appendChild() {} } },
    navigator: { share: avecPartage ? async (o) => { recu.push(o); } : undefined, clipboard: { writeText: async (t) => { copie.push(t); } } },
    state: { currentEventId: ev.id }, allEvents: () => [ev],
  };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync("share-event.js", "utf8"), ctx);
  return { ctx, recu, copie };
}
const soiree = { id: "sg-1", title: "Nouvel An", date: demain, time: "22:00", place: "Jobaar, Lyon", city: "lyon", link: "https://shotgun.live/x" };
test("partage du téléphone : lien dans le texte, une seule fois, jamais à part", async () => {
  const m = monde(soiree, true); await m.ctx.shareCurrentEvent();
  assert.equal(m.recu[0].url, undefined);
  assert.equal(m.recu[0].text.split("https://whazup.fr/sorties/e/sg-1?v=lyon").length, 2);
  assert.equal(m.recu[0].text.split("http").length, 2);
  assert.match(m.recu[0].text, /Nouvel An[\s\S]*22:00[\s\S]*Jobaar, Lyon/);
});
test("sans partage du téléphone : le texte copié contient toujours le lien", async () => {
  const m = monde(soiree, false); await m.ctx.shareCurrentEvent();
  assert.ok(m.copie[0].includes("https://whazup.fr/sorties/e/sg-1?v=lyon"));
});
test("page de partage : icône carrée pour la fenêtre de l'iPhone, avant la redirection", () => {
  const src = fs.readFileSync("partage-pages.js", "utf8");
  assert.match(src, /ICONES = .*apple-touch-icon.*logo-192\.png/); assert.match(src, /<\/title>\\n" \+ ICONES \+/); assert.ok(fs.existsSync("logo-192.png"));
  assert.match(fs.readFileSync("city-pages.js", "utf8"), /apple-touch-icon.{0,20}logo-192\.png/);
});
test("pages de villes et envoi à un ami : même règle", async () => {
  let clic; const recu = [];
  const ctx = { URL, setTimeout, clearTimeout, location: { pathname: "/sorties/lyon/" }, matchMedia: () => ({ matches: true }), navigator: { share: async (o) => { recu.push(o); } }, addEventListener() {},
    document: { addEventListener: (n, f) => { clic = f; }, querySelector: () => ({ href: "https://whazup.fr/sorties/lyon/" }) } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync("sorties-partage.js", "utf8"), ctx);
  const b = { classList: { contains: () => false }, getAttribute: (n) => (n === "data-t" ? "On y va ?" : null) };
  clic({ target: { closest: () => b }, preventDefault() {} });
  assert.deepEqual(JSON.parse(JSON.stringify(recu)), [{ title: "Whazup", text: "On y va ?\n\nhttps://whazup.fr/sorties/lyon/" }]);
  assert.ok(!/navigator\.share\([^)]*url:/.test(fs.readFileSync("friends-row.js", "utf8")));
});
