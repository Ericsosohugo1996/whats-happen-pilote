// Lien discret « Signaler ce contenu » sous la description de chaque fiche d'événement
// (exigé par l'App Store et Google Play pour les contenus publiés par des utilisateurs).
// Montre le message prêt : à envoyer par e-mail, ou à copier quand l'appareil n'a pas de logiciel d'e-mail. Aucune donnée n'est envoyée par Whazup.
// Pour tout annuler : retirer la ligne <script src="report-content.js"> dans index.html.
(function () {
  "use strict";

  var CONTACT = "whazup.contact@gmail.com";
  var CSS =
    "#wz-report{display:block;margin:10px 0 0;font-size:12.5px;color:#9BA5C2;text-decoration:underline;cursor:pointer}" +
    "#wz-report:focus-visible,#wz-report-box button:focus-visible{outline:2px solid #E8604C;outline-offset:2px}" +
    "#wz-report-box{margin:10px 0 0;padding:12px 14px;border:1px solid rgba(127,135,170,.35);border-radius:14px;font-size:14px;line-height:1.5}#wz-report-box[hidden]{display:none}" +
    "#wz-report-box p{margin:0 0 8px;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text}" +
    "#wz-report-box button{display:inline-flex;align-items:center;min-height:44px;margin:0 8px 6px 0;padding:0 14px;border:1px solid rgba(127,135,170,.45);border-radius:12px;background:none;color:inherit;font:inherit;font-weight:600;cursor:pointer}" +
    "#wz-report-box [role=status]{margin:4px 0 0;white-space:pre-line}#wz-report-box [role=status]:empty{display:none}";

  function currentId() {
    try { if (typeof state !== "undefined" && state && state.currentEventId) return String(state.currentEventId); } catch (e) {}
    return "";
  }

  function message() {
    var t = document.getElementById("detail-title");
    var title = t ? t.textContent.trim() : "";
    var id = currentId();
    return {
      sujet: "Signalement Whazup : " + title,
      texte: "Bonjour,\n\nJe souhaite signaler ce contenu :\n" +
        "Titre : " + title + "\n" +
        (id ? "Identifiant : " + id + "\n" : "") +
        "Page : " + location.href + "\n\n" +
        "Motif (contenu inapproprié, informations fausses, droits d'auteur, autre) :\n\n"
    };
  }
  function buildHref() { var m = message(); return "mailto:" + CONTACT + "?subject=" + encodeURIComponent(m.sujet) + "&body=" + encodeURIComponent(m.texte); }

  function copier(texte, fait, dire) {
    (navigator.clipboard ? navigator.clipboard.writeText(texte) : Promise.reject()).then(function () { dire(fait); }, function () { dire("À copier à la main :\n" + texte); });
  }

  function boite() {
    var d = document.createElement("div");
    d.id = "wz-report-box"; d.hidden = true;
    d.innerHTML = "<p>Écris-nous à <b>" + CONTACT + "</b>, en disant ce qui ne va pas.</p>" +
      '<button type="button">Ouvrir mon email</button><button type="button">Copier le message</button><button type="button">Copier l’adresse</button><p role="status"></p>';
    var dire = function (t) { d.lastChild.textContent = t; }, b = d.querySelectorAll("button");
    // calculé au moment du clic : correspond toujours à la fiche ouverte
    b[0].addEventListener("click", function () { location.href = buildHref(); });
    b[1].addEventListener("click", function () { var m = message(); copier(m.sujet + "\n\n" + m.texte, "Message copié. Colle-le dans un email.", dire); });
    b[2].addEventListener("click", function () { copier(CONTACT, "Adresse copiée.", dire); });
    d.fermer = function () { d.hidden = true; dire(""); };
    return d;
  }

  function build() {
    var desc = document.getElementById("detail-desc");
    if (!desc) return false;
    if (document.getElementById("wz-report")) return true;
    if (!document.getElementById("wz-report-css")) {
      var st = document.createElement("style");
      st.id = "wz-report-css";
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    var a = document.createElement("a");
    a.id = "wz-report";
    a.href = "#";
    a.textContent = "Signaler ce contenu";
    a.setAttribute("role", "button"); a.setAttribute("aria-expanded", "false"); a.setAttribute("aria-controls", "wz-report-box");
    var d = boite(), montrer = function (oui) { if (oui) d.hidden = false; else d.fermer(); a.setAttribute("aria-expanded", String(oui)); };
    a.addEventListener("click", function (e) { e.preventDefault(); montrer(d.hidden); });
    a.addEventListener("keydown", function (e) { if (e.key === " ") { e.preventDefault(); a.click(); } });
    desc.insertAdjacentElement("afterend", a);
    a.insertAdjacentElement("afterend", d);
    // une autre fiche s'ouvre dans la même page : la boîte se referme
    var titre = document.getElementById("detail-title");
    if (titre && window.MutationObserver) new MutationObserver(function () { montrer(false); }).observe(titre, { childList: true, characterData: true, subtree: true });
    return true;
  }

  function init() {
    try {
      if (build()) return;
      var tries = 0;
      var t = setInterval(function () {
        tries++;
        if (build() || tries > 40) clearInterval(t);
      }, 500);
    } catch (e) { console.error("report-content.js", e); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
