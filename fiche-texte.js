// Fiche d'un événement ou d'un lieu : description lisible et affiche entière.
// 1) Description coupée par la source (Shotgun s'arrête à 400 caractères, DATAtourisme à 500…) : on la termine
//    proprement à la dernière phrase complète, suivie de « … », au lieu d'un mot coupé en deux.
// 2) Texte long : 6 lignes visibles, puis un bouton « Lire la suite » / « Réduire » bien visible.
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
  function terminer(t) {
    var raw0 = t;
    t = String(t || "").replace(/\s+/g, " ").replace(/\s*:\s*\.\s*/g, " : ").trim();
    if (t.length < 150 || FIN.test(t) || !coupeParSource(String(raw0))) return t;
    // dernière phrase complète, si elle garde l'essentiel du texte
    var m = t.match(/^[\s\S]*[.!?…](?=\s)/);
    var s = m ? m[0] : "";
    s = s.replace(/[^.!?…]*:\s*$/, "").trim();   // « Programme de la soirée : » sans la suite : on l'enlève aussi
    if (s.length >= t.length * 0.5) return s + " …";
    // sinon : au dernier mot entier
    return t.slice(0, t.lastIndexOf(" ")).replace(/[\s,;:(\-–—]+$/, "") + " …";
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
    var src = ev && typeof ev.description === "string" ? ev.description : brut;
    var t = terminer(src);
    dernier = t;
    if (t !== brut) d.textContent = t;
    d.classList.remove("wz-desc-court");
    var b = bouton_();
    if (b.parentNode) b.parentNode.removeChild(b);
    // assez long pour dépasser 6 lignes ? on mesure une fois le texte en place
    requestAnimationFrame(function () {
      var lh = parseFloat(getComputedStyle(d).lineHeight) || 22;
      if (d.scrollHeight > lh * (LIGNES + 1.5)) {
        d.classList.add("wz-desc-court"); maj(true);
        d.parentNode.insertBefore(b, d.nextSibling);
        // d'autres scripts ajoutent ensuite leurs liens sous la description (source, signalement) : le bouton reste collé au texte
        [300, 1200].forEach(function (ms) { setTimeout(function () { if (b.parentNode && b.previousSibling !== d) d.parentNode.insertBefore(b, d.nextSibling); }, ms); });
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
