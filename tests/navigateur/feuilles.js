// Vidéo d'Eric, 31/12/2026 : les cartes de l'accueil disparaissaient 0,45 s sur iPhone. Safari ne dessine aucun élément nouveau tant qu'une
// feuille de style ajoutée à l'en-tête n'est pas arrivée. On prend le vrai code qui ajoute les polices et l'habillage de la carte, on fait
// attendre la feuille 1,5 s et on remplace une carte entre-temps : elle doit se voir. Lancer (gestes.yml) : NAVIGATEUR=webkit node tests/navigateur/feuilles.js
const fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
const page = lire("index.html"), debut = "0; " + page.slice(page.indexOf("  window.__wzFeuille="), page.indexOf("  function polices(){"));
const polices = debut + /function polices\(\)\{.*\}/.exec(page)[0] + " polices();";
const carte = debut + 'var CARTE = "https://cdnjs.cloudflare.com/x"; ' + /window\.__wzFeuille\(CARTE .*?\);/.exec(lire("plus-tard.js"))[0];
const ancien = 'var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://cdnjs.cloudflare.com/x.css"; document.head.appendChild(l);';
(async () => {
  const nom = process.env.NAVIGATEUR || "chromium"; let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("playwright"); }
  const nav = await pw[nom].launch(nom === "chromium" && process.env.CI ? { channel: "chrome" } : {}); let rate = 0;
  for (const [quoi, code, juge] of [["ancienne façon (témoin)", ancien, false], ["polices", polices, true], ["habillage de la carte", carte, true]]) {
    const p = await nav.newPage(); let arrivee = false;
    await p.route("**/*", async (r) => {
      const u = r.request().url();
      if (u === "http://essai.test/") return r.fulfill({ contentType: "text/html", body: '<!doctype html><head><link rel="stylesheet" href="/s.css"></head><body><div id="m"><b style="display:block;height:50px">avant</b></div>' });
      if (u.endsWith("/s.css")) return r.fulfill({ contentType: "text/css", body: "body{margin:0}" });
      await new Promise((ok) => setTimeout(ok, 1500)); arrivee = true; return r.fulfill({ contentType: "text/css", headers: { "Access-Control-Allow-Origin": "*" }, body: "#m{color:rgb(1,2,3);background:url(images/a.png)}" }).catch(() => {});
    });
    await p.goto("http://essai.test/");
    await p.evaluate(code);
    // un instant après, comme sur le site ; mesuré par rapport à l'écran sans forcer Safari à finir (requestAnimationFrame, puis IntersectionObserver)
    const vu = await p.evaluate(() => new Promise((ok) => setTimeout(() => {
      const m = document.getElementById("m"); m.innerHTML = '<b style="display:block;height:50px">après</b>';
      let r = false; new IntersectionObserver((l) => { r = l.some((x) => x.isIntersecting && x.boundingClientRect.height > 40); }).observe(m.firstChild);
      setTimeout(() => ok(r), 500);
    }, 200)));
    const trop = arrivee; await p.waitForTimeout(1500);
    const posee = await p.evaluate(() => { const c = getComputedStyle(document.getElementById("m")); return c.color === "rgb(1, 2, 3)" && /(cloudflare|googleapis)\.com\/images\/a\.png/.test(c.backgroundImage); });
    console.log(nom, "|", quoi, "|", vu ? "carte visible pendant l'attente" : "carte INVISIBLE pendant l'attente", "|", posee ? "feuille appliquée ensuite" : "feuille PAS appliquée", trop ? "| mesure trop tardive" : "");
    if (juge && (!vu || !posee || trop)) rate++;
    await p.close();
  }
  await nav.close(); if (rate) { console.log("ÉCHEC"); process.exit(1); } console.log("feuilles : tout est bon");
})();
