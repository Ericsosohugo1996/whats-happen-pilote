// retours.js — combien de visiteurs reviennent, sans savoir qui (déc. 2026).
// Le téléphone garde seulement la date de la première visite, la sorte de page d'arrivée et ce qui a déjà été compté. Aucun numéro, aucun nom.
// Il envoie au plus deux signaux par visiteur : « nouveau », puis « 7 » (revenu sous 7 jours) ou « 30 » (revenu sous 30 jours),
// avec la sorte de page d'arrivée et la semaine de la première visite (le lundi, pas le jour). Le programme Cloudflare (mes-chiffres-worker.js) les additionne.
//  - la date est effacée au bout de 13 mois ; « Ne pas me compter » : page Confidentialité ;
//  - programme en panne, navigation privée, stockage refusé : le site continue comme si ce fichier n'existait pas.
// Pour tout annuler : retirer l'appel à retours.js dans home-v2.js et sorties-partage.js.
(function () {
  "use strict";
  var ADRESSE = "https://whazup-chiffres.ericbrunebarbe.workers.dev/", CLE = "wz_retour", REFUS = "wz_pas_compter", JOUR = 864e5;
  if (window.__wzRetours) return; window.__wzRetours = true;
  if (!/^(www\.)?whazup\.fr$/.test(location.hostname)) return;
  if (navigator.webdriver || /bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent)) return;   // robots

  function deux(n) { return (n < 10 ? "0" : "") + n; }
  function numero(j) { return Math.round(Date.parse(j + "T00:00:00Z") / JOUR); }
  function lundi(j) { var n = numero(j); return new Date((n - (n + 3) % 7) * JOUR).toISOString().slice(0, 10); }   // le 1er janvier 1970 était un jeudi
  function arrivee(c) { return /^\/sorties\/(.*\/)?nouvel-an(\/|$)/.test(c) ? "nouvel-an" : /^\/sorties\/evenement\//.test(c) ? "fiche" : /^\/sorties(\/|$)/.test(c) ? "ville" : "accueil"; }

  try {
    if (localStorage.getItem(REFUS) || navigator.globalPrivacyControl || navigator.doNotTrack === "1") return void localStorage.removeItem(CLE);
    var d = new Date(), jour = d.getFullYear() + "-" + deux(d.getMonth() + 1) + "-" + deux(d.getDate()), avant = localStorage.getItem(CLE), v = null, signal = "";
    try { v = JSON.parse(avant); } catch (e) {}
    var age = v && /^\d{4}-\d\d-\d\d$/.test(v.d) ? numero(jour) - numero(v.d) : NaN;
    if (!(age >= 0 && age <= 395)) { v = { d: jour, p: arrivee(location.pathname) }; avant = null; signal = "nouveau"; }
    else if (!v.r && age >= 1 && age <= 30) signal = v.r = age <= 7 ? "7" : "30";
    if (!signal) return;
    localStorage.setItem(CLE, JSON.stringify(v));   // avant l'envoi : une deuxième page ouverte aussitôt ne compte pas deux fois
    var rate = function () { try { if (avant) localStorage.setItem(CLE, avant); else localStorage.removeItem(CLE); } catch (e) {} };   // pas compté : on réessaiera à la prochaine page
    fetch(ADRESSE, { method: "POST", body: JSON.stringify({ e: signal, p: v.p, s: lundi(v.d) }), credentials: "omit", referrerPolicy: "no-referrer", keepalive: true })
      .then(function (r) { if (!r.ok) rate(); }, rate);
  } catch (e) {}
})();
