// Fiche d'un événement ou d'un lieu : description lisible et affiche entière.
// 1) Description coupée par la source (Shotgun s'arrête à 400 caractères, DATAtourisme à 500…) : on la termine
//    proprement à la dernière phrase complète, suivie de « … », au lieu d'un mot coupé en deux.
// 2) Texte long : 6 lignes visibles, puis un bouton « Lire la suite » / « Réduire » bien visible.
// 2 bis) Texte coupé par la source : un lien « Lire le texte complet sur <site> ↗ » vers la page de l'événement,
//    pour que le texte entier reste accessible.
// 3) Événement avec une affiche (Shotgun, Ticketmaster…) : l'affiche est montrée en entier (pas recadrée), sur un fond
//    flou, et elle s'arrête au-dessus des pastilles (catégorie, crédit photo) : rien n'est écrit par-dessus son texte.
// Affichage seulement : les données des robots ne sont pas modifiées.
(function () {
  "use strict";
  var LIGNES = 6;
  var css = document.createElement("style");
  css.textContent =
    "#detail-desc.wz-desc-court{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:" + LIGNES + ";line-clamp:" + LIGNES + ";overflow:hidden}" +
    "#wz-desc-more{display:inline-flex;align-items:center;gap:6px;margin:-6px 0 16px;padding:8px 16px;border-radius:999px;border:1.5px solid #E85D3D;background:#fff;color:#C8452A;font-family:inherit;font-weight:700;font-size:14px;line-height:1.2;cursor:pointer}" +
    "#wz-desc-full{display:block;margin:-8px 0 16px;font-size:14px;font-weight:700;color:#C8452A;text-decoration:underline;text-underline-offset:3px;word-break:break-word}" +
    "#wz-desc-more+#wz-desc-full{margin-top:-6px}" +
    "#wz-desc-more:focus-visible{outline:3px solid #F2C879;outline-offset:2px}" +
    "#detail-hero.wz-affiche{position:relative}" +
    "#detail-hero.wz-affiche .wz-affiche-fond{position:absolute;inset:-20px;background-size:cover;background-position:center;filter:blur(18px) brightness(.75);transform:scale(1.1);z-index:0}" +
    "#detail-hero.wz-affiche>img{position:relative;z-index:1;width:100%!important;height:calc(100% - 52px)!important;object-fit:contain!important;object-position:center top}" +
    "html body.wz-v2 #view-detail #detail-hero.wz-affiche::after{z-index:1;height:52px}";
  document.head.appendChild(css);

  function evCourant() {
    try {
      var id = typeof state !== "undefined" && state ? state.currentEventId : null; if (!id) return null;   // « state » : variable de app.js (pas sur window)
      if (typeof findEventById === "function") return findEventById(id);
      return (typeof allEvents === "function" ? allEvents() : []).find(function (e) { return e.id === id; }) || null;
    } catch (e) { return null; }
  }
  // texte qui s'arrête au milieu d'une phrase (« on trinque avec ses (nouve ») : coupé par la source
  var FIN = /[.!?…»")\]]\s*$|[\u{1F300}-\u{1FAFF}☀-➿]\s*$/u;
  // longueurs auxquelles les sources coupent : Shotgun et Paris Open Data 400, DATAtourisme 500 (parfois 300, 255, 160),
  // OpenAgenda 200 ; on ne retouche que ces textes-là (un texte complet sans point final reste tel quel)
  var COUPES = [160, 200, 255, 300, 400, 500];
  function coupeParSource(t) { var n = t.length; return COUPES.some(function (c) { return n <= c && n >= c - 4; }); }
  // signes de mise en forme laissés par la source (**gras**, _italique_, # titre, [lien](adresse), \\*) : retirés à l'affichage ; les paragraphes restent
  var nu = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]+/gu, ""); };
  function propre(t, titre) {
    t = String(t || "");
    var seul = nu(t);
    if (!seul && !/\p{Extended_Pictographic}/u.test(t)) return "";   // « . », « ... », « - » : la source n'a rien écrit
    if (titre && seul && seul === nu(titre)) return "";   // le titre recopié tel quel, déjà écrit au-dessus
    if (/^\s*Billetterie : [^\n]{1,70}$/.test(t)) return "";   // répète seulement le nom de la salle, déjà écrit au-dessus
    if (/^\s*[ÉE]v[ée]nement import[ée] depuis [^\n]{1,70}$/i.test(t)) return "";   // phrase du robot quand la source n'a pas de texte
    return t.replace(/\r/g, "").replace(/!?\[([^\]\n]*)\]\((?:https?:|mailto:)[^)\s]*\)/g, "$1")
      .replace(/^[ \t]*#{1,6}[ \t]+/gm, "").replace(/^[ \t]*[-*•][ \t]+/gm, "• ")
      .replace(/\*\*+/g, "").replace(/(^|[\s(«"'’])\*([^\s*][^*\n]*)\*(?=$|[\s.,;:!?)»"'’])/gm, "$1$2").replace(/(^|[\s(«"'’])_+([^\s_][^_\n]*)_+(?=$|[\s.,;:!?)»"'’])/gm, "$1$2")
      .replace(/\\([_*#\-.!()[\]+])/g, "$1").replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n");
  }
  function terminer(t, titre) {
    var raw0 = t;
    t = propre(t, titre).replace(/[^\S\n]*:[^\S\n]*\.[^\S\n]*/g, " : ").trim();
    if (t.length < 150 || FIN.test(t) || !coupeParSource(String(raw0))) return t;
    // dernière phrase complète, si elle garde l'essentiel du texte
    var m = t.match(/^[\s\S]*[.!?…](?=\s)/);
    var s = m ? m[0] : "";
    s = s.replace(/[^.!?…]*:\s*$/, "").trim();   // « Programme de la soirée : » sans la suite : on l'enlève aussi
    if (s.length >= t.length * 0.5) return s + " …";
    // sinon : au dernier mot entier
    return t.slice(0, t.lastIndexOf(" ")).replace(/[\s,;:(\-–—]+$/, "") + " …";
  }

  // le texte vient-il d'être raccourci par la source ? (longueur d'une coupe connue, sans fin de phrase)
  function coupe(t) { t = String(t || ""); var n = t.replace(/\s+/g, " ").trim(); return (n.length >= 150 && !FIN.test(n) && coupeParSource(t)) || (n.length >= 1500 && / …$/.test(n)); }   // « … » : coupé à 2 000 par le robot (données ouvertes)
  function hote(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  var lien = null;
  function lienComplet(ev, d, b, txt) {
    if (lien && lien.parentNode) lien.parentNode.removeChild(lien);
    var u = ev && (ev.link || ev.url || ev.ticketUrl);
    if (!u || !/^https?:\/\//.test(u) || !coupe(txt != null ? txt : ev.description) || !hote(u)) return;
    if (!lien) { lien = document.createElement("a"); lien.id = "wz-desc-full"; lien.target = "_blank"; lien.rel = "noopener"; }
    lien.href = u; lien.textContent = "Lire le texte complet sur " + hote(u) + " ↗";
    var apres = b && b.parentNode ? b : d;
    apres.parentNode.insertBefore(lien, apres.nextSibling);
  }

  // Texte entier rangé à part (« Que faire à Paris ? », données ouvertes) : chargé seulement à l'ouverture de la fiche.
  // ev.texte = "paris/07" -> /data/textes/paris/07.json = { id: texte entier }. En mémoire le temps de la visite.
  var PAQUETS = {}, COMPLETS = {};
  function texteEntier(ev) {
    if (!ev || !ev.texte || !/^[a-z0-9-]+\/\d{2}$/.test(ev.texte)) return;
    if (COMPLETS[ev.id] || PAQUETS[ev.texte]) return;
    PAQUETS[ev.texte] = fetch("/data/textes/" + ev.texte + ".json").then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) {
      for (var k in j) if (typeof j[k] === "string") COMPLETS[k] = j[k];
      var cur = evCourant();
      if (cur && COMPLETS[cur.id]) { dernier = null; description(); }
    }).catch(function () { delete PAQUETS[ev.texte]; });
  }

  // La phrase d'alerte (tempete.js) ou la précision (vu-organisateur.json) est en tête du texte court : elle reste en tête du texte entier.
  function alerte(ev) {
    var p = String(ev.description || "").split("\n\n")[0];
    return p.length < 200 && /tempête|^Fortes pluies annoncées|jour exact à vérifier|^Programme de l'année/i.test(p) && COMPLETS[ev.id].indexOf(p) < 0 ? p + "\n\n" : "";
  }

  var bouton = null;
  function bouton_() {
    if (bouton) return bouton;
    bouton = document.createElement("button");
    bouton.type = "button"; bouton.id = "wz-desc-more";
    bouton.addEventListener("click", function () {
      var d = document.getElementById("detail-desc"); if (!d) return;
      var court = d.classList.toggle("wz-desc-court");
      maj(court);
      if (court) d.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    return bouton;
  }
  function maj(court) { bouton.textContent = court ? "Lire la suite ▾" : "Réduire ▴"; bouton.setAttribute("aria-expanded", court ? "false" : "true"); }

  var dernier = null;
  function description() {
    var d = document.getElementById("detail-desc"); if (!d) return;
    var brut = d.textContent;
    if (brut === dernier) return;   // déjà traité (c'est nous qui venons d'écrire)
    var ev = evCourant();
    var src = ev && COMPLETS[ev.id] ? alerte(ev) + COMPLETS[ev.id] : ev && typeof ev.description === "string" ? ev.description : brut;
    if (ev && !COMPLETS[ev.id]) texteEntier(ev);
    var t = terminer(src, ev && ev.title);
    dernier = t;
    if (t !== brut) d.textContent = t;
    d.classList.remove("wz-desc-court");
    var b = bouton_();
    if (b.parentNode) b.parentNode.removeChild(b);
    lienComplet(ev, d, null, src);
    // assez long pour dépasser 6 lignes ? on mesure une fois le texte en place
    requestAnimationFrame(function () {
      var vue = document.getElementById("view-detail"); if (vue && vue.classList.contains("hidden")) return;   // fiche fermée : rien à mesurer
      var lh = parseFloat(getComputedStyle(d).lineHeight) || 22;
      if (d.scrollHeight > lh * (LIGNES + 1.5)) {
        d.classList.add("wz-desc-court"); maj(true);
        d.parentNode.insertBefore(b, d.nextSibling);
        if (lien && lien.parentNode) b.parentNode.insertBefore(lien, b.nextSibling);
        // d'autres scripts ajoutent ensuite leurs liens sous la description (source, signalement) : le bouton reste collé au texte
        [300, 1200].forEach(function (ms) { setTimeout(function () { if (b.parentNode && b.previousSibling !== d) { d.parentNode.insertBefore(b, d.nextSibling); if (lien && lien.parentNode) b.parentNode.insertBefore(lien, b.nextSibling); } }, ms); });
      }
    });
  }

  function affiche() {
    var hero = document.getElementById("detail-hero"); if (!hero) return;
    var ev = evCourant(), img = hero.querySelector(":scope > img");
    var fond = hero.querySelector(":scope > .wz-affiche-fond");
    var oui = !!(ev && !ev.isPlace && ev.photo && img && img.src && !/^data:/.test(img.src));   // affiche de l'événement (copie locale comprise)
    if (!oui) { hero.classList.remove("wz-affiche"); if (fond) fond.remove(); return; }
    if (!fond) { fond = document.createElement("div"); fond.className = "wz-affiche-fond"; hero.insertBefore(fond, hero.firstChild); }
    fond.style.backgroundImage = 'url("' + String(img.currentSrc || img.src).replace(/"/g, "%22") + '")';
    hero.classList.add("wz-affiche");
  }

  function brancher() {
    var d = document.getElementById("detail-desc"), hero = document.getElementById("detail-hero");
    if (!d || !hero) return setTimeout(brancher, 300);
    new MutationObserver(function () { description(); }).observe(d, { childList: true, characterData: true, subtree: true });
    new MutationObserver(function () { affiche(); }).observe(hero, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    description(); affiche();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", brancher); else brancher();
})();
