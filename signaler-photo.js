// Petit bouton discret « Signaler une mauvaise photo » sur chaque fiche de LIEU (13 déc. 2026)
// Un seul geste, sans compte : le signalement (lieu + photo affichée) est enregistré dans Firebase, collection
// « signalementsPhotos » (chaque visiteur a déjà une session anonyme Firebase). Si l'enregistrement est refusé
// (règle Firebase pas encore ajoutée, hors ligne…), le bouton ouvre un e-mail pré-rempli vers l'adresse de contact.
// Un même visiteur ne peut signaler qu'une fois la même photo du même lieu.
// Pour tout annuler : retirer la ligne <script src="signaler-photo.js"> dans index.html.
// INTERRUPTEUR (14 déc. 2026) : bouton MASQUÉ tant que la règle Firebase « signalementsPhotos » n'existe pas.
// Pour le réactiver : mettre WZ_SIGNALER_PHOTO_ACTIF à true ci-dessous (une seule ligne). Pour l'essayer sans le réactiver : ajouter ?signaler=1 à l'adresse.
var WZ_SIGNALER_PHOTO_ACTIF = false;
(function () {
  "use strict";
  if (!WZ_SIGNALER_PHOTO_ACTIF && !/[?&]signaler=1\b/.test(location.search)) return;
  var CONTACT = "whazup.contact@gmail.com";
  var COLLECTION = "signalementsPhotos";
  var CSS = "#wz-badphoto{display:inline-flex;align-items:center;gap:5px;margin:10px 0 0;padding:0;border:0;background:none;" +
    "font:inherit;font-size:12.5px;color:#9BA5C2;text-decoration:underline;cursor:pointer}" +
    "#wz-badphoto[disabled]{text-decoration:none;cursor:default;color:#5E8C55}" +
    "#wz-badphoto:focus-visible{outline:2px solid #E8604C;outline-offset:2px}";

  function findEv(id) {
    try { var l = typeof allEvents === "function" ? allEvents() : []; for (var i = 0; i < l.length; i++) if (l[i] && l[i].id === id) return l[i]; } catch (e) {}
    try { return window.__wzFindEvent ? window.__wzFindEvent(id) : null; } catch (e) { return null; }
  }
  function shownPhoto(ev) {
    var img = document.querySelector("#detail-hero img"), u = (img && img.getAttribute("src")) || ev.photo || "";
    if (/^data:image\/svg\+xml/.test(u)) return "dessin Whazup";
    return String(u).slice(0, 1500);
  }
  function key(ev, photo) { return "wzBadPhoto:" + ev.id + "|" + photo.slice(-120); }
  function done(btn, txt) { btn.disabled = true; btn.textContent = txt; }
  function mail(ev, photo) {
    var body = "Bonjour,\n\nLa photo de ce lieu ne correspond pas :\nLieu : " + ev.title + "\nIdentifiant : " + ev.id +
      "\nPhoto : " + photo + "\nPage : " + location.href + "\n\nPrécision (facultatif) :\n\n";
    location.href = "mailto:" + CONTACT + "?subject=" + encodeURIComponent("Mauvaise photo : " + ev.title) + "&body=" + encodeURIComponent(body);
  }
  function send(ev, btn) {
    var photo = shownPhoto(ev), k = key(ev, photo);
    try { if (localStorage.getItem(k)) { done(btn, "✓ Déjà signalé, merci"); return; } } catch (e) {}
    done(btn, "Envoi…");
    var ok = function () { try { localStorage.setItem(k, "1"); } catch (e) {} done(btn, "✓ Merci, c'est signalé"); };
    try {
      var fb = window.firebase, user = fb && fb.auth && fb.auth().currentUser;
      if (!fb || !fb.firestore || !user) throw new Error("pas de session");
      fb.firestore().collection(COLLECTION).add({
        lieuId: String(ev.id), titre: String(ev.title || "").slice(0, 200), ville: String(ev.city || ""),
        photo: photo, credit: String(ev.photoCredit || "").slice(0, 300), page: location.href.slice(0, 500),
        uid: user.uid, date: fb.firestore.FieldValue.serverTimestamp()
      }).then(ok, function () { btn.disabled = false; btn.textContent = "📷 Signaler une mauvaise photo"; mail(ev, photo); });
    } catch (e) { btn.disabled = false; btn.textContent = "📷 Signaler une mauvaise photo"; mail(ev, photo); }
  }
  function decorate(id) {
    try {
      var old = document.getElementById("wz-badphoto"); if (old) old.remove();
      var ev = findEv(id); if (!ev || !ev.isPlace || ev.isBar) return;
      var desc = document.getElementById("detail-desc"); if (!desc) return;
      if (!document.getElementById("wz-badphoto-css")) { var st = document.createElement("style"); st.id = "wz-badphoto-css"; st.textContent = CSS; document.head.appendChild(st); }
      var b = document.createElement("button");
      b.type = "button"; b.id = "wz-badphoto"; b.textContent = "📷 Signaler une mauvaise photo";
      b.setAttribute("aria-label", "Signaler une mauvaise photo pour " + (ev.title || "ce lieu"));
      try { if (localStorage.getItem(key(ev, shownPhoto(ev)))) done(b, "✓ Déjà signalé, merci"); } catch (e) {}
      b.addEventListener("click", function () { send(ev, b); });
      var rep = document.getElementById("wz-report");
      (rep || desc).insertAdjacentElement("afterend", b);
      b.style.display = rep ? "block" : "inline-flex";
    } catch (e) {}
  }
  function wrap() {
    if (typeof window.openDetail !== "function" || window.openDetail.__wzBadPhoto) return;
    var orig = window.openDetail;
    var w = function (id) { var r = orig.apply(this, arguments); setTimeout(function () { decorate((typeof state !== "undefined" && state && state.currentEventId) || id); }, 30); return r; };
    w.__wzBadPhoto = true; window.openDetail = w;
  }
  wrap();
  document.addEventListener("DOMContentLoaded", wrap);
  window.addEventListener("load", function () { setTimeout(wrap, 0); setTimeout(wrap, 1500); setTimeout(wrap, 5000); });
})();
