// sorties-partage.js — bouton « Envoyer à mes amis » des pages « Nouvel An » : ouvre le partage du téléphone
// (WhatsApp, Messenger, SMS…). Sur ordinateur, copie le message et le lien. Rien n'est enregistré ni envoyé par le site.
(function () {
  "use strict";
  function done(b, t) { if (!b.__l) b.__l = b.textContent; b.textContent = t; clearTimeout(b.__t); b.__t = setTimeout(function () { b.textContent = b.__l; }, 2200); }
  function copy(s) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s);
    return new Promise(function (ok, ko) { var a = document.createElement("textarea"); a.value = s; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); var r = false; try { r = document.execCommand("copy"); } catch (e) {} a.remove(); r ? ok() : ko(); });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".ny-sh"); if (!b) return;
    e.preventDefault();
    var u = new URL(b.getAttribute("data-u"), "https://whazup.fr/").href, t = "On fait quoi le 31 ? 🥂 " + b.getAttribute("data-t");
    var tactile = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    if (navigator.share && tactile) { navigator.share({ title: "Whazup", text: t, url: u }).catch(function () {}); return; }
    copy(t + "\n" + u).then(function () { done(b, "Lien copié ✓"); }, function () { window.prompt("Copie ce lien :", u); });
  });
})();
