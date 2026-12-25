// inscription-ville.js — « Reçois ton week-end à Lyon » sur les pages de villes et de sorties : un email, sans compte ni mot de passe.
// La page contient seulement <div id="wz-mail" data-v="lyon" data-n="Lyon"></div> (sortie-pages.js, city-pages.js) ; ce fichier y met le formulaire.
// L'adresse part directement chez Brevo, le prestataire d'envoi déjà utilisé par l'accueil : rien n'est gardé par le site.
//
// ÉTEINT tant que FORMULAIRE est vide : rien ne s'affiche. Pour l'allumer, il faut d'abord :
//   1. dans Brevo, un formulaire avec l'email et un champ texte, VILLE_CLE (« lyon »), la double confirmation par email, et sans CAPTCHA (ce formulaire ne peut pas l'afficher) ;
//   2. l'envoi du jeudi prêt, car le texte promet un email chaque jeudi ;
//   3. coller l'adresse du formulaire ci-dessous (https://….sibforms.com/serve/…) et faire un vrai essai.
// Pour regarder sans rien envoyer : ajouter ?essai=inscription à l'adresse d'une page.
(function () {
  "use strict";
  var FORMULAIRE = "";
  // Seulement les villes assez fournies pour tenir la promesse de chaque jeudi : au moins 3 sorties retenues par weekend-email.js
  // pour les week-ends des 26-27 décembre et des 2-3 janvier. À refaire de temps en temps (node weekend-email.js).
  var VILLES = " aix annemasse arles avignon bayonne bordeaux brest caen clermont colmar deauville larochelle lemans lille lyon macon marseille metz montpellier mulhouse nantes nice orleans paris pau rennes rouen stnazaire strasbourg toulouse tours valence ";

  var box = document.getElementById("wz-mail"), essai = /[?&]essai=inscription(&|$)/.test(location.search);
  if (!box || (!FORMULAIRE && !essai)) return;
  var cle = box.getAttribute("data-v"), ville = box.getAttribute("data-n");
  if (!cle || !ville || VILLES.indexOf(" " + cle + " ") < 0) return;

  var st = document.createElement("style");
  st.textContent = "#wz-mail{margin:44px 0 0;padding:24px 22px;border:1px solid var(--line);border-radius:22px;background:var(--bg2)}#wz-mail h2{margin:0 0 6px;font-size:clamp(23px,3vw,30px)}#wz-mail p{margin:0;max-width:64ch}#wz-mail form{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0 12px}" +
    "#wz-mail input[type=email]{flex:1 1 230px;min-width:0;min-height:54px;padding:0 16px;border:1.5px solid #8A8FA8;border-radius:15px;background:#fff;color:var(--ink);font:600 16px/1.3 'Inter',system-ui,sans-serif}#wz-mail input:focus-visible,#wz-mail button:focus-visible{outline:3px solid #5B5CF0;outline-offset:2px}" +
    "#wz-mail button{flex:0 0 auto;min-height:54px;padding:0 24px;border:0;border-radius:15px;background:var(--ink);color:#fff;font:700 16px/1.3 'Inter',system-ui,sans-serif;cursor:pointer}#wz-mail button:disabled{opacity:.6;cursor:default}#wz-mail small{display:block;color:var(--muted);font-size:14px;line-height:1.5}#wz-mail .etat{font-weight:600}#wz-mail .etat:not(:empty){margin:0 0 10px}#wz-mail .piege{position:absolute;left:-9999px}@media(max-width:480px){#wz-mail button{flex:1 1 100%}}";
  document.head.appendChild(st);

  box.innerHTML = '<h2></h2><p>Chaque jeudi, quelques idées de sorties près de chez toi. C’est gratuit et sans mot de passe.</p>' +
    '<form><input type="email" name="EMAIL" required maxlength="200" autocomplete="email" inputmode="email" placeholder="ton@email.fr" aria-label="Ton adresse email"><input class="piege" type="text" name="email_address_check" tabindex="-1" autocomplete="off" aria-hidden="true"><button type="submit">Je m’inscris</button></form>' +
    '<p class="etat" role="status"></p><small>Ton email et ta ville servent seulement à t’envoyer cette lettre, avec notre prestataire Brevo. Tu peux te désinscrire dans chaque email. <a href="/confidentialite.html">Confidentialité</a></small>';
  box.querySelector("h2").textContent = "Reçois ton week-end à " + ville;
  var f = box.querySelector("form"), b = f.querySelector("button"), etat = box.querySelector(".etat");

  f.addEventListener("submit", function (e) {
    e.preventDefault();
    if (essai) { etat.textContent = "Essai : rien n’a été envoyé."; return; }
    var d = new FormData(f); d.append("VILLE_CLE", cle); d.append("locale", "fr");
    b.disabled = true; etat.textContent = "Un instant…";
    var arret = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (arret) arret.abort(); }, 15000);
    // « réussi » seulement si Brevo le confirme : jamais de fausse bonne nouvelle
    fetch(FORMULAIRE + (FORMULAIRE.indexOf("?") < 0 ? "?" : "&") + "isAjax=1", { method: "POST", body: d, signal: arret ? arret.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r || r.success !== true) throw 0; f.hidden = true; f.style.display = "none"; etat.textContent = "Presque fini ! Ouvre l’email que tu vas recevoir et confirme ton inscription."; })
      .catch(function () { b.disabled = false; etat.textContent = "L’inscription n’a pas marché. Vérifie ton adresse et réessaie dans un moment."; })
      .then(function () { clearTimeout(t); });
  });
})();
