// Whazup — aperçus de partage (WhatsApp, Messenger, Facebook, SMS…) : une mini-page par sortie, avec SA photo, son titre,
// sa date et sa ville. Lancé à la fin de city-pages.js (robot « Pages par ville », chaque jour), qui vide et refait « sorties/ ».
// Résultat : sorties/e/<identifiant>.html. La personne qui touche le lien arrive tout de suite sur la fiche du site.
// - Les données des robots sont seulement lues.
// - La photo est choisie par les fichiers du site lui-même (photo-verifiee.js, photo-du-lieu.js), chargés sans modification :
//   l'aperçu montre la même photo que la fiche. Dessin ou photo d'illustration : image générale de Whazup.
// - Pages « noindex » (elles ne servent qu'au partage) et absentes du plan du site.
// Sortie sans mini-page (trop lointaine, ajoutée dans la journée, retirée) : 404.html ouvre quand même la fiche.
// POUR ANNULER : retirer la ligne « partage-pages.js » de city-pages.js et remettre l'ancienne adresse dans share-event.js.
const fs = require("fs"), path = require("path"), vm = require("vm");
const SITE = "https://whazup.fr", OUT = path.join("sorties", "e"), JOURS = 31;   // JOURS : aussi dans share-event.js
const GENERALE = SITE + "/partage/whazup.jpg", SERIE = /openagenda\.com\/randodate\//i;
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const jour = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const heure = (h) => (/^\d\d:\d\d$/.test(h || "") && h !== "00:00" ? (+h.slice(0, 2)) + " h" + (h.slice(3) === "00" ? "" : " " + h.slice(3)) : "");

// les règles photo du site, dans un bac à sable qui lit les fichiers du dépôt à la place d'Internet
function lecteur() {
  const el = () => ({ style: {}, setAttribute() {}, appendChild() {}, addEventListener() {} });
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, URL, Promise, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    location: { href: SITE + "/", origin: SITE, search: "", hash: "" }, navigator: {}, addEventListener() {}, MutationObserver: class { observe() {} disconnect() {} },
    document: { readyState: "loading", head: el(), body: el(), documentElement: el(), createElement: el, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    localStorage: { getItem: () => null, setItem() {} },
    fetch: (u) => {
      let p = ""; try { p = decodeURIComponent(new URL(u, SITE + "/").pathname).slice(1); } catch (e) {}
      const ok = /^[\w./-]+\.json$/.test(p) && !p.includes("..") && fs.existsSync(p);
      return Promise.resolve({ ok, status: ok ? 200 : 404, json: async () => JSON.parse(ok ? fs.readFileSync(p, "utf8") : "null") });
    },
  };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of ["photo-regles.js", "photo-verifiee.js", "photo-du-lieu.js"]) vm.runInContext(fs.readFileSync(f, "utf8"), ctx, { filename: f });
  return (ville) => ctx.fetch("/data/events/" + ville + ".json").then((r) => r.json());
}
let LOCALES = new Set(); try { LOCALES = new Set(JSON.parse(fs.readFileSync("photos-local/index.json", "utf8")).h); } catch (e) {}
function cle(s) { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return ("00000000" + x.toString(16)).slice(-8); }   // même calcul que data-loader.js
function image(e) {
  const u = String(e.photo || "");
  if (!/^https?:\/\//.test(u) || e.photoGeneric || /llustration/.test(String(e.photoCredit || "")) || /images\.pexels\.com|pixabay|unsplash/i.test(u)) return "";
  // wsrv.nl n'accepte pas les adresses de Shotgun : copie hébergée chez nous (photo-cache.js) si elle existe, sinon l'affiche à son adresse officielle
  if (/^https?:\/\/[^/]+\.live\//.test(u)) { const h = cle(u); return LOCALES.has(h) ? SITE + "/photos-local/" + h + ".webp" : u.replace(/\/upload\/(?=v\d+\/)/, "/upload/c_limit,w_800,fl_lossy,f_webp,q_auto:good/"); }   // le format léger que Shotgun utilise lui-même (l'original peut peser 5 Mo : refusé par WhatsApp)
  return "https://wsrv.nl/?url=" + encodeURIComponent(u) + "&w=1200&h=630&fit=cover&a=attention&output=jpg&q=78";
}
// date à 300 jours ou plus : l'année est écrite, comme dans la fiche (recurrence.js) et sur les pages Google
const loin = (d) => (Date.parse(String(d).slice(0, 10)) - Date.now() >= 300 * 864e5 ? " " + String(d).slice(0, 4) : "");
function quand(e) {
  const fin = e.dateFin || e.dateEnd;
  if (fin && fin > e.date) return "Jusqu’au " + jour(fin) + loin(fin);   // plusieurs jours : la page ne change pas chaque matin
  return maj(jour(e.date)) + loin(e.date) + (heure(e.time) ? " · " + heure(e.time) : "");
}
function lieu(p) { const a = String(p || "").split(",").map((s) => s.replace(/\b\d{5}\b/, "").trim()).filter((s) => s && s !== "France"), z = a[a.length - 1]; return a.length < 2 || a[0].includes(z) ? a[0] || "" : a[0] + ", " + z; }

// l'iPhone montre une icône carrée (108 px au moins, note TN3156 d'Apple) dans la fenêtre de partage ; sans elle : une boussole grise
const ICONES = "<link rel=\"icon\" href=\"/logo.svg\"><link rel=\"apple-touch-icon\" href=\"/logo-192.png\">\n";
function page(o) {
  return "<!doctype html>\n<html lang=\"fr\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n" +
    "<title>" + esc(o.titre) + " | Whazup</title>\n" + ICONES + "<meta name=\"robots\" content=\"noindex\">\n<meta name=\"description\" content=\"" + esc(o.desc) + "\">\n" +
    "<meta property=\"og:type\" content=\"website\"><meta property=\"og:site_name\" content=\"Whazup\"><meta property=\"og:locale\" content=\"fr_FR\">\n" +
    "<meta property=\"og:url\" content=\"" + esc(o.url) + "\">\n<meta property=\"og:title\" content=\"" + esc(o.titre) + "\">\n<meta property=\"og:description\" content=\"" + esc(o.desc) + "\">\n" +
    "<meta property=\"og:image\" content=\"" + esc(o.img) + "\">" + (/wsrv\.nl|\/partage\//.test(o.img) ? "<meta property=\"og:image:width\" content=\"1200\"><meta property=\"og:image:height\" content=\"630\">" : "") + "\n<meta name=\"twitter:card\" content=\"summary_large_image\">\n" +
    "<script>" + o.js + "</script>\n</head><body style=\"font:18px/1.5 system-ui,sans-serif;padding:32px;color:#0B0D24\"><p>" + esc(o.titre) + "<br>" + esc(o.desc) + "</p><p><a href=\"" + esc(o.vers) + "\">Voir la sortie sur Whazup</a></p></body></html>\n";
}

async function main(today) {
  const last = new Date(Date.parse(today + "T12:00:00Z") + JOURS * 864e5).toISOString().slice(0, 10), lire = lecteur(), vus = new Set();
  let photos = 0;
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(path.join("data", "events")).sort()) {
    if (!/^[\w-]+\.json$/.test(f)) continue;
    let l; try { l = await lire(f.slice(0, -5)); } catch (e) { console.log("partage :", f, "illisible, ignoré :", e.message); continue; }
    for (const e of Array.isArray(l) ? l : []) {
      if (!e || !e.title || !e.date || !/^[\w.-]{3,120}$/.test(e.id || "") || vus.has(e.id) || SERIE.test(e.link || "")) continue;
      if (e.date > last || (e.dateFin || e.dateEnd || e.date) < today) continue;
      vus.add(e.id);
      const im = image(e), vers = "/?ev=" + encodeURIComponent(e.id) + (e.city ? "&v=" + encodeURIComponent(e.city) : "") + (/^\d{4}-\d{2}-\d{2}$/.test(e.date) ? "&d=" + e.date : ""); if (im) photos++;
      fs.writeFileSync(path.join(OUT, e.id + ".html"), page({ titre: e.title, desc: [quand(e), lieu(e.place)].filter(Boolean).join(" · "), img: im || GENERALE, url: SITE + "/sorties/e/" + e.id, vers, js: "location.replace(" + JSON.stringify(vers).replace(/</g, "\\u003c") + ")" }));
    }
  }
  // enveloppe fermée : l'aperçu ne dévoile rien
  fs.writeFileSync(path.join(OUT, "surprise.html"), page({ titre: "Une surprise pour toi", desc: "Je t’emmène quelque part. Touche pour ouvrir l’enveloppe.", img: SITE + "/partage/surprise.jpg", url: SITE + "/sorties/e/surprise", vers: "/",
    js: "location.replace(\"/\"+location.search+(location.search?\"&surprise=1\":\"\"))" }));
  console.log("aperçus de partage :", vus.size, "· avec leur photo :", photos);
}
module.exports = { main, quand, image, lieu, lecteur };
if (require.main === module) main(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" })).catch((e) => { console.error(e); process.exit(1); });
