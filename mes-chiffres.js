// ---- « Mes chiffres » : visites et inscrits, pour l'administrateur seulement (bouton sous « Mes validations ») ----
// Le site n'a aucune clé : il envoie le jeton de connexion au programme Cloudflare (mes-chiffres-worker.js), qui vérifie et répond.
// Aucun cookie, aucune mesure en plus. POUR ANNULER : retirer sa ligne dans index.html.
(function () {
  "use strict";
  var ADRESSE = "https://whazup-chiffres.ericbrunebarbe.workers.dev/";
  var MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
  if (typeof renderAccountState !== "function") return;
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }   // une source ou une page peut contenir n'importe quel texte
  function nb(n) { return Number(n || 0).toLocaleString("fr-FR"); }
  function jour(j, i) { return i === 0 ? "Aujourd’hui" : i === 1 ? "Hier" : new Date(j + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" }); }
  function tuile(n, t) { return '<div class="mc-t"><b>' + nb(n) + "</b><span>" + t + "</span></div>"; }
  function liste(titre, l) { return l && l.length ? "<h3>" + titre + "</h3><ul>" + l.map(function (x) { return "<li><span>" + esc(x[0]) + "</span><b>" + nb(x[1]) + "</b></li>"; }).join("") + "</ul>" : ""; }
  function panne(t, m) { return '<p class="mc-e">' + t + " : pas disponible. " + esc(m) + "</p>"; }

  function corps(d) {
    var v = d.visites || {}, i = d.inscrits || {}, h = "<h2>Visites</h2>";
    if (v.erreur) h += panne("Visites", v.erreur);
    else {
      var e = v.semaine - v.semaineAvant, p = v.semaineAvant >= 20 ? " (" + (e < 0 ? "−" : "+") + Math.abs(Math.round(e / v.semaineAvant * 100)) + " %)" : "";
      h += '<div class="mc-g">' + tuile(v.aujourdhui, "aujourd’hui") + tuile(v.hier, "hier") + tuile(v.semaine, "sur 7 jours") + tuile(v.semaineAvant, "les 7 jours d’avant") + "</div>" +
        "<p>" + (e === 0 ? "Autant que les 7 jours d’avant." : nb(Math.abs(e)) + (Math.abs(e) > 1 ? " visites" : " visite") + (e > 0 ? " de plus" : " de moins") + " que les 7 jours d’avant" + p + ".") + "</p>" +
        liste("Jour par jour", v.jours.map(function (x, k) { return [jour(x[0], k), x[1]]; })) + liste("D’où viennent les visiteurs (7 jours)", v.sources) + liste("Pages les plus visitées (7 jours)", v.pages.map(function (x) { return [x[0] === "/" ? "Page d’accueil" : x[0], x[1]]; }));
    }
    h += "<h2>Inscrits</h2>";
    if (i.erreur) h += panne("Inscrits", i.erreur);
    else h += '<div class="mc-g">' + tuile(i.vrais, i.vrais > 1 ? "personnes inscrites" : "personne inscrite") + tuile(i.ceMois, "ce mois-ci") + "</div>" +
      liste("Nouveaux inscrits par mois", i.mois.map(function (x) { var m = x[0].split("-"); return [MOIS[m[1] - 1] + " " + m[0], x[1]]; })) +
      "<p>Non comptés : " + nb(i.anonymes) + " visiteurs anonymes et " + nb(i.essais) + " comptes d’essai." + (i.partiel ? " Attention : liste trop longue, total incomplet." : "") + "</p>";
    return h + '<p>Relevé à ' + new Date(d.le).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + ". Les visites sont une estimation de Cloudflare.</p>";
  }

  var fen, tour = 0;
  function charger() {
    var z = fen.querySelector(".mc-z"), moi = ++tour, u = typeof auth !== "undefined" && auth.currentUser;
    z.innerHTML = '<p role="status">Chargement…</p>';
    function fin(h) { if (moi === tour) z.innerHTML = h; }
    if (!u) return fin('<p class="mc-e">Connecte-toi d’abord à ton compte.</p>');
    var stop = typeof AbortController === "function" ? new AbortController() : null, minuterie = setTimeout(function () { if (stop) stop.abort(); }, 20000);
    u.getIdToken().then(function (t) { return fetch(ADRESSE, { headers: { Authorization: "Bearer " + t }, signal: stop ? stop.signal : undefined }); })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.erreur || "refusé"); fin(corps(d)); }); })
      .catch(function (e) { fin('<p class="mc-e">' + (/^(Réservé|Vérification)/.test(e.message) ? esc(e.message) : "Impossible de lire les chiffres : pas de connexion, ou programme pas encore installé dans Cloudflare.") + "</p>"); })
      .then(function () { clearTimeout(minuterie); });
  }
  function fermer() { fen.classList.add("hidden"); tour++; }
  function ouvrir() {
    if (!fen) {
      var st = document.createElement("style");
      st.textContent = "#mes-chiffres .mc-g{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}#mes-chiffres .mc-t{background:#F5F6FA;border-radius:14px;padding:12px;text-align:center}#mes-chiffres .mc-t b{display:block;font-size:26px;color:#0b0d21}#mes-chiffres .mc-t span{font-size:13px;color:#5b6075}#mes-chiffres h2{margin:18px 0 4px;font-size:20px}#mes-chiffres h3{margin:16px 0 4px;font-size:15px}#mes-chiffres ul{list-style:none;margin:0;padding:0}#mes-chiffres li{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid #e0e0e0;font-size:14px}#mes-chiffres li span{overflow-wrap:anywhere}#mes-chiffres p{font-size:13px;color:#5b6075;margin:8px 0}#mes-chiffres .mc-e{color:#B3261E}";
      document.head.appendChild(st);
      fen = document.createElement("div"); fen.id = "mes-chiffres"; fen.className = "modal hidden"; fen.setAttribute("role", "dialog"); fen.setAttribute("aria-label", "Mes chiffres");
      fen.innerHTML = '<div class="modal-content"><button type="button" class="modal-close" aria-label="Fermer">✕</button><h2 style="margin-top:0">📊 Mes chiffres</h2><div class="mc-z"></div><button type="button" class="btn-outline btn-block mc-a" style="min-height:44px">Actualiser</button></div>';
      document.body.appendChild(fen);
      fen.onclick = function (e) { if (e.target === fen || e.target.closest(".modal-close")) fermer(); else if (e.target.closest(".mc-a")) charger(); };
    }
    var c = document.getElementById("account-modal"); if (c) c.classList.add("hidden");
    fen.classList.remove("hidden"); charger();
  }

  // le bouton suit « Mes validations » : visible seulement quand celui-ci l'est (compte de l'administrateur)
  function bouton() {
    var v = document.getElementById("btn-mes-validations"), b = document.getElementById("btn-mes-chiffres"); if (!v) return;
    if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "btn-mes-chiffres"; b.style.cssText = "margin-bottom:8px;"; b.textContent = "📊 Mes chiffres"; b.onclick = ouvrir; v.after(b); }
    b.className = v.className;
  }
  var base = renderAccountState;
  renderAccountState = function (u) {   // eslint-disable-line no-global-assign
    var r = base.apply(this, arguments);
    try { bouton(); if (!u || u.isAnonymous) { var b = document.getElementById("btn-mes-chiffres"); if (b) b.classList.add("hidden"); if (fen) { fermer(); fen.querySelector(".mc-z").innerHTML = ""; } } } catch (e) {}
    return r;
  };
  try { bouton(); } catch (e) {}
})();
