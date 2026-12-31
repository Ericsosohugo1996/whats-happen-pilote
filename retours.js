// retours.js — combien de visiteurs reviennent, sans savoir qui (déc. 2026).
// Le téléphone garde seulement la date de la première visite, la sorte de page d'arrivée et ce qui a déjà été compté. Aucun numéro, aucun nom.
// Pour les retours, il envoie au plus deux signaux par visiteur : « nouveau », puis « 7 » (revenu sous 7 jours) ou « 30 » (revenu sous 30 jours),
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

  // Deux gestes comptés, sans rien garder sur le téléphone : bouton pour partager une sortie, lien vers une billetterie. On envoie le geste, la sorte de page et la semaine.
  // Un partage ouvert n'est pas forcément envoyé, et un clic n'est pas un achat. Un même geste répété sur la même page compte une fois.
  // Pour une billetterie, sa famille part aussi (Shotgun, Ticketmaster, Fnac Spectacles, autre), jamais l'adresse ni la sortie. Un programme Cloudflare d'avant l'ignore : le total ne change pas.
  function famille(h) { return /(^|\.)shotgun\.live$/.test(h) ? "b-shotgun" : /(^|\.)ticketmaster\.(fr|com)$/.test(h) ? "b-ticketmaster" : /(^|\.)(fnacspectacles|francebillet)\.com$/.test(h) ? "b-fnac" : "b-autre"; }
  // Nos liens vers ces billetteries disent « whazup » (31 déc. 2026) : la même mention pour tout le monde, ajoutée au moment du toucher. Le reste de l'adresse ne bouge pas ; un lien déjà signé par l'organisateur est laissé tel quel.
  // Seulement les billetteries dont une page a été ouverte avec la mention. Ticketmaster et Fnac Spectacles : ouvertes par Eric sur son iPhone (31 déc. 2026).
  var SIGNEES = /(^|\.)(shotgun\.live|ticketmaster\.fr|(fnacspectacles|helloasso|weezevent)\.com|billetweb\.fr)$/, MARQUE = "utm_source=whazup&utm_medium=site";
  function signer(u, h) { return !/^https?:/.test(u) || !SIGNEES.test(h) || /[?&]utm_source=/i.test(u) ? u : u.replace(/^([^#]*)/, function (x) { return x + (x.indexOf("?") < 0 ? "?" : /[?&]$/.test(x) ? "" : "&") + MARQUE; }); }
  function refuse() { return !!(localStorage.getItem(REFUS) || navigator.globalPrivacyControl || navigator.doNotTrack === "1"); }
  var faits = {};
  function envoyer(g) {
    if (refuse()) return;
    var n = new Date();
    fetch(ADRESSE, { method: "POST", body: JSON.stringify({ g: g, p: arrivee(location.pathname), s: lundi(n.getFullYear() + "-" + deux(n.getMonth() + 1) + "-" + deux(n.getDate())) }), credentials: "omit", referrerPolicy: "no-referrer", keepalive: true }).catch(function () {});
  }
  // « Surprends-moi » (nouveau/surprise.js) : ouvertures, enveloppes, « J'y vais »… comptés de la même façon. Jamais le nom de la sortie ni la position.
  window.__wzGeste = function (g) { try { if (/^s-[a-z]{4,10}$/.test(g)) envoyer(g); } catch (e) {} };
  (window.__wzGestes || []).splice(0, 20).forEach(window.__wzGeste);   // touchés avant l'arrivée de ce fichier
  document.addEventListener("click", function (e) {
    try {
      var c = e.target.closest && e.target.closest(".ny-sh,.wz-sh,#btn-share,a[href^=http]"); if (!c) return;
      var g = c.tagName !== "A" ? "partage" : c.hostname !== location.hostname && /billet|r[ée]serv/i.test(c.textContent) ? "billet" : "", ou = g + location.href + (g === "billet" ? c.href.replace(MARQUE, "").replace(/[?&](?=#|$)/, "") : "");
      if (c.tagName === "A" && !refuse()) { var signe = signer(c.href, c.hostname); if (signe !== c.href) c.href = signe; }
      if (!g || faits[ou]) return;
      faits[ou] = 1; envoyer(g); if (g === "billet") envoyer(famille(c.hostname));
    } catch (x) {}
  }, true);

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
