// sorties-partage.js — bouton « Envoyer à mes amis » des pages « sorties/ » : ouvre le partage du téléphone
// (WhatsApp, Messenger, SMS…). Sur ordinateur, copie le message et le lien. Rien n'est enregistré ni envoyé par le site.
// Le lien est dans le texte, pas à part : WhatsApp montre alors l'affiche sur iPhone (voir share-event.js).
// Pages « Nouvel An » : boutons .ny-sh (nouvel-an-pages.js). Pages de villes et de sorties : boutons .wz-sh (sortie-pages.js, city-pages.js).
(function () {
  "use strict";
  function done(b, t) { if (!b.__l) b.__l = b.textContent; b.textContent = t; clearTimeout(b.__t); b.__t = setTimeout(function () { b.textContent = b.__l; }, 2200); }
  function copy(s) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s);
    return new Promise(function (ok, ko) { var a = document.createElement("textarea"); a.value = s; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); var r = false; try { r = document.execCommand("copy"); } catch (e) {} a.remove(); r ? ok() : ko(); });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".ny-sh,.wz-sh"); if (!b) return;
    e.preventDefault();
    var ny = b.classList.contains("ny-sh"), can = document.querySelector('link[rel="canonical"]');
    var u = new URL(b.getAttribute("data-u") || (can && can.href) || location.pathname, "https://whazup.fr/").href, t = (ny ? "On fait quoi le 31 ? 🥂 " : "") + b.getAttribute("data-t");
    var tactile = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    if (navigator.share && tactile) { navigator.share({ title: "Whazup", text: t + "\n\n" + u }).catch(function () {}); return; }
    copy(t + "\n" + u).then(function () { done(b, "Lien copié ✓"); }, function () { window.prompt("Copie ce lien :", u); });
  });
  // combien de visiteurs reviennent, sans savoir qui (retours.js), une fois la page chargée
  window.addEventListener("load", function () { var s = document.createElement("script"); s.src = "/retours.js"; document.head.appendChild(s); });
})();
